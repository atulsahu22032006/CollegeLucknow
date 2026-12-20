import { z } from 'zod';
import {
  ACADEMIC_YEAR_REGEX,
  ADMISSION_STATUSES,
  AUDIT_ENTITY_TYPES,
  COURSE_LEVELS,
  EMAIL_REGEX,
  ENQUIRY_STATUSES,
  FEE_PERIODS,
  HTTP_URL_REGEX,
  IMAGE_CATEGORIES,
  INSTITUTION_STATUSES,
  INSTITUTION_TYPES,
  MAX_ESTABLISHED_YEAR,
  OWNERSHIP_TYPES,
  PINCODE_REGEX,
  REVIEW_STATUSES,
  SLUG_REGEX,
  SOURCE_TYPES,
  STUDY_MODES,
  UNIVERSITY_TYPES,
  VERIFICATION_STATUSES,
} from '../models/constants.js';
import { objectIdSchema } from '../utils/queryHelpers.js';

const nullableString = (max = 500) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((value) => (value === '' ? null : value));

const nullableUrl = z
  .union([
    z.string().trim().regex(HTTP_URL_REGEX, 'URL must start with http:// or https://.'),
    z.null(),
  ])
  .optional()
  .transform((value) => (value === '' ? null : value));

const nullableEmail = z
  .union([
    z.string().trim().toLowerCase().regex(EMAIL_REGEX, 'Must be a valid email address.'),
    z.null(),
  ])
  .optional()
  .transform((value) => (value === '' ? null : value));

const nullablePincode = z
  .union([z.string().trim().regex(PINCODE_REGEX, 'Pincode must be 6 digits.'), z.null()])
  .optional()
  .transform((value) => (value === '' ? null : value));

const nullableObjectId = z
  .union([objectIdSchema, z.null()])
  .optional()
  .transform((value) => (value === '' ? null : value));

const nullableDate = z
  .union([z.coerce.date(), z.null()])
  .optional();

const nullableAcademicYear = z
  .union([
    z.string().trim().regex(ACADEMIC_YEAR_REGEX, 'Academic year must be YYYY-YY format.'),
    z.null(),
  ])
  .optional()
  .transform((value) => (value === '' ? null : value));

const nullableYear = z
  .union([
    z.number().int().min(1800).max(MAX_ESTABLISHED_YEAR),
    z.null(),
  ])
  .optional();

const nullableNonNegativeNumber = z
  .union([z.number().min(0, 'Value cannot be negative.'), z.null()])
  .optional();

const nullableNonNegativeInt = z
  .union([z.number().int('Must be a whole number.').min(0, 'Value cannot be negative.'), z.null()])
  .optional();

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens.');

const adminPagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortOrder: z.enum(['asc', 'desc']).optional(),
};

const booleanQueryParam = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true')
  .optional();

const ensureNonEmptyPatch = (obj) => Object.keys(obj).length > 0;

// --- Shared sub-schemas ---
const recognitionItemSchema = z.object({
  body: z.string().trim().min(1).max(100),
  status: nullableString(100),
  grade: nullableString(50),
  validUntil: nullableDate,
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

const contactSchema = z.object({
  email: nullableEmail,
  phone: z.array(z.string().trim().min(1).max(30)).optional(),
  admissionEmail: nullableEmail,
  admissionPhone: nullableString(30),
});

const imageItemSchema = z.object({
  url: z.string().trim().regex(HTTP_URL_REGEX, 'Image URL must start with http:// or https://.'),
  caption: nullableString(200),
  category: z.enum(IMAGE_CATEGORIES).optional(),
  isPrimary: z.boolean().optional(),
});

// --- 1. Colleges ---
export const adminListCollegesQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(INSTITUTION_STATUSES).optional(),
  institutionType: z.enum(INSTITUTION_TYPES).optional(),
  ownership: z.enum(OWNERSHIP_TYPES).optional(),
  universityId: objectIdSchema.optional(),
  locality: z.string().trim().max(120).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  sortBy: z.enum(['name', 'establishedYear', 'createdAt', 'updatedAt']).default('updatedAt'),
  ...adminPagination,
});

