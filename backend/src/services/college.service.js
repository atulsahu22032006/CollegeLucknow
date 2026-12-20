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
  formatSourceSummary,
  toCaseInsensitiveRegex,
  toExactCaseInsensitiveRegex,
  toId,
} from '../utils/queryHelpers.js';

const SOURCE_SELECT = 'title url sourceType publisher academicYear checkedAt';

const formatUniversityRef = (university) => {
  if (!university || !university._id) {
    return null;
  }

  return {
    id: toId(university._id),
    name: university.name,
    shortName: university.shortName ?? null,
    slug: university.slug,
    type: university.type,
  };
};

const formatCollegeListItem = (college, programCount = 0) => ({
  id: toId(college._id),
  name: college.name,
  shortName: college.shortName ?? null,
  slug: college.slug,
  institutionType: college.institutionType,
  ownership: college.ownership,
  locality: college.locality ?? null,
  district: college.district,
  state: college.state,
  establishedYear: college.establishedYear ?? null,
  officialWebsite: college.officialWebsite ?? null,
  university: formatUniversityRef(college.universityId),
  images: college.images ?? [],
  programCount,
  verificationStatus: college.verificationStatus,
  verifiedAt: college.verifiedAt ?? null,
});

const resolveCourseIdsForCategory = async (category) => {
  return Course.find({
    category: toExactCaseInsensitiveRegex(category),
    isActive: true,
  })
    .select('_id')
    .lean()
    .then((docs) => docs.map((doc) => doc._id));
};

