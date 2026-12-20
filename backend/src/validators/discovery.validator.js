import { z } from 'zod';
import {
  ACADEMIC_YEAR_REGEX,
  ADMISSION_STATUSES,
  COURSE_LEVELS,
  INSTITUTION_TYPES,
  OWNERSHIP_TYPES,
  STUDY_MODES,
  UNIVERSITY_TYPES,
} from '../models/constants.js';
import {
  objectIdSchema,
  paginationQueryShape,
  slugParamSchema,
} from '../utils/queryHelpers.js';

export { slugParamSchema };

export const listCollegesQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query cannot exceed 100 characters.').optional(),
  institutionType: z.enum(INSTITUTION_TYPES).optional(),
  ownership: z.enum(OWNERSHIP_TYPES).optional(),
  locality: z.string().trim().max(120, 'Locality filter cannot exceed 120 characters.').optional(),
  universityId: objectIdSchema.optional(),
  courseId: objectIdSchema.optional(),
  category: z.string().trim().max(80, 'Category filter cannot exceed 80 characters.').optional(),
  sortBy: z.enum(['name', 'establishedYear']).default('name'),
  ...paginationQueryShape,
});

export const listUniversitiesQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query cannot exceed 100 characters.').optional(),
  type: z.enum(UNIVERSITY_TYPES).optional(),
  district: z.string().trim().max(100, 'District filter cannot exceed 100 characters.').optional(),
  sortBy: z.enum(['name', 'establishedYear']).default('name'),
  ...paginationQueryShape,
});

export const listCoursesQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query cannot exceed 100 characters.').optional(),
  category: z.string().trim().max(80, 'Category filter cannot exceed 80 characters.').optional(),
  level: z.enum(COURSE_LEVELS).optional(),
  sortBy: z.enum(['name', 'level']).default('name'),
  ...paginationQueryShape,
  limit: z.coerce
    .number()
    .int('Limit must be an integer.')
    .min(1, 'Limit must be at least 1.')
    .max(50, 'Limit cannot exceed 50.')
    .default(20),
});

export const listProgramsQuerySchema = z.object({
  search: z.string().trim().max(100, 'Search query cannot exceed 100 characters.').optional(),
  collegeId: objectIdSchema.optional(),
  courseId: objectIdSchema.optional(),
  universityId: objectIdSchema.optional(),
  category: z.string().trim().max(80, 'Category filter cannot exceed 80 characters.').optional(),
  level: z.enum(COURSE_LEVELS).optional(),
  studyMode: z.enum(STUDY_MODES).optional(),
  sortBy: z.enum(['degree', 'createdAt']).default('degree'),
  ...paginationQueryShape,
});

export const listAdmissionsQuerySchema = z.object({
  collegeId: objectIdSchema.optional(),
  universityId: objectIdSchema.optional(),
  programId: objectIdSchema.optional(),
  academicYear: z
    .string()
    .trim()
    .regex(ACADEMIC_YEAR_REGEX, 'Academic year must follow YYYY-YY format (e.g. 2026-27).')
    .optional(),
  entranceExam: z.string().trim().max(80, 'Entrance exam filter cannot exceed 80 characters.').optional(),
  status: z.enum(ADMISSION_STATUSES).optional(),
  sortBy: z.enum(['academicYear', 'applicationEndDate', 'createdAt']).default('academicYear'),
  ...paginationQueryShape,
});