export const adminCreateCollegeSchema = z.object({
  name: z.string().trim().min(2).max(200),
  shortName: nullableString(40),
  slug: slugSchema.optional(),
  universityId: nullableObjectId,
  description: nullableString(5000),
  institutionType: z.enum(INSTITUTION_TYPES).default('college'),
  ownership: z.enum(OWNERSHIP_TYPES),
  address: nullableString(500),
  locality: nullableString(120),
  district: z.string().trim().min(2).max(100).default('Lucknow'),
  state: z.string().trim().min(2).max(100).default('Uttar Pradesh'),
  pincode: nullablePincode,
  establishedYear: nullableYear,
  officialWebsite: nullableUrl,
  contact: contactSchema.optional(),
  facilities: z.array(z.string().trim().min(1).max(100)).optional(),
  images: z.array(imageItemSchema).optional(),
  status: z.enum(INSTITUTION_STATUSES).default('draft'),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

export const adminUpdateCollegeSchema = adminCreateCollegeSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

export const adminStatusSchema = z.object({
  status: z.enum(INSTITUTION_STATUSES),
});

// --- 2. Universities ---
export const adminListUniversitiesQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(INSTITUTION_STATUSES).optional(),
  type: z.enum(UNIVERSITY_TYPES).optional(),
  district: z.string().trim().max(100).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  sortBy: z.enum(['name', 'establishedYear', 'createdAt', 'updatedAt']).default('updatedAt'),
  ...adminPagination,
});

export const adminCreateUniversitySchema = z.object({
  name: z.string().trim().min(2).max(200),
  shortName: nullableString(40),
  slug: slugSchema.optional(),
  type: z.enum(UNIVERSITY_TYPES),
  description: nullableString(5000),
  officialWebsite: nullableUrl,
  recognition: z.array(recognitionItemSchema).optional(),
  establishedYear: nullableYear,
  address: nullableString(500),
  district: z.string().trim().min(2).max(100).default('Lucknow'),
  state: z.string().trim().min(2).max(100).default('Uttar Pradesh'),
  pincode: nullablePincode,
  status: z.enum(INSTITUTION_STATUSES).default('draft'),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

export const adminUpdateUniversitySchema = adminCreateUniversitySchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 3. Courses ---
export const adminListCoursesQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  level: z.enum(COURSE_LEVELS).optional(),
  isActive: booleanQueryParam,
  sortBy: z.enum(['name', 'level', 'createdAt', 'updatedAt']).default('name'),
  ...adminPagination,
});

export const adminCreateCourseSchema = z.object({
  name: z.string().trim().min(2).max(150),
  shortName: nullableString(30),
  slug: slugSchema.optional(),
  category: z.string().trim().min(2).max(80),
  level: z.enum(COURSE_LEVELS),
  description: nullableString(3000),
  typicalDuration: nullableString(60),
  isActive: z.boolean().default(true),
});

export const adminUpdateCourseSchema = adminCreateCourseSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

export const adminActiveStatusSchema = z.object({
  isActive: z.boolean(),
});

// --- 4. Programs ---
export const adminListProgramsQuery = z.object({
  search: z.string().trim().max(100).optional(),
  collegeId: objectIdSchema.optional(),
  courseId: objectIdSchema.optional(),
  status: z.enum(INSTITUTION_STATUSES).optional(),
  studyMode: z.enum(STUDY_MODES).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  ...adminPagination,
});

export const adminCreateProgramSchema = z.object({
  collegeId: objectIdSchema,
  courseId: objectIdSchema,
  degree: z.string().trim().min(1).max(120),
  specialization: nullableString(150),
  duration: nullableString(60),
  studyMode: z.enum(STUDY_MODES).default('full_time'),
  seats: nullableNonNegativeInt,
  eligibility: nullableString(2000),
  entranceExams: z.array(z.string().trim().min(1).max(80)).optional(),
  status: z.enum(INSTITUTION_STATUSES).default('draft'),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

export const adminUpdateProgramSchema = adminCreateProgramSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 5. Fees ---
export const adminListFeesQuery = z.object({
  programId: objectIdSchema.optional(),
  collegeId: objectIdSchema.optional(),
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX).optional(),
  feePeriod: z.enum(FEE_PERIODS).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  ...adminPagination,
});

export const adminCreateFeeSchema = z.object({
  programId: objectIdSchema,
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX, 'Academic year must be YYYY-YY format.'),
  feePeriod: z.enum(FEE_PERIODS).default('annual'),
  currency: z.string().trim().toUpperCase().min(1).max(10).default('INR'),
  tuitionFee: nullableNonNegativeNumber,
  hostelFee: nullableNonNegativeNumber,
  otherCharges: nullableNonNegativeNumber,
  totalFee: nullableNonNegativeNumber,
  notes: nullableString(2000),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

export const adminUpdateFeeSchema = adminCreateFeeSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 6. Admissions ---
export const adminListAdmissionsQuery = z.object({
  collegeId: objectIdSchema.optional(),
  programId: objectIdSchema.optional(),
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX).optional(),
  status: z.enum(ADMISSION_STATUSES).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  ...adminPagination,
});

export const adminCreateAdmissionSchema = z
  .object({
    collegeId: objectIdSchema,
    programId: nullableObjectId,
    academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX, 'Academic year must be YYYY-YY format.'),
    eligibilitySummary: nullableString(3000),
    entranceExams: z.array(z.string().trim().min(1).max(80)).optional(),
    selectionProcess: nullableString(3000),
    applicationStartDate: nullableDate,
    applicationEndDate: nullableDate,
    officialPortalUrl: nullableUrl,
    status: z.enum(ADMISSION_STATUSES).default('unavailable'),
    notes: nullableString(2000),
    verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
    sourceId: nullableObjectId,
    verifiedAt: nullableDate,
  })
  .refine(
    (data) =>
      !data.applicationStartDate ||
      !data.applicationEndDate ||
      data.applicationEndDate >= data.applicationStartDate,
    {
      message: 'Application end date cannot be earlier than start date.',
      path: ['applicationEndDate'],
    }
  );

