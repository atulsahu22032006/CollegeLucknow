import {
  Admission,
  College,
  Course,
  Enquiry,
  Fee,
  Placement,
  Program,
  Review,
  Source,
} from '../../models/index.js';
import { AppError } from '../../utils/appError.js';
import {
  buildPaginationMeta,
  emptyPaginatedResult,
  getPaginationSkip,
} from '../../utils/pagination.js';
import { assertValidObjectId, toCaseInsensitiveRegex } from '../../utils/queryHelpers.js';
import { computeChanges, recordAuditLog } from '../auditLog.service.js';
import { blockIfReferenced, ensureRefExists, serializeDoc } from './adminHelpers.js';

const PROGRAM_AUDIT_FIELDS = [
  'collegeId',
  'courseId',
  'degree',
  'specialization',
  'duration',
  'studyMode',
  'seats',
  'status',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const FEE_AUDIT_FIELDS = [
  'programId',
  'academicYear',
  'feePeriod',
  'tuitionFee',
  'hostelFee',
  'otherCharges',
  'totalFee',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const ADMISSION_AUDIT_FIELDS = [
  'collegeId',
  'programId',
  'academicYear',
  'status',
  'applicationStartDate',
  'applicationEndDate',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const PLACEMENT_AUDIT_FIELDS = [
  'programId',
  'academicYear',
  'averagePackage',
  'medianPackage',
  'highestPackage',
  'placementPercentage',
  'studentsPlaced',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const resolveProgramIdsForCollege = async (collegeId) => {
  const docs = await Program.find({ collegeId }).select('_id').lean();
  return docs.map((d) => d._id);
};

// ================= PROGRAMS =================
export const adminListPrograms = async (query) => {
  const {
    search,
    collegeId,
    courseId,
    status,
    studyMode,
    verificationStatus,
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ degree: regex }, { specialization: regex }];
  }
  if (collegeId) filter.collegeId = collegeId;
  if (courseId) filter.courseId = courseId;
  if (status) filter.status = status;
  if (studyMode) filter.studyMode = studyMode;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const [items, total] = await Promise.all([
    Program.find(filter)
      .populate({ path: 'collegeId', select: 'name shortName slug status' })
      .populate({ path: 'courseId', select: 'name shortName slug category level isActive' })
      .sort({ updatedAt: sortOrder === 'asc' ? 1 : -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Program.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetProgramById = async (id) => {
  assertValidObjectId(id, 'program ID');
  const doc = await Program.findById(id)
    .populate({ path: 'collegeId', select: 'name shortName slug status' })
    .populate({ path: 'courseId', select: 'name shortName slug category level isActive' })
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('Program not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateProgram = async (req, payload) => {
  await Promise.all([
    ensureRefExists(College, payload.collegeId, 'college'),
    ensureRefExists(Course, payload.courseId, 'course'),
    ensureRefExists(Source, payload.sourceId, 'source'),
  ]);

  const created = await Program.create(payload);
  await recordAuditLog({
    req,
    action: 'PROGRAM_CREATED',
    entityType: 'program',
    entityId: created._id,
    changes: { collegeId: created.collegeId, courseId: created.courseId, degree: created.degree, status: created.status },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateProgram = async (req, id, payload) => {
  assertValidObjectId(id, 'program ID');
  const existing = await Program.findById(id).lean();
  if (!existing) throw new AppError('Program not found.', 404, 'NOT_FOUND');

  await Promise.all([
    payload.collegeId !== undefined ? ensureRefExists(College, payload.collegeId, 'college') : null,
    payload.courseId !== undefined ? ensureRefExists(Course, payload.courseId, 'course') : null,
    payload.sourceId !== undefined ? ensureRefExists(Source, payload.sourceId, 'source') : null,
  ]);

  const updated = await Program.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'PROGRAM_UPDATED',
    entityType: 'program',
    entityId: updated._id,
    changes: computeChanges(existing, updated, PROGRAM_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminUpdateProgramStatus = async (req, id, status) => {
  assertValidObjectId(id, 'program ID');
  const existing = await Program.findById(id).lean();
  if (!existing) throw new AppError('Program not found.', 404, 'NOT_FOUND');

  const updated = await Program.findByIdAndUpdate(
    id,
    { $set: { status } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: status === 'published' ? 'PROGRAM_PUBLISHED' : status === 'inactive' ? 'PROGRAM_DEACTIVATED' : 'PROGRAM_UNPUBLISHED',
    entityType: 'program',
    entityId: updated._id,
    changes: { status: { from: existing.status, to: updated.status } },
  });

  return serializeDoc(updated);
};

export const adminDeleteProgram = async (req, id) => {
  assertValidObjectId(id, 'program ID');
  const existing = await Program.findById(id).lean();
  if (!existing) throw new AppError('Program not found.', 404, 'NOT_FOUND');

  await blockIfReferenced('program', [
    { label: 'fees', Model: Fee, filter: { programId: id } },
    { label: 'placements', Model: Placement, filter: { programId: id } },
    { label: 'admissions', Model: Admission, filter: { programId: id } },
    { label: 'reviews', Model: Review, filter: { programId: id } },
    { label: 'enquiries', Model: Enquiry, filter: { programId: id } },
  ]);

  await Program.findByIdAndDelete(id);
  await recordAuditLog({
    req,
    action: 'PROGRAM_DELETED',
    entityType: 'program',
    entityId: existing._id,
    changes: { degree: existing.degree, collegeId: existing.collegeId },
  });
};

// ================= FEES =================
export const adminListFees = async (query) => {
  const { programId, collegeId, academicYear, feePeriod, verificationStatus, page = 1, limit = 20 } = query;
  const filter = {};

  if (programId) {
    filter.programId = programId;
  } else if (collegeId) {
    const progIds = await resolveProgramIdsForCollege(collegeId);
    if (progIds.length === 0) return emptyPaginatedResult({ page, limit });
    filter.programId = { $in: progIds };
  }
  if (academicYear) filter.academicYear = academicYear;
  if (feePeriod) filter.feePeriod = feePeriod;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const [items, total] = await Promise.all([
    Fee.find(filter)
      .populate({
        path: 'programId',
        select: 'degree specialization collegeId',
        populate: { path: 'collegeId', select: 'name slug' },
      })
      .populate({ path: 'sourceId', select: 'title url sourceType' })
      .sort({ academicYear: -1, updatedAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Fee.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetFeeById = async (id) => {
  assertValidObjectId(id, 'fee ID');
  const doc = await Fee.findById(id)
    .populate({ path: 'programId', select: 'degree specialization collegeId' })
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('Fee record not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateFee = async (req, payload) => {
  await Promise.all([
    ensureRefExists(Program, payload.programId, 'program'),
    ensureRefExists(Source, payload.sourceId, 'source'),
  ]);

  const created = await Fee.create(payload);
  await recordAuditLog({
    req,
    action: 'FEE_CREATED',
    entityType: 'fee',
    entityId: created._id,
    changes: { programId: created.programId, academicYear: created.academicYear, totalFee: created.totalFee },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateFee = async (req, id, payload) => {
  assertValidObjectId(id, 'fee ID');
  const existing = await Fee.findById(id).lean();
  if (!existing) throw new AppError('Fee record not found.', 404, 'NOT_FOUND');

  await Promise.all([
    payload.programId !== undefined ? ensureRefExists(Program, payload.programId, 'program') : null,
    payload.sourceId !== undefined ? ensureRefExists(Source, payload.sourceId, 'source') : null,
  ]);

  const updated = await Fee.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'FEE_UPDATED',
    entityType: 'fee',
    entityId: updated._id,
    changes: computeChanges(existing, updated, FEE_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminDeleteFee = async (req, id) => {
  assertValidObjectId(id, 'fee ID');
  const existing = await Fee.findByIdAndDelete(id).lean();
  if (!existing) throw new AppError('Fee record not found.', 404, 'NOT_FOUND');

  await recordAuditLog({
    req,
    action: 'FEE_DELETED',
    entityType: 'fee',
    entityId: existing._id,
    changes: { programId: existing.programId, academicYear: existing.academicYear },
  });
};

// ================= ADMISSIONS =================
const ensureAdmissionProgramBelongsToCollege = async (collegeId, programId) => {
  if (!programId) return;
  const program = await Program.findById(programId).select('collegeId').lean();
  if (!program) {
    throw new AppError('Referenced program does not exist.', 404, 'NOT_FOUND');
  }
  if (program.collegeId.toString() !== collegeId.toString()) {
    throw new AppError(
      'Selected program does not belong to the specified college.',
      400,
      'VALIDATION_ERROR'
    );
  }
};

export const adminListAdmissions = async (query) => {
  const { collegeId, programId, academicYear, status, verificationStatus, page = 1, limit = 20 } = query;
  const filter = {};
  if (collegeId) filter.collegeId = collegeId;
  if (programId) filter.programId = programId;
  if (academicYear) filter.academicYear = academicYear;
  if (status) filter.status = status;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const [items, total] = await Promise.all([
    Admission.find(filter)
      .populate({ path: 'collegeId', select: 'name shortName slug status' })
      .populate({ path: 'programId', select: 'degree specialization' })
      .populate({ path: 'sourceId', select: 'title url sourceType' })
      .sort({ academicYear: -1, updatedAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Admission.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetAdmissionById = async (id) => {
  assertValidObjectId(id, 'admission ID');
  const doc = await Admission.findById(id)
    .populate({ path: 'collegeId', select: 'name shortName slug status' })
    .populate({ path: 'programId', select: 'degree specialization' })
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('Admission record not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateAdmission = async (req, payload) => {
  await Promise.all([
    ensureRefExists(College, payload.collegeId, 'college'),
    ensureRefExists(Source, payload.sourceId, 'source'),
    ensureAdmissionProgramBelongsToCollege(payload.collegeId, payload.programId),
  ]);

  const created = await Admission.create(payload);
  await recordAuditLog({
    req,
    action: 'ADMISSION_CREATED',
    entityType: 'admission',
    entityId: created._id,
    changes: { collegeId: created.collegeId, programId: created.programId, academicYear: created.academicYear },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateAdmission = async (req, id, payload) => {
  assertValidObjectId(id, 'admission ID');
  const existing = await Admission.findById(id).lean();
  if (!existing) throw new AppError('Admission record not found.', 404, 'NOT_FOUND');

  const mergedCollegeId = payload.collegeId ?? existing.collegeId;
  const mergedProgramId = payload.programId !== undefined ? payload.programId : existing.programId;
  const mergedStart = payload.applicationStartDate !== undefined ? payload.applicationStartDate : existing.applicationStartDate;
  const mergedEnd = payload.applicationEndDate !== undefined ? payload.applicationEndDate : existing.applicationEndDate;

  if (mergedStart && mergedEnd && new Date(mergedEnd) < new Date(mergedStart)) {
    throw new AppError('Application end date cannot be earlier than start date.', 400, 'VALIDATION_ERROR');
  }

  await Promise.all([
    payload.collegeId !== undefined ? ensureRefExists(College, payload.collegeId, 'college') : null,
    payload.sourceId !== undefined ? ensureRefExists(Source, payload.sourceId, 'source') : null,
    ensureAdmissionProgramBelongsToCollege(mergedCollegeId, mergedProgramId),
  ]);

  const updated = await Admission.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'ADMISSION_UPDATED',
    entityType: 'admission',
    entityId: updated._id,
    changes: computeChanges(existing, updated, ADMISSION_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminDeleteAdmission = async (req, id) => {
  assertValidObjectId(id, 'admission ID');
  const existing = await Admission.findByIdAndDelete(id).lean();
  if (!existing) throw new AppError('Admission record not found.', 404, 'NOT_FOUND');

  await recordAuditLog({
    req,
    action: 'ADMISSION_DELETED',
    entityType: 'admission',
    entityId: existing._id,
    changes: { collegeId: existing.collegeId, academicYear: existing.academicYear },
  });
};

// ================= PLACEMENTS =================
export const adminListPlacements = async (query) => {
  const { programId, collegeId, academicYear, verificationStatus, page = 1, limit = 20 } = query;
  const filter = {};

  if (programId) {
    filter.programId = programId;
  } else if (collegeId) {
    const progIds = await resolveProgramIdsForCollege(collegeId);
    if (progIds.length === 0) return emptyPaginatedResult({ page, limit });
    filter.programId = { $in: progIds };
  }
  if (academicYear) filter.academicYear = academicYear;
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const [items, total] = await Promise.all([
    Placement.find(filter)
      .populate({
        path: 'programId',
        select: 'degree specialization collegeId',
        populate: { path: 'collegeId', select: 'name slug' },
      })
      .populate({ path: 'sourceId', select: 'title url sourceType' })
      .sort({ academicYear: -1, updatedAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Placement.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetPlacementById = async (id) => {
  assertValidObjectId(id, 'placement ID');
  const doc = await Placement.findById(id)
    .populate({ path: 'programId', select: 'degree specialization collegeId' })
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('Placement record not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreatePlacement = async (req, payload) => {
  await Promise.all([
    ensureRefExists(Program, payload.programId, 'program'),
    ensureRefExists(Source, payload.sourceId, 'source'),
  ]);

  const created = await Placement.create(payload);
  await recordAuditLog({
    req,
    action: 'PLACEMENT_CREATED',
    entityType: 'placement',
    entityId: created._id,
    changes: { programId: created.programId, academicYear: created.academicYear, verificationStatus: created.verificationStatus },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdatePlacement = async (req, id, payload) => {
  assertValidObjectId(id, 'placement ID');
  const existing = await Placement.findById(id).lean();
  if (!existing) throw new AppError('Placement record not found.', 404, 'NOT_FOUND');

  await Promise.all([
    payload.programId !== undefined ? ensureRefExists(Program, payload.programId, 'program') : null,
    payload.sourceId !== undefined ? ensureRefExists(Source, payload.sourceId, 'source') : null,
  ]);

  const updated = await Placement.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'PLACEMENT_UPDATED',
    entityType: 'placement',
    entityId: updated._id,
    changes: computeChanges(existing, updated, PLACEMENT_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminDeletePlacement = async (req, id) => {
  assertValidObjectId(id, 'placement ID');
  const existing = await Placement.findByIdAndDelete(id).lean();
  if (!existing) throw new AppError('Placement record not found.', 404, 'NOT_FOUND');

  await recordAuditLog({
    req,
    action: 'PLACEMENT_DELETED',
    entityType: 'placement',
    entityId: existing._id,
    changes: { programId: existing.programId, academicYear: existing.academicYear },
  });
};
