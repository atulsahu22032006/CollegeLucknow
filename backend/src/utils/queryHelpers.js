import mongoose from 'mongoose';
import { z } from 'zod';
import { SLUG_REGEX } from '../models/constants.js';
import { AppError } from './appError.js';

export const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const toCaseInsensitiveRegex = (value) =>
  new RegExp(escapeRegex(value.trim()), 'i');

export const toExactCaseInsensitiveRegex = (value) =>
  new RegExp(`^${escapeRegex(value.trim())}$`, 'i');

export const toId = (value) => (value ? value.toString() : null);

export const assertValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} format.`, 400, 'INVALID_ID');
  }
};

export const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), {
    message: 'Must be a valid ObjectId.',
  });

export const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Slug is required.')
    .max(200, 'Slug is too long.')
    .regex(SLUG_REGEX, 'Invalid slug format.'),
});

export const paginationQueryShape = {
  page: z.coerce
    .number()
    .int('Page must be an integer.')
    .min(1, 'Page must be at least 1.')
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be an integer.')
    .min(1, 'Limit must be at least 1.')
    .max(50, 'Limit cannot exceed 50.')
    .default(12),
  sortOrder: z.enum(['asc', 'desc']).optional(),
};

export const formatSourceSummary = (source) => {
  if (!source || !source._id) {
    return null;
  }

  return {
    id: source._id.toString(),
    title: source.title,
    url: source.url ?? null,
    sourceType: source.sourceType,
    publisher: source.publisher ?? null,
    academicYear: source.academicYear ?? null,
    checkedAt: source.checkedAt ?? null,
  };
};