export const adminUpdateAdmissionSchema = z
  .object({
    collegeId: objectIdSchema.optional(),
    programId: nullableObjectId,
    academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX).optional(),
    eligibilitySummary: nullableString(3000),
    entranceExams: z.array(z.string().trim().min(1).max(80)).optional(),
    selectionProcess: nullableString(3000),
    applicationStartDate: nullableDate,
    applicationEndDate: nullableDate,
    officialPortalUrl: nullableUrl,
    status: z.enum(ADMISSION_STATUSES).optional(),
    notes: nullableString(2000),
    verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
    sourceId: nullableObjectId,
    verifiedAt: nullableDate,
  })
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 7. Placements ---
export const adminListPlacementsQuery = z.object({
  programId: objectIdSchema.optional(),
  collegeId: objectIdSchema.optional(),
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  ...adminPagination,
});

export const adminCreatePlacementSchema = z.object({
  programId: objectIdSchema,
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX, 'Academic year must be YYYY-YY format.'),
  currency: z.string().trim().toUpperCase().min(1).max(10).default('INR'),
  averagePackage: nullableNonNegativeNumber,
  medianPackage: nullableNonNegativeNumber,
  highestPackage: nullableNonNegativeNumber,
  placementPercentage: z
    .union([z.number().min(0).max(100), z.null()])
    .optional(),
  studentsPlaced: nullableNonNegativeInt,
  topRecruiters: z.array(z.string().trim().min(1).max(120)).optional(),
  notes: nullableString(2000),
  verificationStatus: z.enum(VERIFICATION_STATUSES).default('unverified'),
  sourceId: nullableObjectId,
  verifiedAt: nullableDate,
});

export const adminUpdatePlacementSchema = adminCreatePlacementSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 8. Reviews ---
export const adminListReviewsQuery = z.object({
  status: z.enum(REVIEW_STATUSES).optional(),
  collegeId: objectIdSchema.optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  ...adminPagination,
});

export const adminModerateReviewSchema = z.object({
  status: z.enum(REVIEW_STATUSES),
  moderationNote: nullableString(500),
});

// --- 9. Enquiries ---
export const adminListEnquiriesQuery = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  collegeId: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  ...adminPagination,
});

export const adminUpdateEnquirySchema = z
  .object({
    status: z.enum(ENQUIRY_STATUSES).optional(),
    adminNote: nullableString(1000),
    assignedTo: nullableObjectId,
  })
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 10. Sources ---
export const adminListSourcesQuery = z.object({
  search: z.string().trim().max(100).optional(),
  sourceType: z.enum(SOURCE_TYPES).optional(),
  academicYear: z.string().trim().regex(ACADEMIC_YEAR_REGEX).optional(),
  ...adminPagination,
});

export const adminCreateSourceSchema = z.object({
  title: z.string().trim().min(2).max(250),
  url: nullableUrl,
  sourceType: z.enum(SOURCE_TYPES),
  publisher: nullableString(150),
  academicYear: nullableAcademicYear,
  publishedDate: nullableDate,
  checkedAt: nullableDate,
  notes: nullableString(1000),
});

export const adminUpdateSourceSchema = adminCreateSourceSchema
  .partial()
  .refine(ensureNonEmptyPatch, { message: 'At least one field must be provided for update.' });

// --- 11. Audit Logs ---
export const adminListAuditLogsQuery = z.object({
  actorId: objectIdSchema.optional(),
  action: z.string().trim().max(100).optional(),
  entityType: z.enum(AUDIT_ENTITY_TYPES).optional(),
  entityId: objectIdSchema.optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
  ...adminPagination,
});
