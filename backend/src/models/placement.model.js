import mongoose from 'mongoose';
import { ACADEMIC_YEAR_REGEX, VERIFICATION_STATUSES } from './constants.js';

const placementSchema = new mongoose.Schema(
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
    // Monetary packages are stored in INR per annum by default to avoid mixing units.
    currency: {
      type: String,
      default: 'INR',
      uppercase: true,
      trim: true,
      maxlength: [10, 'Currency code cannot exceed 10 characters.'],
    },
    averagePackage: {
      type: Number,
      min: [0, 'Average package cannot be negative.'],
      default: null,
    },
    medianPackage: {
      type: Number,
      min: [0, 'Median package cannot be negative.'],
      default: null,
    },
    highestPackage: {
      type: Number,
      min: [0, 'Highest package cannot be negative.'],
      default: null,
    },
    placementPercentage: {
      type: Number,
      min: [0, 'Placement percentage cannot be negative.'],
      max: [100, 'Placement percentage cannot exceed 100.'],
      default: null,
    },
    studentsPlaced: {
      type: Number,
      min: [0, 'Students placed cannot be negative.'],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'Students placed must be a whole number.',
      },
      default: null,
    },
    topRecruiters: {
      type: [String],
      default: [],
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
    collection: 'placements',
    timestamps: true,
    versionKey: false,
  }
);

placementSchema.index({ programId: 1, academicYear: 1 }, { unique: true });
placementSchema.index({ academicYear: 1, verificationStatus: 1 });
placementSchema.index({ sourceId: 1 });

export const Placement = mongoose.model('Placement', placementSchema);
