import mongoose from 'mongoose';
import {
  ACADEMIC_YEAR_REGEX,
  ADMISSION_STATUSES,
  HTTP_URL_REGEX,
  VERIFICATION_STATUSES,
  isEmptyOrMatches,
} from './constants.js';

const admissionSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: [true, 'College reference is required.'],
    },
    // Optional: null means college-wide admission information.
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required.'],
      trim: true,
      match: [ACADEMIC_YEAR_REGEX, 'Academic year must follow YYYY-YY format (e.g. 2026-27).'],
    },
    eligibilitySummary: {
      type: String,
      trim: true,
      default: null,
    },
    entranceExams: {
      type: [String],
      default: [],
    },
    selectionProcess: {
      type: String,
      trim: true,
      default: null,
    },
    applicationStartDate: {
      type: Date,
      default: null,
    },
    applicationEndDate: {
      type: Date,
      default: null,
      validate: {
        validator(value) {
          if (!value || !this.applicationStartDate) {
            return true;
          }
          return value >= this.applicationStartDate;
        },
        message: 'Application end date cannot be earlier than start date.',
      },
    },
    officialPortalUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(HTTP_URL_REGEX),
        message: 'Official portal URL must be a valid http:// or https:// URL.',
      },
    },
    status: {
      type: String,
      enum: {
        values: ADMISSION_STATUSES,
        message: 'Invalid admission status.',
      },
      default: 'unavailable',
    },
    notes: {
      type: String,
      trim: true,
      default: null,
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
    collection: 'admissions',
    timestamps: true,
    versionKey: false,
  }
);

admissionSchema.index({ collegeId: 1, programId: 1, academicYear: 1 }, { unique: true });
admissionSchema.index({ academicYear: 1, status: 1 });
admissionSchema.index({ entranceExams: 1 });
admissionSchema.index({ sourceId: 1 });

export const Admission = mongoose.model('Admission', admissionSchema);
