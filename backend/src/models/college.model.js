import mongoose from 'mongoose';
import {
  EMAIL_REGEX,
  HTTP_URL_REGEX,
  IMAGE_CATEGORIES,
  INSTITUTION_STATUSES,
  INSTITUTION_TYPES,
  MAX_ESTABLISHED_YEAR,
  OWNERSHIP_TYPES,
  PINCODE_REGEX,
  SLUG_REGEX,
  VERIFICATION_STATUSES,
  isEmptyOrMatches,
} from './constants.js';

const contactSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(EMAIL_REGEX),
        message: 'Contact email must be a valid email address.',
      },
    },
    phone: {
      type: [String],
      default: [],
    },
    admissionEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(EMAIL_REGEX),
        message: 'Admission email must be a valid email address.',
      },
    },
    admissionPhone: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false }
);

const imageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: [true, 'Image URL is required.'],
      trim: true,
      match: [HTTP_URL_REGEX, 'Image URL must start with http:// or https://.'],
    },
    caption: {
      type: String,
      trim: true,
      maxlength: [200, 'Image caption cannot exceed 200 characters.'],
      default: null,
    },
    category: {
      type: String,
      enum: {
        values: IMAGE_CATEGORIES,
        message: 'Invalid image category.',
      },
      default: 'campus',
    },
    isPrimary: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const collegeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'College name is required.'],
      trim: true,
      maxlength: [200, 'College name cannot exceed 200 characters.'],
    },
    shortName: {
      type: String,
      trim: true,
      maxlength: [40, 'Short name cannot exceed 40 characters.'],
      default: null,
    },
    slug: {
      type: String,
      required: [true, 'College slug is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens.'],
    },
    // Optional: standalone/independent institutions are not required to belong to a university.
    universityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'University',
      default: null,
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    institutionType: {
      type: String,
      required: [true, 'Institution type is required.'],
      enum: {
        values: INSTITUTION_TYPES,
        message: 'Invalid institution type.',
      },
      default: 'college',
    },
    ownership: {
      type: String,
      required: [true, 'Ownership type is required.'],
      enum: {
        values: OWNERSHIP_TYPES,
        message: 'Invalid ownership type.',
      },
    },
    address: {
      type: String,
      trim: true,
      default: null,
    },
    locality: {
      type: String,
      trim: true,
      maxlength: [120, 'Locality cannot exceed 120 characters.'],
      default: null,
    },
    district: {
      type: String,
      required: [true, 'District is required.'],
      trim: true,
      default: 'Lucknow',
    },
    state: {
      type: String,
      required: [true, 'State is required.'],
      trim: true,
      default: 'Uttar Pradesh',
    },
    pincode: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(PINCODE_REGEX),
        message: 'Pincode must be a 6-digit number.',
      },
    },
    establishedYear: {
      type: Number,
      min: [1800, 'Established year must be 1800 or later.'],
      max: [MAX_ESTABLISHED_YEAR, `Established year cannot exceed ${MAX_ESTABLISHED_YEAR}.`],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'Established year must be a whole number.',
      },
      default: null,
    },
    officialWebsite: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(HTTP_URL_REGEX),
        message: 'Official website must be a valid http:// or https:// URL.',
      },
    },
    contact: {
      type: contactSchema,
      default: () => ({}),
    },
    facilities: {
      type: [String],
      default: [],
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    status: {
      type: String,
      enum: {
        values: INSTITUTION_STATUSES,
        message: 'Status must be draft, published, or inactive.',
      },
      default: 'draft',
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: {
        values: VERIFICATION_STATUSES,
        message: 'Verification status must be verified, unverified, or unavailable.',
      },
      default: 'unverified',
    },
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Source',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'colleges',
    timestamps: true,
    versionKey: false,
  }
);

collegeSchema.index({ status: 1, locality: 1, ownership: 1 });
collegeSchema.index({ universityId: 1, status: 1 });
collegeSchema.index({ status: 1, district: 1, institutionType: 1 });
collegeSchema.index({ name: 'text', shortName: 'text', locality: 'text' });

export const College = mongoose.model('College', collegeSchema);
