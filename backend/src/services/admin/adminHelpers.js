import { AppError } from '../../utils/appError.js';
import { toId } from '../../utils/queryHelpers.js';

export const slugify = (text) => {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

export const ensureRefExists = async (Model, id, label) => {
  if (!id) return;
  const exists = await Model.exists({ _id: id });
  if (!exists) {
    throw new AppError(`Referenced ${label} does not exist.`, 404, 'NOT_FOUND');
  }
};

export const blockIfReferenced = async (entityLabel, checks) => {
  const results = await Promise.all(
    checks.map(async ({ label, Model, filter }) => ({
      label,
      count: await Model.countDocuments(filter),
    }))
  );

  const blockers = results.filter((item) => item.count > 0);
  if (blockers.length > 0) {
    throw new AppError(
      `Cannot delete ${entityLabel} because it is still referenced by other records. Deactivate it instead.`,
      409,
      'CONFLICT',
      blockers.map((b) => ({
        field: b.label,
        message: `${b.count} ${b.label} record(s) reference this ${entityLabel}.`,
      }))
    );
  }
};

export const serializeDoc = (doc) => {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return {
    id: toId(_id),
    ...rest,
  };
};
