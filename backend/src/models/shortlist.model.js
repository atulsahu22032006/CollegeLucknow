import mongoose from 'mongoose';

const shortlistSchema = new mongoose.Schema(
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
    note: {
      type: String,
      trim: true,
      maxlength: [300, 'Note cannot exceed 300 characters.'],
      default: null,
    },
  },
  {
    collection: 'shortlists',
    timestamps: true,
    versionKey: false,
  }
);

// Prevent duplicate shortlist entries for the same student and college.
shortlistSchema.index({ userId: 1, collegeId: 1 }, { unique: true });
shortlistSchema.index({ userId: 1, createdAt: -1 });

export const Shortlist = mongoose.model('Shortlist', shortlistSchema);
