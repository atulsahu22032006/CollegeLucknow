import mongoose from 'mongoose';
import {
  ACADEMIC_YEAR_REGEX,
  FEE_PERIODS,
  VERIFICATION_STATUSES,
} from './constants.js';

const feeSchema = new mongoose.Schema(
  {
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      required: [true, 'Program reference is required.'],
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required.'],
      trim: true,
      match: [ACADEMIC_YEAR_REGEX, 'Academic year must follow YYYY-YY format (e.g. 2025-26).'],
    },
    feePeriod: {
      type: String,
      enum: {
        values: FEE_PERIODS,
        message: 'Fee period must be annual, semester, or total_program.',
      },
      default: 'annual',
    },
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
      maxlength: [10, 'Currency code cannot exceed 10 characters.'],
    },
    tuitionFee: {
      type: Number,
      min: [0, 'Tuition fee cannot be negative.'],
      default: null,
    },
    hostelFee: {
      type: Number,
      min: [0, 'Hostel fee cannot be negative.'],
      default: null,
    },
    otherCharges: {
      type: Number,
      min: [0, 'Other charges cannot be negative.'],
      default: null,
    },
    // Stored explicitly as nullable so partial/unverified figures are never auto-fabricated.
    totalFee: {
      type: Number,
      min: [0, 'Total fee cannot be negative.'],
      default: null,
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
    collection: 'fees',
    timestamps: true,
    versionKey: false,
  }
);

feeSchema.index({ programId: 1, academicYear: 1, feePeriod: 1 }, { unique: true });
feeSchema.index({ academicYear: 1, totalFee: 1 });
feeSchema.index({ sourceId: 1 });

export const Fee = mongoose.model('Fee', feeSchema);
