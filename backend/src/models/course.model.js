import mongoose from 'mongoose';
import { COURSE_LEVELS, SLUG_REGEX } from './constants.js';

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Course name is required.'],
      trim: true,
      maxlength: [150, 'Course name cannot exceed 150 characters.'],
    },
    shortName: {
      type: String,
      trim: true,
      maxlength: [30, 'Short name cannot exceed 30 characters.'],
      default: null,
    },
    slug: {
      type: String,
      required: [true, 'Course slug is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens.'],
    },
    category: {
      type: String,
      required: [true, 'Course category is required.'],
      trim: true,
      maxlength: [80, 'Course category cannot exceed 80 characters.'],
    },
    level: {
      type: String,
      required: [true, 'Course level is required.'],
      enum: {
        values: COURSE_LEVELS,
        message: 'Invalid course level.',
      },
    },
    description: {
      type: String,
      trim: true,
      default: null,
    },
    typicalDuration: {
      type: String,
      trim: true,
      maxlength: [60, 'Typical duration cannot exceed 60 characters.'],
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: 'courses',
    timestamps: true,
    versionKey: false,
  }
);

courseSchema.index({ category: 1, level: 1, isActive: 1 });
courseSchema.index({ name: 'text', shortName: 'text', category: 'text' });

export const Course = mongoose.model('Course', courseSchema);
