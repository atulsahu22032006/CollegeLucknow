import {
  Admission,
  College,
  Comparison,
  Fee,
  Placement,
  Program,
} from '../models/index.js';
import { MAX_COMPARISON_COLLEGES } from '../models/constants.js';
import { AppError } from '../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../utils/pagination.js';
import {
  assertValidObjectId,
  formatSourceSummary,
  toId,
} from '../utils/queryHelpers.js';

const SOURCE_SELECT = 'title url sourceType publisher academicYear checkedAt';

// Batch-loads comparable details for a set of collegeIds in constant query count (no N+1).
const buildComparisonColleges = async (orderedCollegeIds) => {
  const uniqueIds = [...new Set(orderedCollegeIds.map((id) => id.toString()))];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const colleges = await College.find({ _id: { $in: uniqueIds }, status: 'published' })
    .select(
      'name shortName slug institutionType ownership locality district state establishedYear officialWebsite facilities images universityId verificationStatus verifiedAt'
    )
    .populate({
      path: 'universityId',
      match: { status: 'published' },
      select: 'name shortName slug type',
    })
    .lean();

  const publishedCollegeIds = colleges.map((college) => college._id);
  if (publishedCollegeIds.length === 0) {
    return new Map();
  }

  const rawPrograms = await Program.find({
    collegeId: { $in: publishedCollegeIds },
    status: 'published',
  })
    .select(
      'collegeId courseId degree specialization duration studyMode seats eligibility entranceExams verificationStatus verifiedAt'
    )
    .populate({
      path: 'courseId',
      match: { isActive: true },
      select: 'name shortName slug category level',
    })
    .sort({ degree: 1, specialization: 1 })
    .lean();

  const publishedPrograms = rawPrograms.filter((program) => program.courseId);
  const programIds = publishedPrograms.map((program) => program._id);

  const [fees, placements, admissions] = await Promise.all([
    programIds.length > 0
      ? Fee.find({ programId: { $in: programIds } })
          .select(
            'programId academicYear feePeriod currency tuitionFee hostelFee otherCharges totalFee verificationStatus sourceId verifiedAt'
          )
          .populate({ path: 'sourceId', select: SOURCE_SELECT })
          .sort({ academicYear: -1, feePeriod: 1 })
          .lean()
      : [],
    programIds.length > 0
      ? Placement.find({ programId: { $in: programIds } })
          .select(
            'programId academicYear currency averagePackage medianPackage highestPackage placementPercentage studentsPlaced verificationStatus sourceId verifiedAt'
          )
          .populate({ path: 'sourceId', select: SOURCE_SELECT })
          .sort({ academicYear: -1 })
          .lean()
      : [],
    Admission.find({
      collegeId: { $in: publishedCollegeIds },
      $or: [{ programId: null }, { programId: { $in: programIds } }],
    })
      .select(
        'collegeId programId academicYear eligibilitySummary entranceExams selectionProcess applicationStartDate applicationEndDate officialPortalUrl status verificationStatus sourceId verifiedAt'
      )
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort({ academicYear: -1 })
      .lean(),
  ]);

  const programsByCollege = new Map();
  const programToCollege = new Map();
  for (const program of publishedPrograms) {
    const colKey = toId(program.collegeId);
    programToCollege.set(toId(program._id), colKey);
    if (!programsByCollege.has(colKey)) programsByCollege.set(colKey, []);
    programsByCollege.get(colKey).push({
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
    });
  }

  const feesByCollege = new Map();
  for (const fee of fees) {
    const colKey = programToCollege.get(toId(fee.programId));
    if (!colKey) continue;
    if (!feesByCollege.has(colKey)) feesByCollege.set(colKey, []);
    feesByCollege.get(colKey).push({
      id: toId(fee._id),
      programId: toId(fee.programId),
      academicYear: fee.academicYear,
      feePeriod: fee.feePeriod,
      currency: fee.currency,
      tuitionFee: fee.tuitionFee ?? null,
      hostelFee: fee.hostelFee ?? null,
      otherCharges: fee.otherCharges ?? null,
      totalFee: fee.totalFee ?? null,
      verificationStatus: fee.verificationStatus,
      verifiedAt: fee.verifiedAt ?? null,
      source: formatSourceSummary(fee.sourceId),
    });
  }

  const placementsByCollege = new Map();
  for (const placement of placements) {
    const colKey = programToCollege.get(toId(placement.programId));
    if (!colKey) continue;
    if (!placementsByCollege.has(colKey)) placementsByCollege.set(colKey, []);
    placementsByCollege.get(colKey).push({
      id: toId(placement._id),
      programId: toId(placement.programId),
      academicYear: placement.academicYear,
      currency: placement.currency,
      averagePackage: placement.averagePackage ?? null,
      medianPackage: placement.medianPackage ?? null,
      highestPackage: placement.highestPackage ?? null,
      placementPercentage: placement.placementPercentage ?? null,
      studentsPlaced: placement.studentsPlaced ?? null,
      verificationStatus: placement.verificationStatus,
      verifiedAt: placement.verifiedAt ?? null,
      source: formatSourceSummary(placement.sourceId),
    });
  }

  const admissionsByCollege = new Map();
  for (const admission of admissions) {
    const colKey = toId(admission.collegeId);
    if (!admissionsByCollege.has(colKey)) admissionsByCollege.set(colKey, []);
    admissionsByCollege.get(colKey).push({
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
      verificationStatus: admission.verificationStatus,
      verifiedAt: admission.verifiedAt ?? null,
      source: formatSourceSummary(admission.sourceId),
    });
  }

  const collegeMap = new Map();
  for (const college of colleges) {
    const colKey = toId(college._id);
    collegeMap.set(colKey, {
      id: colKey,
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
      facilities: college.facilities ?? [],
      images: college.images ?? [],
      university: college.universityId
        ? {
            id: toId(college.universityId._id),
            name: college.universityId.name,
            shortName: college.universityId.shortName ?? null,
            slug: college.universityId.slug,
            type: college.universityId.type,
          }
        : null,
      verificationStatus: college.verificationStatus,
      verifiedAt: college.verifiedAt ?? null,
      programs: programsByCollege.get(colKey) || [],
      fees: feesByCollege.get(colKey) || [],
      placements: placementsByCollege.get(colKey) || [],
      admissions: admissionsByCollege.get(colKey) || [],
    });
  }

  return collegeMap;
};

