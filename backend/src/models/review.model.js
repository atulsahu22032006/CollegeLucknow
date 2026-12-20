import mongoose from 'mongoose';
import {
  ACADEMIC_YEAR_REGEX,
  REVIEW_STATUSES,
  isEmptyOrMatches,
} from './constants.js';

const reviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      required: [true, 'College reference is required.'],
    },
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },
    rating: {
      type: Number,
      required: [true, 'Rating is required.'],
      min: [1, 'Rating must be between 1 and 5.'],
      max: [5, 'Rating must be between 1 and 5.'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number between 1 and 5.',
      },
    },
    title: {
      type: String,
      trim: true,
      maxlength: [120, 'Review title cannot exceed 120 characters.'],
      default: null,
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required.'],
      trim: true,
      minlength: [10, 'Review comment must be at least 10 characters.'],
      maxlength: [2000, 'Review comment cannot exceed 2000 characters.'],
    },
    academicYear: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(ACADEMIC_YEAR_REGEX),
        message: 'Academic year must follow YYYY-YY format (e.g. 2025-26).',
      },
    },
    status: {
      type: String,
      enum: {
        values: REVIEW_STATUSES,
        message: 'Review status must be pending, approved, or rejected.',
      },
      default: 'pending',
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    moderatedAt: {
      type: Date,
      default: null,
    },
    moderationNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Moderation note cannot exceed 500 characters.'],
      default: null,
    },
  },
  {
    collection: 'reviews',
    timestamps: true,
    versionKey: false,
  }
);

reviewSchema.index({ userId: 1, collegeId: 1 }, { unique: true });
reviewSchema.index({ collegeId: 1, status: 1, createdAt: -1 });
reviewSchema.index({ status: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
