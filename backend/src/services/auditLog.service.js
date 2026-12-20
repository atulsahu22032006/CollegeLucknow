import { AuditLog } from '../models/index.js';
import { AppError } from '../utils/appError.js';
import { buildPaginationMeta, getPaginationSkip } from '../utils/pagination.js';
import { assertValidObjectId, toId } from '../utils/queryHelpers.js';

const SENSITIVE_KEYS = new Set(['password', 'token', 'jwt', 'secret', 'csrfToken']);

const sanitizeValue = (value) => {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object' && typeof value.toHexString === 'function') {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEYS.has(key)) continue;
      clean[key] = sanitizeValue(val);
    }
    return clean;
  }
  return value;
};

export const computeChanges = (before, after, fields) => {
  const diff = {};
  for (const field of fields) {
    const prev = sanitizeValue(before?.[field] ?? null);
    const next = sanitizeValue(after?.[field] ?? null);
    if (JSON.stringify(prev) !== JSON.stringify(next)) {
      diff[field] = { from: prev, to: next };
    }
  }
  return Object.keys(diff).length > 0 ? diff : null;
};

export const recordAuditLog = async ({ req, action, entityType, entityId, changes = null }) => {
  if (!req?.user?.id || !entityId) {
    return null;
  }

  return AuditLog.create({
    actorId: req.user.id,
    action,
    entityType,
    entityId,
    changes: changes ? sanitizeValue(changes) : null,
    metadata: {
      ipAddress: req.ip || null,
      userAgent: req.get?.('user-agent')?.slice(0, 500) || null,
    },
  });
};

const formatAuditLog = (entry) => ({
  id: toId(entry._id),
  action: entry.action,
  entityType: entry.entityType,
  entityId: toId(entry.entityId),
  actor: entry.actorId && entry.actorId._id
    ? {
        id: toId(entry.actorId._id),
        name: entry.actorId.name,
        email: entry.actorId.email,
        role: entry.actorId.role,
      }
    : { id: toId(entry.actorId) },
  changes: entry.changes ?? null,
  metadata: {
    ipAddress: entry.metadata?.ipAddress ?? null,
    userAgent: entry.metadata?.userAgent ?? null,
  },
  createdAt: entry.createdAt,
});

export const listAuditLogs = async (query) => {
  const {
    actorId,
    action,
    entityType,
    entityId,
    from,
    to,
    page = 1,
    limit = 20,
  } = query;

  const filter = {};
  if (actorId) filter.actorId = actorId;
  if (action) filter.action = action.toUpperCase();
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) filter.createdAt.$lte = new Date(to);
  }

  const [entries, total] = await Promise.all([
    AuditLog.find(filter)
      .populate({ path: 'actorId', select: 'name email role' })
      .sort({ createdAt: -1 })
      .skip(getPaginationSkip(page, limit))
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items: entries.map(formatAuditLog),
    meta: buildPaginationMeta({ page, limit, total }),
  };
};

export const getAuditLogById = async (id) => {
  assertValidObjectId(id, 'audit log ID');

  const entry = await AuditLog.findById(id)
    .populate({ path: 'actorId', select: 'name email role' })
    .lean();

  if (!entry) {
    throw new AppError('Audit log entry not found.', 404, 'NOT_FOUND');
  }

  return formatAuditLog(entry);
};
