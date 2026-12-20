export const USER_ROLES = Object.freeze(['student', 'admin']);

export const INSTITUTION_STATUSES = Object.freeze(['draft', 'published', 'inactive']);

export const VERIFICATION_STATUSES = Object.freeze(['verified', 'unverified', 'unavailable']);

export const UNIVERSITY_TYPES = Object.freeze([
  'central',
  'state',
  'private',
  'deemed',
  'autonomous',
  'other',
]);

export const INSTITUTION_TYPES = Object.freeze([
  'college',
  'institute',
  'university_college',
  'autonomous_college',
  'polytechnic',
  'other',
]);

export const OWNERSHIP_TYPES = Object.freeze([
  'government',
  'private',
  'government_aided',
  'public_private_partnership',
  'other',
]);

export const COURSE_LEVELS = Object.freeze([
  'certificate',
  'diploma',
  'undergraduate',
  'postgraduate',
  'doctorate',
  'integrated',
]);

export const STUDY_MODES = Object.freeze(['full_time', 'part_time', 'distance', 'online']);

export const FEE_PERIODS = Object.freeze(['annual', 'semester', 'total_program']);

export const ADMISSION_STATUSES = Object.freeze(['upcoming', 'open', 'closed', 'unavailable']);

export const REVIEW_STATUSES = Object.freeze(['pending', 'approved', 'rejected']);

export const ENQUIRY_STATUSES = Object.freeze(['new', 'in_review', 'resolved', 'closed']);

export const IMAGE_CATEGORIES = Object.freeze([
  'campus',
  'library',
  'hostel',
  'lab',
  'logo',
  'banner',
  'other',
]);

export const SOURCE_TYPES = Object.freeze([
  'official_website',
  'official_brochure',
  'government_portal',
  'nirf_report',
  'regulatory_body',
  'press_release',
  'other',
]);

export const AUDIT_ENTITY_TYPES = Object.freeze([
  'user',
  'university',
  'college',
  'course',
  'program',
  'fee',
  'admission',
  'placement',
  'review',
  'shortlist',
  'comparison',
  'enquiry',
  'source',
]);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{2}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const HTTP_URL_REGEX = /^https?:\/\/.+/i;
export const PINCODE_REGEX = /^\d{6}$/;

export const MAX_COMPARISON_COLLEGES = 4;

export const isEmptyOrMatches = (regex) => (value) => {
  if (value === null || value === undefined || value === '') {
    return true;
  }
  return regex.test(value);
};

export const MAX_ESTABLISHED_YEAR = new Date().getFullYear() + 1;
