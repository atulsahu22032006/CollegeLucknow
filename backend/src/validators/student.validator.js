import { z } from 'zod';
import { MAX_COMPARISON_COLLEGES } from '../models/constants.js';
import { objectIdSchema, paginationQueryShape } from '../utils/queryHelpers.js';

export const addShortlistSchema = z.object({
  collegeId: objectIdSchema,
  note: z
    .union([z.string().trim().max(300, 'Note cannot exceed 300 characters.'), z.null()])
    .optional()
    .transform((value) => (value === '' ? null : value)),
});

export const listShortlistQuerySchema = z.object({
  ...paginationQueryShape,
  limit: z.coerce
    .number()
    .int('Limit must be an integer.')
    .min(1, 'Limit must be at least 1.')
    .max(50, 'Limit cannot exceed 50.')
    .default(20),
});

export const createComparisonSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title cannot be empty.')
    .max(100, 'Title cannot exceed 100 characters.')
    .optional(),
  collegeIds: z
    .array(objectIdSchema, { error: 'collegeIds must be an array of valid ObjectIds.' })
    .min(1, 'At least 1 college is required for a comparison.')
    .max(
      MAX_COMPARISON_COLLEGES,
      `You can compare a maximum of ${MAX_COMPARISON_COLLEGES} colleges at a time.`
    )
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'Comparison cannot contain duplicate colleges.',
    }),
});

export const listComparisonsQuerySchema = z.object({
  ...paginationQueryShape,
});
