import mongoose from 'mongoose';
import {
  HTTP_URL_REGEX,
  INSTITUTION_STATUSES,
  MAX_ESTABLISHED_YEAR,
  PINCODE_REGEX,
  SLUG_REGEX,
  UNIVERSITY_TYPES,
  VERIFICATION_STATUSES,
  isEmptyOrMatches,
} from './constants.js';

const recognitionItemSchema = new mongoose.Schema(
  {
    body: {
      type: String,
      required: [true, 'Recognition body is required.'],
      trim: true,
      maxlength: [100, 'Recognition body cannot exceed 100 characters.'],
    },
    status: {
      type: String,
      trim: true,
      default: null,
    },
    grade: {
      type: String,
      trim: true,
      default: null,
    },
    validUntil: {
      type: Date,
      default: null,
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
  { _id: false }
);

const universitySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'University name is required.'],
      trim: true,
      maxlength: [200, 'University name cannot exceed 200 characters.'],
    },
    shortName: {
      type: String,
      trim: true,
      maxlength: [40, 'Short name cannot exceed 40 characters.'],
      default: null,
    },
    slug: {
      type: String,
      required: [true, 'University slug is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens.'],
    },
    type: {
      type: String,
      required: [true, 'University type is required.'],
      enum: {
        values: UNIVERSITY_TYPES,
        message: 'Invalid university type.',
      },
    },
    description: {
      type: String,
      trim: true,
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
    recognition: {
      type: [recognitionItemSchema],
      default: [],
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
    address: {
      type: String,
      trim: true,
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
    collection: 'universities',
    timestamps: true,
    versionKey: false,
  }
);

universitySchema.index({ status: 1, district: 1, type: 1 });
universitySchema.index({ name: 'text', shortName: 'text' });

export const University = mongoose.model('University', universitySchema);