const formatComparisonResponse = (comparison, collegeMap) => {
  const collegeIds = comparison.collegeIds.map((id) => toId(id));
  return {
    id: toId(comparison._id),
    title: comparison.title,
    collegeIds,
    colleges: collegeIds.map((id) => collegeMap.get(id)).filter(Boolean),
    createdAt: comparison.createdAt,
    updatedAt: comparison.updatedAt,
  };
};

export const createComparison = async (userId, { title, collegeIds }) => {
  if (collegeIds.length > MAX_COMPARISON_COLLEGES) {
    throw new AppError(
      `You can compare a maximum of ${MAX_COMPARISON_COLLEGES} colleges at a time.`,
      400,
      'COMPARISON_LIMIT_EXCEEDED'
    );
  }

  const foundColleges = await College.find({
    _id: { $in: collegeIds },
    status: 'published',
  })
    .select('_id')
    .lean();

  if (foundColleges.length !== collegeIds.length) {
    const foundSet = new Set(foundColleges.map((c) => toId(c._id)));
    const missingIds = collegeIds.filter((id) => !foundSet.has(id));
    throw new AppError(
      'One or more selected colleges were not found or are unavailable.',
      404,
      'NOT_FOUND',
      missingIds.map((id) => ({ field: 'collegeIds', message: `College not found: ${id}` }))
    );
  }

  const comparison = await Comparison.create({
    userId,
    title: title || 'Saved Comparison',
    collegeIds,
  });

  const collegeMap = await buildComparisonColleges(collegeIds);
  return formatComparisonResponse(comparison, collegeMap);
};

export const listStudentComparisons = async (userId, { page = 1, limit = 12 }) => {
  const filter = { userId };

  const [comparisons, total] = await Promise.all([
    Comparison.find(filter)
      .select('title collegeIds createdAt updatedAt')
      .sort({ updatedAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Comparison.countDocuments(filter),
  ]);

  const allCollegeIds = comparisons.flatMap((c) => c.collegeIds || []);
  const collegeMap = await buildComparisonColleges(allCollegeIds);

  return {
    items: comparisons.map((comparison) => formatComparisonResponse(comparison, collegeMap)),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getStudentComparisonById = async (userId, id) => {
  assertValidObjectId(id, 'comparison ID');

  const comparison = await Comparison.findById(id)
    .select('userId title collegeIds createdAt updatedAt')
    .lean();

  if (!comparison) {
    throw new AppError('Comparison not found.', 404, 'NOT_FOUND');
  }

  if (toId(comparison.userId) !== userId) {
    throw new AppError(
      'You do not have permission to access this comparison.',
      403,
      'FORBIDDEN'
    );
  }

  const collegeMap = await buildComparisonColleges(comparison.collegeIds);
  return formatComparisonResponse(comparison, collegeMap);
};

export const deleteStudentComparison = async (userId, id) => {
  assertValidObjectId(id, 'comparison ID');

  const comparison = await Comparison.findById(id).select('userId').lean();
  if (!comparison) {
    throw new AppError('Comparison not found.', 404, 'NOT_FOUND');
  }

  if (toId(comparison.userId) !== userId) {
    throw new AppError(
      'You do not have permission to delete this comparison.',
      403,
      'FORBIDDEN'
    );
  }

  await Comparison.findByIdAndDelete(id);
};