export const listPublishedColleges = async (query) => {
  const {
    search,
    institutionType,
    ownership,
    locality,
    universityId,
    courseId,
    category,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 12,
  } = query;

  const filter = { status: 'published' };

  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }];
  }

  if (institutionType) {
    filter.institutionType = institutionType;
  }

  if (ownership) {
    filter.ownership = ownership;
  }

  if (locality) {
    filter.locality = toCaseInsensitiveRegex(locality);
  }

  if (universityId) {
    filter.universityId = universityId;
  }

  if (courseId || category) {
    const programFilter = { status: 'published' };

    if (courseId && category) {
      const categoryCourseIds = await resolveCourseIdsForCategory(category);
      const matchesCategory = categoryCourseIds.some((id) => id.toString() === courseId);
      if (!matchesCategory) {
        return emptyPaginatedResult({ page, limit });
      }
      programFilter.courseId = courseId;
    } else if (courseId) {
      const activeCourse = await Course.exists({ _id: courseId, isActive: true });
      if (!activeCourse) {
        return emptyPaginatedResult({ page, limit });
      }
      programFilter.courseId = courseId;
    } else if (category) {
      const categoryCourseIds = await resolveCourseIdsForCategory(category);
      if (categoryCourseIds.length === 0) {
        return emptyPaginatedResult({ page, limit });
      }
      programFilter.courseId = { $in: categoryCourseIds };
    }

    const matchingCollegeIds = await Program.distinct('collegeId', programFilter);
    if (matchingCollegeIds.length === 0) {
      return emptyPaginatedResult({ page, limit });
    }
    filter._id = { $in: matchingCollegeIds };
  }

  const direction = sortOrder === 'desc' ? -1 : 1;
  const sort = sortBy === 'establishedYear' ? { establishedYear: direction, name: 1 } : { name: direction };

  const [colleges, total] = await Promise.all([
    College.find(filter)
      .select(
        'name shortName slug institutionType ownership locality district state establishedYear officialWebsite universityId images verificationStatus verifiedAt'
      )
      .populate({
        path: 'universityId',
        match: { status: 'published' },
        select: 'name shortName slug type',
      })
      .sort(sort)
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    College.countDocuments(filter),
  ]);

  const collegeIds = colleges.map((college) => college._id);
  const programCountMap = new Map();

  if (collegeIds.length > 0) {
    const counts = await Program.aggregate([
      { $match: { collegeId: { $in: collegeIds }, status: 'published' } },
      {
        $lookup: {
          from: 'courses',
          localField: 'courseId',
          foreignField: '_id',
          pipeline: [{ $match: { isActive: true } }, { $project: { _id: 1 } }],
          as: 'activeCourse',
        },
      },
      { $match: { 'activeCourse.0': { $exists: true } } },
      { $group: { _id: '$collegeId', count: { $sum: 1 } } },
    ]);

    for (const row of counts) {
      programCountMap.set(row._id.toString(), row.count);
    }
  }

  return {
    items: colleges.map((college) =>
      formatCollegeListItem(college, programCountMap.get(college._id.toString()) || 0)
    ),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getPublishedCollegeBySlug = async (slug) => {
  const college = await College.findOne({ slug, status: 'published' })
    .select(
      'name shortName slug universityId description institutionType ownership address locality district state pincode establishedYear officialWebsite contact facilities images verificationStatus sourceId verifiedAt updatedAt'
    )
    .populate({
      path: 'universityId',
      match: { status: 'published' },
      select: 'name shortName slug type',
    })
    .populate({ path: 'sourceId', select: SOURCE_SELECT })
    .lean();

  if (!college) {
    throw new AppError('College not found.', 404, 'NOT_FOUND');
  }

  const rawPrograms = await Program.find({ collegeId: college._id, status: 'published' })
    .select(
      'courseId degree specialization duration studyMode seats eligibility entranceExams verificationStatus sourceId verifiedAt'
    )
    .populate({
      path: 'courseId',
      match: { isActive: true },
      select: 'name shortName slug category level',
    })
    .populate({ path: 'sourceId', select: SOURCE_SELECT })
    .sort({ degree: 1, specialization: 1 })
    .lean();

  const publishedPrograms = rawPrograms.filter((program) => program.courseId);
  const programIds = publishedPrograms.map((program) => program._id);

  const [fees, placements, admissions] = await Promise.all([
    programIds.length > 0
      ? Fee.find({ programId: { $in: programIds } })
          .select(
            'programId academicYear feePeriod currency tuitionFee hostelFee otherCharges totalFee notes verificationStatus sourceId verifiedAt'
          )
          .populate({ path: 'sourceId', select: SOURCE_SELECT })
          .sort({ academicYear: -1, feePeriod: 1 })
          .lean()
      : [],
    programIds.length > 0
      ? Placement.find({ programId: { $in: programIds } })
          .select(
            'programId academicYear currency averagePackage medianPackage highestPackage placementPercentage studentsPlaced topRecruiters notes verificationStatus sourceId verifiedAt'
          )
          .populate({ path: 'sourceId', select: SOURCE_SELECT })
          .sort({ academicYear: -1 })
          .lean()
      : [],
    Admission.find({
      collegeId: college._id,
      $or: [{ programId: null }, { programId: { $in: programIds } }],
    })
      .select(
        'programId academicYear eligibilitySummary entranceExams selectionProcess applicationStartDate applicationEndDate officialPortalUrl status notes verificationStatus sourceId verifiedAt'
      )
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort({ academicYear: -1 })
      .lean(),
  ]);

  return {
    id: toId(college._id),
    name: college.name,
    shortName: college.shortName ?? null,
    slug: college.slug,
    description: college.description ?? null,
    institutionType: college.institutionType,
    ownership: college.ownership,
    address: college.address ?? null,
    locality: college.locality ?? null,
    district: college.district,
    state: college.state,
    pincode: college.pincode ?? null,
    establishedYear: college.establishedYear ?? null,
    officialWebsite: college.officialWebsite ?? null,
    contact: {
      email: college.contact?.email ?? null,
      phone: college.contact?.phone ?? [],
      admissionEmail: college.contact?.admissionEmail ?? null,
      admissionPhone: college.contact?.admissionPhone ?? null,
    },
    facilities: college.facilities ?? [],
    images: college.images ?? [],
    university: formatUniversityRef(college.universityId),
    verificationStatus: college.verificationStatus,
    verifiedAt: college.verifiedAt ?? null,
    source: formatSourceSummary(college.sourceId),
    updatedAt: college.updatedAt,
    programs: publishedPrograms.map((program) => ({
      id: toId(program._id),
      degree: program.degree,
      specialization: program.specialization ?? null,
      duration: program.duration ?? null,
      studyMode: program.studyMode,
      seats: program.seats ?? null,
      eligibility: program.eligibility ?? null,
      entranceExams: program.entranceExams ?? [],
      course: {
        id: toId(program.courseId._id),
        name: program.courseId.name,
        shortName: program.courseId.shortName ?? null,
        slug: program.courseId.slug,
        category: program.courseId.category,
        level: program.courseId.level,
      },
      verificationStatus: program.verificationStatus,
      verifiedAt: program.verifiedAt ?? null,
      source: formatSourceSummary(program.sourceId),
    })),
    fees: fees.map((fee) => ({
      id: toId(fee._id),
      programId: toId(fee.programId),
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
      programId: toId(placement.programId),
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
