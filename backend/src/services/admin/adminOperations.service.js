import {
  Admission,
  College,
  Enquiry,
  Fee,
  Placement,
  Program,
  Review,
  Source,
  University,
  User,
} from '../../models/index.js';
import { AppError } from '../../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../../utils/pagination.js';
import { assertValidObjectId, toCaseInsensitiveRegex } from '../../utils/queryHelpers.js';
import { computeChanges, recordAuditLog } from '../auditLog.service.js';
import { blockIfReferenced, ensureRefExists, serializeDoc } from './adminHelpers.js';

const SOURCE_AUDIT_FIELDS = [
  'title',
  'url',
  'sourceType',
  'publisher',
  'academicYear',
  'checkedAt',
];

// ================= REVIEWS =================
export const adminListReviews = async (query) => {
  const { status, collegeId, rating, page = 1, limit = 20 } = query;
  const filter = {};
  if (status) filter.status = status;
  if (collegeId) filter.collegeId = collegeId;
  if (rating) filter.rating = rating;

  const [items, total] = await Promise.all([
    Review.find(filter)
      .populate({ path: 'userId', select: 'name email' })
      .populate({ path: 'collegeId', select: 'name slug' })
      .populate({ path: 'moderatedBy', select: 'name email' })
      .sort({ createdAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Review.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetReviewById = async (id) => {
  assertValidObjectId(id, 'review ID');
  const doc = await Review.findById(id)
    .populate({ path: 'userId', select: 'name email' })
    .populate({ path: 'collegeId', select: 'name slug' })
    .populate({ path: 'moderatedBy', select: 'name email' })
    .lean();
  if (!doc) throw new AppError('Review not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminModerateReview = async (req, id, { status, moderationNote }) => {
  assertValidObjectId(id, 'review ID');
  const existing = await Review.findById(id).lean();
  if (!existing) throw new AppError('Review not found.', 404, 'NOT_FOUND');

  const updated = await Review.findByIdAndUpdate(
    id,
    {
      $set: {
        status,
        moderationNote: moderationNote !== undefined ? moderationNote : existing.moderationNote,
        moderatedBy: req.user.id,
        moderatedAt: new Date(),
      },
    },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: `REVIEW_${status.toUpperCase()}`,
    entityType: 'review',
    entityId: updated._id,
    changes: { status: { from: existing.status, to: updated.status }, moderationNote: updated.moderationNote },
  });

  return serializeDoc(updated);
};

export const adminDeleteReview = async (req, id) => {
  assertValidObjectId(id, 'review ID');
  const existing = await Review.findByIdAndDelete(id).lean();
  if (!existing) throw new AppError('Review not found.', 404, 'NOT_FOUND');

  await recordAuditLog({
    req,
    action: 'REVIEW_DELETED',
    entityType: 'review',
    entityId: existing._id,
    changes: { collegeId: existing.collegeId, rating: existing.rating },
  });
};

// ================= ENQUIRIES =================
export const adminListEnquiries = async (query) => {
  const { status, collegeId, search, page = 1, limit = 20 } = query;
  const filter = {};
  if (status) filter.status = status;
  if (collegeId) filter.collegeId = collegeId;
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ name: regex }, { email: regex }, { subject: regex }];
  }

  const [items, total] = await Promise.all([
    Enquiry.find(filter)
      .populate({ path: 'collegeId', select: 'name slug' })
      .populate({ path: 'programId', select: 'degree specialization' })
      .populate({ path: 'assignedTo', select: 'name email' })
      .sort({ createdAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetEnquiryById = async (id) => {
  assertValidObjectId(id, 'enquiry ID');
  const doc = await Enquiry.findById(id)
    .populate({ path: 'collegeId', select: 'name slug' })
    .populate({ path: 'programId', select: 'degree specialization' })
    .populate({ path: 'assignedTo', select: 'name email' })
    .lean();
  if (!doc) throw new AppError('Enquiry not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminUpdateEnquiry = async (req, id, payload) => {
  assertValidObjectId(id, 'enquiry ID');
  const existing = await Enquiry.findById(id).lean();
  if (!existing) throw new AppError('Enquiry not found.', 404, 'NOT_FOUND');

  if (payload.assignedTo) {
    await ensureRefExists(User, payload.assignedTo, 'assigned user');
  }

  const updateFields = { ...payload };
  if (payload.status === 'resolved' && !existing.resolvedAt) {
    updateFields.resolvedAt = new Date();
  } else if (payload.status === 'new' || payload.status === 'in_review') {
    updateFields.resolvedAt = null;
  }

  const updated = await Enquiry.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'ENQUIRY_UPDATED',
    entityType: 'enquiry',
    entityId: updated._id,
    changes: computeChanges(existing, updated, ['status', 'adminNote', 'assignedTo', 'resolvedAt']),
  });

  return serializeDoc(updated);
};

// ================= SOURCES =================
export const adminListSources = async (query) => {
  const { search, sourceType, academicYear, page = 1, limit = 20 } = query;
  const filter = {};
  if (search) {
    const regex = toCaseInsensitiveRegex(search);
    filter.$or = [{ title: regex }, { publisher: regex }];
  }
  if (sourceType) filter.sourceType = sourceType;
  if (academicYear) filter.academicYear = academicYear;

  const [items, total] = await Promise.all([
    Source.find(filter)
      .populate({ path: 'addedBy', select: 'name email' })
      .sort({ updatedAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    Source.countDocuments(filter),
  ]);

  return { items: items.map(serializeDoc), meta: buildPaginationMeta({ page, limit, total }) };
};

export const adminGetSourceById = async (id) => {
  assertValidObjectId(id, 'source ID');
  const doc = await Source.findById(id)
    .populate({ path: 'addedBy', select: 'name email' })
    .lean();
  if (!doc) throw new AppError('Source not found.', 404, 'NOT_FOUND');
  return serializeDoc(doc);
};

export const adminCreateSource = async (req, payload) => {
  const created = await Source.create({
    ...payload,
    addedBy: req.user.id,
  });

  await recordAuditLog({
    req,
    action: 'SOURCE_CREATED',
    entityType: 'source',
    entityId: created._id,
    changes: { title: created.title, sourceType: created.sourceType, url: created.url },
  });

  return serializeDoc(created.toObject());
};

export const adminUpdateSource = async (req, id, payload) => {
  assertValidObjectId(id, 'source ID');
  const existing = await Source.findById(id).lean();
  if (!existing) throw new AppError('Source not found.', 404, 'NOT_FOUND');

  const updated = await Source.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  await recordAuditLog({
    req,
    action: 'SOURCE_UPDATED',
    entityType: 'source',
    entityId: updated._id,
    changes: computeChanges(existing, updated, SOURCE_AUDIT_FIELDS),
  });

  return serializeDoc(updated);
};

export const adminDeleteSource = async (req, id) => {
  assertValidObjectId(id, 'source ID');
  const existing = await Source.findById(id).lean();
  if (!existing) throw new AppError('Source not found.', 404, 'NOT_FOUND');

  await blockIfReferenced('source', [
    { label: 'universities', Model: University, filter: { $or: [{ sourceId: id }, { 'recognition.sourceId': id }] } },
    { label: 'colleges', Model: College, filter: { sourceId: id } },
    { label: 'programs', Model: Program, filter: { sourceId: id } },
    { label: 'fees', Model: Fee, filter: { sourceId: id } },
    { label: 'admissions', Model: Admission, filter: { sourceId: id } },
    { label: 'placements', Model: Placement, filter: { sourceId: id } },
  ]);

  await Source.findByIdAndDelete(id);
  await recordAuditLog({
    req,
    action: 'SOURCE_DELETED',
    entityType: 'source',
    entityId: existing._id,
    changes: { title: existing.title },
  });
};
