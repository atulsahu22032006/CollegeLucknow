import mongoose from 'mongoose';
import { MAX_COMPARISON_COLLEGES } from './constants.js';

const hasUniqueObjectIds = (ids) => {
  const stringIds = ids.map((id) => id.toString());
  return new Set(stringIds).size === stringIds.length;
};

const comparisonSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },
    title: {
      type: String,
      trim: true,
      maxlength: [100, 'Comparison title cannot exceed 100 characters.'],
      default: 'Saved Comparison',
    },
    collegeIds: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'College',
          required: true,
        },
      ],
      required: [true, 'At least one college is required for a comparison.'],
      validate: [
        {
          validator: (ids) => Array.isArray(ids) && ids.length >= 1,
          message: 'Comparison must include at least 1 college.',
        },
        {
          validator: (ids) => Array.isArray(ids) && ids.length <= MAX_COMPARISON_COLLEGES,
          message: `Comparison cannot contain more than ${MAX_COMPARISON_COLLEGES} colleges.`,
        },
        {
          validator: (ids) => Array.isArray(ids) && hasUniqueObjectIds(ids),
          message: 'Comparison cannot contain duplicate colleges.',
        },
      ],
    },
  },
  {
    collection: 'comparisons',
    timestamps: true,
    versionKey: false,
  }
);

comparisonSchema.index({ userId: 1, updatedAt: -1 });

export const Comparison = mongoose.model('Comparison', comparisonSchema);
