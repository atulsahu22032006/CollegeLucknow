import {
  Admission,
  College,
  Course,
  Fee,
  Placement,
  Program,
} from '../models/index.js';
import { AppError } from '../utils/appError.js';
import {
  buildPaginationMeta,
  emptyPaginatedResult,
  getPaginationSkip,
} from '../utils/pagination.js';
import {
  assertValidObjectId,
  formatSourceSummary,
  toCaseInsensitiveRegex,
  toExactCaseInsensitiveRegex,
  toId,
} from '../utils/queryHelpers.js';

const SOURCE_SELECT = 'title url sourceType publisher academicYear checkedAt';

export const listPublishedPrograms = async (query) => {
  const {
    search,
    collegeId,
    courseId,
    universityId,
    category,
    level,
    studyMode,
    sortBy = 'degree',
    sortOrder = 'asc',
    page = 1,
    limit = 12,
  } = query;

  // Strictly restrict to published colleges and active courses so pagination counts are accurate.
  const collegeScope = { status: 'published' };
  if (collegeId) collegeScope._id = collegeId;
  if (universityId) collegeScope.universityId = universityId;

  const courseScope = { isActive: true };
  if (courseId) courseScope._id = courseId;
  if (category) courseScope.category = toExactCaseInsensitiveRegex(category);
  if (level) courseScope.level = level;

  const [publishedColleges, activeCourses] = await Promise.all([
    College.find(collegeScope).select('_id').lean(),
    Course.find(courseScope).select('_id').lean(),
  ]);

  if (publishedColleges.length === 0 || activeCourses.length === 0) {
    return emptyPaginatedResult({ page, limit });
  }

  const filter = {
    status: 'published',
    collegeId: { $in: publishedColleges.map((doc) => doc._id) },
    courseId: { $in: activeCourses.map((doc) => doc._id) },
  };

  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ degree: regex }, { specialization: regex }];
  }

  if (studyMode) {
    filter.studyMode = studyMode;
  }

  const direction = sortOrder === 'desc' ? -1 : 1;
  const sort = sortBy === 'createdAt' ? { createdAt: direction } : { degree: direction, specialization: 1 };

  const [programs, total] = await Promise.all([
    Program.find(filter)
      .select(
        'collegeId courseId degree specialization duration studyMode seats eligibility entranceExams verificationStatus verifiedAt'
      )
      .populate({
        path: 'collegeId',
        select: 'name shortName slug locality district ownership institutionType',
      })
      .populate({
        path: 'courseId',
        select: 'name shortName slug category level',
      })
      .sort(sort)
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Program.countDocuments(filter),
  ]);

  return {
    items: programs.map((program) => ({
      id: toId(program._id),
      degree: program.degree,
      specialization: program.specialization ?? null,
      duration: program.duration ?? null,
      studyMode: program.studyMode,
      seats: program.seats ?? null,
      eligibility: program.eligibility ?? null,
      entranceExams: program.entranceExams ?? [],
      college: program.collegeId
        ? {
            id: toId(program.collegeId._id),
            name: program.collegeId.name,
            shortName: program.collegeId.shortName ?? null,
            slug: program.collegeId.slug,
            locality: program.collegeId.locality ?? null,
            district: program.collegeId.district,
            ownership: program.collegeId.ownership,
            institutionType: program.collegeId.institutionType,
          }
        : null,
      course: program.courseId
        ? {
            id: toId(program.courseId._id),
            name: program.courseId.name,
            shortName: program.courseId.shortName ?? null,
            slug: program.courseId.slug,
            category: program.courseId.category,
            level: program.courseId.level,
          }
        : null,
      verificationStatus: program.verificationStatus,
      verifiedAt: program.verifiedAt ?? null,
    })),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getPublishedProgramById = async (id) => {
  assertValidObjectId(id, 'program ID');

  const program = await Program.findOne({ _id: id, status: 'published' })
    .select(
      'collegeId courseId degree specialization duration studyMode seats eligibility entranceExams verificationStatus sourceId verifiedAt updatedAt'
    )
    .populate({
      path: 'collegeId',
      match: { status: 'published' },
      select: 'name shortName slug locality district state ownership institutionType universityId',
      populate: {
        path: 'universityId',
        match: { status: 'published' },
        select: 'name shortName slug type',
      },
    })
    .populate({
      path: 'courseId',
      match: { isActive: true },
      select: 'name shortName slug category level typicalDuration',
    })
    .populate({ path: 'sourceId', select: SOURCE_SELECT })
    .lean();

  if (!program || !program.collegeId || !program.courseId) {
    throw new AppError('Program not found.', 404, 'NOT_FOUND');
  }

  const [fees, placements, admissions] = await Promise.all([
    Fee.find({ programId: program._id })
      .select(
        'academicYear feePeriod currency tuitionFee hostelFee otherCharges totalFee notes verificationStatus sourceId verifiedAt'
      )
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort({ academicYear: -1, feePeriod: 1 })
      .lean(),
    Placement.find({ programId: program._id })
      .select(
        'academicYear currency averagePackage medianPackage highestPackage placementPercentage studentsPlaced topRecruiters notes verificationStatus sourceId verifiedAt'
      )
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort({ academicYear: -1 })
      .lean(),
    Admission.find({
      collegeId: program.collegeId._id,
      $or: [{ programId: program._id }, { programId: null }],
    })
      .select(
        'programId academicYear eligibilitySummary entranceExams selectionProcess applicationStartDate applicationEndDate officialPortalUrl status notes verificationStatus sourceId verifiedAt'
      )
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort({ academicYear: -1 })
      .lean(),
  ]);

  const university = program.collegeId.universityId;

  return {
    id: toId(program._id),
    degree: program.degree,
    specialization: program.specialization ?? null,
    duration: program.duration ?? null,
    studyMode: program.studyMode,
    seats: program.seats ?? null,
    eligibility: program.eligibility ?? null,
    entranceExams: program.entranceExams ?? [],
    verificationStatus: program.verificationStatus,
    verifiedAt: program.verifiedAt ?? null,
    source: formatSourceSummary(program.sourceId),
    updatedAt: program.updatedAt,
    college: {
      id: toId(program.collegeId._id),
      name: program.collegeId.name,
      shortName: program.collegeId.shortName ?? null,
      slug: program.collegeId.slug,
      locality: program.collegeId.locality ?? null,
      district: program.collegeId.district,
      state: program.collegeId.state,
      ownership: program.collegeId.ownership,
      institutionType: program.collegeId.institutionType,
      university: university
        ? {
            id: toId(university._id),
            name: university.name,
            shortName: university.shortName ?? null,
            slug: university.slug,
            type: university.type,
          }
        : null,
    },
    course: {
      id: toId(program.courseId._id),
      name: program.courseId.name,
      shortName: program.courseId.shortName ?? null,
      slug: program.courseId.slug,
      category: program.courseId.category,
      level: program.courseId.level,
      typicalDuration: program.courseId.typicalDuration ?? null,
    },
    fees: fees.map((fee) => ({
      id: toId(fee._id),
      academicYear: fee.academicYear,
      feePeriod: fee.feePeriod,
      currency: fee.currency,
      tuitionFee: fee.tuitionFee ?? null,
      hostelFee: fee.hostelFee ?? null,
      otherCharges: fee.otherCharges ?? null,
      totalFee: fee.totalFee ?? null,
      notes: fee.notes ?? null,
      verificationStatus: fee.verificationStatus,
      verifiedAt: fee.verifiedAt ?? null,
      source: formatSourceSummary(fee.sourceId),
    })),
    placements: placements.map((placement) => ({
      id: toId(placement._id),
      academicYear: placement.academicYear,
      currency: placement.currency,
      averagePackage: placement.averagePackage ?? null,
      medianPackage: placement.medianPackage ?? null,
      highestPackage: placement.highestPackage ?? null,
      placementPercentage: placement.placementPercentage ?? null,
      studentsPlaced: placement.studentsPlaced ?? null,
      topRecruiters: placement.topRecruiters ?? [],
      notes: placement.notes ?? null,
      verificationStatus: placement.verificationStatus,
      verifiedAt: placement.verifiedAt ?? null,
      source: formatSourceSummary(placement.sourceId),
    })),
    admissions: admissions.map((admission) => ({
      id: toId(admission._id),
      programId: toId(admission.programId),
      scope: admission.programId ? 'program' : 'college_wide',
      academicYear: admission.academicYear,
      eligibilitySummary: admission.eligibilitySummary ?? null,
      entranceExams: admission.entranceExams ?? [],
      selectionProcess: admission.selectionProcess ?? null,
      applicationStartDate: admission.applicationStartDate ?? null,
      applicationEndDate: admission.applicationEndDate ?? null,
      officialPortalUrl: admission.officialPortalUrl ?? null,
      status: admission.status,
      notes: admission.notes ?? null,
      verificationStatus: admission.verificationStatus,
      verifiedAt: admission.verifiedAt ?? null,
      source: formatSourceSummary(admission.sourceId),
    })),
  };
};
