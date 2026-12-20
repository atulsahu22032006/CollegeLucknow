import mongoose from 'mongoose';
import {
  ACADEMIC_YEAR_REGEX,
  HTTP_URL_REGEX,
  SOURCE_TYPES,
  isEmptyOrMatches,
} from './constants.js';

const sourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Source title is required.'],
      trim: true,
      maxlength: [250, 'Source title cannot exceed 250 characters.'],
    },
    url: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: isEmptyOrMatches(HTTP_URL_REGEX),
        message: 'Source URL must be a valid http:// or https:// URL.',
      },
    },
    sourceType: {
      type: String,
      required: [true, 'Source type is required.'],
      enum: {
        values: SOURCE_TYPES,
        message: 'Invalid source type.',
      },
    },
    publisher: {
      type: String,
      trim: true,
      maxlength: [150, 'Publisher cannot exceed 150 characters.'],
      default: null,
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
    publishedDate: {
      type: Date,
      default: null,
    },
    checkedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters.'],
      default: null,
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'sources',
    timestamps: true,
    versionKey: false,
  }
);

sourceSchema.index({ sourceType: 1, checkedAt: -1 });
sourceSchema.index({ url: 1 }, { sparse: true });
sourceSchema.index({ title: 'text', publisher: 'text' });

export const Source = mongoose.model('Source', sourceSchema);
