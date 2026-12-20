import { Admission, College, Program } from '../models/index.js';
import {
  buildPaginationMeta,
  emptyPaginatedResult,
  getPaginationSkip,
} from '../utils/pagination.js';
import {
  formatSourceSummary,
  toCaseInsensitiveRegex,
  toId,
} from '../utils/queryHelpers.js';

const SOURCE_SELECT = 'title url sourceType publisher academicYear checkedAt';

export const listPublicAdmissions = async (query) => {
  const {
    collegeId,
    universityId,
    programId,
    academicYear,
    entranceExam,
    status,
    sortBy = 'academicYear',
    sortOrder = 'desc',
    page = 1,
    limit = 12,
  } = query;

  // Strictly scope to published colleges.
  const collegeScope = { status: 'published' };
  if (collegeId) collegeScope._id = collegeId;
  if (universityId) collegeScope.universityId = universityId;

  const publishedColleges = await College.find(collegeScope).select('_id').lean();
  if (publishedColleges.length === 0) {
    return emptyPaginatedResult({ page, limit });
  }
  const publishedCollegeIds = publishedColleges.map((doc) => doc._id);

  // If programId is requested, ensure that program is published and belongs to a published college.
  // Otherwise include college-wide admissions (programId: null) and admissions linked to published programs.
  let programClause;
  if (programId) {
    const validProgram = await Program.exists({
      _id: programId,
      collegeId: { $in: publishedCollegeIds },
      status: 'published',
    });
    if (!validProgram) {
      return emptyPaginatedResult({ page, limit });
    }
    programClause = { programId };
  } else {
    const publishedProgramIds = await Program.distinct('_id', {
      collegeId: { $in: publishedCollegeIds },
      status: 'published',
    });
    programClause = {
      $or: [{ programId: null }, { programId: { $in: publishedProgramIds } }],
    };
  }

  const filter = {
    collegeId: { $in: publishedCollegeIds },
    ...programClause,
  };

  if (academicYear) {
    filter.academicYear = academicYear;
  }

  if (entranceExam) {
    filter.entranceExams = toCaseInsensitiveRegex(entranceExam);
  }

  if (status) {
    filter.status = status;
  }

  const direction = sortOrder === 'asc' ? 1 : -1;
  const sortMap = {
    academicYear: { academicYear: direction, createdAt: -1 },
    applicationEndDate: { applicationEndDate: direction, academicYear: -1 },
    createdAt: { createdAt: direction },
  };

  const [admissions, total] = await Promise.all([
    Admission.find(filter)
      .select(
        'collegeId programId academicYear eligibilitySummary entranceExams selectionProcess applicationStartDate applicationEndDate officialPortalUrl status notes verificationStatus sourceId verifiedAt'
      )
      .populate({
        path: 'collegeId',
        select: 'name shortName slug locality district ownership',
      })
      .populate({
        path: 'programId',
        select: 'degree specialization studyMode',
      })
      .populate({ path: 'sourceId', select: SOURCE_SELECT })
      .sort(sortMap[sortBy] || sortMap.academicYear)
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Admission.countDocuments(filter),
  ]);

  return {
    items: admissions.map((admission) => ({
      id: toId(admission._id),
      academicYear: admission.academicYear,
      scope: admission.programId ? 'program' : 'college_wide',
      college: admission.collegeId
        ? {
            id: toId(admission.collegeId._id),
            name: admission.collegeId.name,
            shortName: admission.collegeId.shortName ?? null,
            slug: admission.collegeId.slug,
            locality: admission.collegeId.locality ?? null,
            district: admission.collegeId.district,
            ownership: admission.collegeId.ownership,
          }
        : null,
      program: admission.programId
        ? {
            id: toId(admission.programId._id),
            degree: admission.programId.degree,
            specialization: admission.programId.specialization ?? null,
            studyMode: admission.programId.studyMode,
          }
        : null,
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
    meta: buildPaginationMeta({ page, limit, total }),
  };
};
