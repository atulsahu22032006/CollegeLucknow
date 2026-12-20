import mongoose from 'mongoose';
import {
  INSTITUTION_STATUSES,
  STUDY_MODES,
  VERIFICATION_STATUSES,
} from './constants.js';

const programSchema = new mongoose.Schema(
  {
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: [true, 'College reference is required.'],
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required.'],
    },
    degree: {
      type: String,
      required: [true, 'Degree name is required.'],
      trim: true,
      maxlength: [120, 'Degree cannot exceed 120 characters.'],
    },
    specialization: {
      type: String,
      trim: true,
      maxlength: [150, 'Specialization cannot exceed 150 characters.'],
      default: null,
    },
    duration: {
      type: String,
      trim: true,
      maxlength: [60, 'Duration cannot exceed 60 characters.'],
      default: null,
    },
    studyMode: {
      type: String,
      enum: {
        values: STUDY_MODES,
        message: 'Invalid study mode.',
      },
      default: 'full_time',
    },
    seats: {
      type: Number,
      min: [0, 'Seats cannot be negative.'],
      validate: {
        validator: (value) => value === null || Number.isInteger(value),
        message: 'Seats must be a whole number.',
      },
      default: null,
    },
    eligibility: {
      type: String,
      trim: true,
      default: null,
    },
    entranceExams: {
      type: [String],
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
    collection: 'programs',
    timestamps: true,
    versionKey: false,
  }
);

programSchema.index(
  { collegeId: 1, courseId: 1, degree: 1, specialization: 1, studyMode: 1 },
  { unique: true }
);
programSchema.index({ collegeId: 1, status: 1 });
programSchema.index({ courseId: 1, status: 1 });

export const Program = mongoose.model('Program', programSchema);
