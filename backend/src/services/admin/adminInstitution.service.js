import {
  Admission,
  College,
  Comparison,
  Course,
  Enquiry,
  Program,
  Review,
  Shortlist,
  Source,
  University,
} from '../../models/index.js';
import { AppError } from '../../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../../utils/pagination.js';
import {
  assertValidObjectId,
  toCaseInsensitiveRegex,
  toExactCaseInsensitiveRegex,
} from '../../utils/queryHelpers.js';
import { computeChanges, recordAuditLog } from '../auditLog.service.js';
import { blockIfReferenced, ensureRefExists, serializeDoc, slugify } from './adminHelpers.js';

const COLLEGE_AUDIT_FIELDS = [
  'name',
  'shortName',
  'slug',
  'universityId',
  'institutionType',
  'ownership',
  'locality',
  'district',
  'status',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const UNIVERSITY_AUDIT_FIELDS = [
  'name',
  'shortName',
  'slug',
  'type',
  'district',
  'status',
  'verificationStatus',
  'sourceId',
  'verifiedAt',
];

const COURSE_AUDIT_FIELDS = [
  'name',
  'shortName',
  'slug',
  'category',
  'level',
  'typicalDuration',
  'isActive',
];

// ================= COLLEGES =================
export const adminListColleges = async (query) => {
  const {
    search,
    status,
    institutionType,
    ownership,
    universityId,
    locality,
    verificationStatus,
    sortBy = 'updatedAt',
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }, { slug: regex }];
  }
  if (status) filter.status = status;
  if (institutionType) filter.institutionType = institutionType;
  if (ownership) filter.ownership = ownership;
  if (universityId) filter.universityId = universityId;
  if (locality) filter.locality = toCaseInsensitiveRegex(locality);
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const dir = sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    College.find(filter)
      .populate({ path: 'universityId', select: 'name shortName slug status' })
      .sort({ [sortBy]: dir })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    College.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetCollegeById = async (id) => {
  assertValidObjectId(id, 'college ID');
  const doc = await College.findById(id)
    .populate({ path: 'universityId', select: 'name shortName slug status' })
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('College not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateCollege = async (req, payload) => {
  const slug = payload.slug || slugify(payload.name);
  if (!slug) throw new AppError('A valid slug could not be generated from name.', 400, 'VALIDATION_ERROR');

  await Promise.all([
    ensureRefExists(University, payload.universityId, 'university'),
    ensureRefExists(Source, payload.sourceId, 'source'),
  ]);

  const created = await College.create({ ...payload, slug });
  await recordAuditLog({
    req,
    action: 'COLLEGE_CREATED',
    entityType: 'college',
    entityId: created._id,
    changes: { status: created.status, name: created.name, slug: created.slug },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateCollege = async (req, id, payload) => {
  assertValidObjectId(id, 'college ID');
  const existing = await College.findById(id).lean();
  if (!existing) throw new AppError('College not found.', 404, 'NOT_FOUND');

  await Promise.all([
    payload.universityId !== undefined ? ensureRefExists(University, payload.universityId, 'university') : null,
    payload.sourceId !== undefined ? ensureRefExists(Source, payload.sourceId, 'source') : null,
  ]);

  const updated = await College.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'COLLEGE_UPDATED',
    entityType: 'college',
    entityId: updated._id,
    changes: computeChanges(existing, updated, COLLEGE_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminUpdateCollegeStatus = async (req, id, status) => {
  assertValidObjectId(id, 'college ID');
  const existing = await College.findById(id).lean();
  if (!existing) throw new AppError('College not found.', 404, 'NOT_FOUND');

  const updated = await College.findByIdAndUpdate(
    id,
    { $set: { status } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  const actionMap = {
    published: 'COLLEGE_PUBLISHED',
    draft: 'COLLEGE_UNPUBLISHED',
    inactive: 'COLLEGE_DEACTIVATED',
  };

  await recordAuditLog({
    req,
    action: actionMap[status] || 'COLLEGE_STATUS_UPDATED',
    entityType: 'college',
    entityId: updated._id,
    changes: { status: { from: existing.status, to: updated.status } },
  });

  return serializeDoc(updated);
};

export const adminDeleteCollege = async (req, id) => {
  assertValidObjectId(id, 'college ID');
  const existing = await College.findById(id).lean();
  if (!existing) throw new AppError('College not found.', 404, 'NOT_FOUND');

  await blockIfReferenced('college', [
    { label: 'programs', Model: Program, filter: { collegeId: id } },
    { label: 'admissions', Model: Admission, filter: { collegeId: id } },
    { label: 'reviews', Model: Review, filter: { collegeId: id } },
    { label: 'shortlists', Model: Shortlist, filter: { collegeId: id } },
    { label: 'comparisons', Model: Comparison, filter: { collegeIds: id } },
    { label: 'enquiries', Model: Enquiry, filter: { collegeId: id } },
  ]);

  await College.findByIdAndDelete(id);
  await recordAuditLog({
    req,
    action: 'COLLEGE_DELETED',
    entityType: 'college',
    entityId: existing._id,
    changes: { name: existing.name, slug: existing.slug },
  });
};

// ================= UNIVERSITIES =================
export const adminListUniversities = async (query) => {
  const {
    search,
    status,
    type,
    district,
    verificationStatus,
    sortBy = 'updatedAt',
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }, { slug: regex }];
  }
  if (status) filter.status = status;
  if (type) filter.type = type;
  if (district) filter.district = toExactCaseInsensitiveRegex(district);
  if (verificationStatus) filter.verificationStatus = verificationStatus;

  const dir = sortOrder === 'asc' ? 1 : -1;
  const [items, total] = await Promise.all([
    University.find(filter)
      .sort({ [sortBy]: dir })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    University.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetUniversityById = async (id) => {
  assertValidObjectId(id, 'university ID');
  const doc = await University.findById(id)
    .populate({ path: 'sourceId', select: 'title url sourceType academicYear checkedAt' })
    .lean();
  if (!doc) throw new AppError('University not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateUniversity = async (req, payload) => {
  const slug = payload.slug || slugify(payload.name);
  if (!slug) throw new AppError('A valid slug could not be generated from name.', 400, 'VALIDATION_ERROR');

  await ensureRefExists(Source, payload.sourceId, 'source');

  if (Array.isArray(payload.recognition)) {
    for (const item of payload.recognition) {
      await ensureRefExists(Source, item.sourceId, 'recognition source');
    }
  }

  const created = await University.create({ ...payload, slug });
  await recordAuditLog({
    req,
    action: 'UNIVERSITY_CREATED',
    entityType: 'university',
    entityId: created._id,
    changes: { status: created.status, name: created.name, slug: created.slug },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateUniversity = async (req, id, payload) => {
  assertValidObjectId(id, 'university ID');
  const existing = await University.findById(id).lean();
  if (!existing) throw new AppError('University not found.', 404, 'NOT_FOUND');

  if (payload.sourceId !== undefined) {
    await ensureRefExists(Source, payload.sourceId, 'source');
  }
  if (Array.isArray(payload.recognition)) {
    for (const item of payload.recognition) {
      await ensureRefExists(Source, item.sourceId, 'recognition source');
    }
  }

  const updated = await University.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'UNIVERSITY_UPDATED',
    entityType: 'university',
    entityId: updated._id,
    changes: computeChanges(existing, updated, UNIVERSITY_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminUpdateUniversityStatus = async (req, id, status) => {
  assertValidObjectId(id, 'university ID');
  const existing = await University.findById(id).lean();
  if (!existing) throw new AppError('University not found.', 404, 'NOT_FOUND');

  const updated = await University.findByIdAndUpdate(
    id,
    { $set: { status } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  const actionMap = {
    published: 'UNIVERSITY_PUBLISHED',
    draft: 'UNIVERSITY_UNPUBLISHED',
    inactive: 'UNIVERSITY_DEACTIVATED',
  };

  await recordAuditLog({
    req,
    action: actionMap[status] || 'UNIVERSITY_STATUS_UPDATED',
    entityType: 'university',
    entityId: updated._id,
    changes: { status: { from: existing.status, to: updated.status } },
  });

  return serializeDoc(updated);
};

export const adminDeleteUniversity = async (req, id) => {
  assertValidObjectId(id, 'university ID');
  const existing = await University.findById(id).lean();
  if (!existing) throw new AppError('University not found.', 404, 'NOT_FOUND');

  await blockIfReferenced('university', [
    { label: 'colleges', Model: College, filter: { universityId: id } },
  ]);

  await University.findByIdAndDelete(id);
  await recordAuditLog({
    req,
    action: 'UNIVERSITY_DELETED',
    entityType: 'university',
    entityId: existing._id,
    changes: { name: existing.name, slug: existing.slug },
  });
};

// ================= COURSES =================
export const adminListCourses = async (query) => {
  const {
    search,
    category,
    level,
    isActive,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { shortName: regex }, { slug: regex }];
  }
  if (category) filter.category = toExactCaseInsensitiveRegex(category);
  if (level) filter.level = level;
  if (isActive !== undefined) filter.isActive = isActive;

  const dir = sortOrder === 'desc' ? -1 : 1;
  const [items, total] = await Promise.all([
    Course.find(filter)
      .sort({ [sortBy]: dir })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Course.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetCourseById = async (id) => {
  assertValidObjectId(id, 'course ID');
  const doc = await Course.findById(id).lean();
  if (!doc) throw new AppError('Course not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateCourse = async (req, payload) => {
  const slug = payload.slug || slugify(payload.name);
  if (!slug) throw new AppError('A valid slug could not be generated from name.', 400, 'VALIDATION_ERROR');

  const created = await Course.create({ ...payload, slug });
  await recordAuditLog({
    req,
    action: 'COURSE_CREATED',
    entityType: 'course',
    entityId: created._id,
    changes: { name: created.name, slug: created.slug, category: created.category, level: created.level },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateCourse = async (req, id, payload) => {
  assertValidObjectId(id, 'course ID');
  const existing = await Course.findById(id).lean();
  if (!existing) throw new AppError('Course not found.', 404, 'NOT_FOUND');

  const updated = await Course.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'COURSE_UPDATED',
    entityType: 'course',
    entityId: updated._id,
    changes: computeChanges(existing, updated, COURSE_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminUpdateCourseActive = async (req, id, isActive) => {
  assertValidObjectId(id, 'course ID');
  const existing = await Course.findById(id).lean();
  if (!existing) throw new AppError('Course not found.', 404, 'NOT_FOUND');

  const updated = await Course.findByIdAndUpdate(
    id,
    { $set: { isActive } },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: isActive ? 'COURSE_ACTIVATED' : 'COURSE_DEACTIVATED',
    entityType: 'course',
    entityId: updated._id,
    changes: { isActive: { from: existing.isActive, to: updated.isActive } },
  });

  return serializeDoc(updated);
};

export const adminDeleteCourse = async (req, id) => {
  assertValidObjectId(id, 'course ID');
  const existing = await Course.findById(id).lean();
  if (!existing) throw new AppError('Course not found.', 404, 'NOT_FOUND');

  await blockIfReferenced('course', [
    { label: 'programs', Model: Program, filter: { courseId: id } },
  ]);

  await Course.findByIdAndDelete(id);
  await recordAuditLog({
    req,
    action: 'COURSE_DELETED',
    entityType: 'course',
    entityId: existing._id,
    changes: { name: existing.name, slug: existing.slug },
  });
};
