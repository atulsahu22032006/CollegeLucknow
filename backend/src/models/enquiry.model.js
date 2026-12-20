import mongoose from 'mongoose';
import { EMAIL_REGEX, ENQUIRY_STATUSES } from './constants.js';

const enquirySchema = new mongoose.Schema(
  {
    // Optional references allow general platform enquiries as well as college-specific ones.
    collegeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'College',
      default: null,
    },
    programId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Program',
      default: null,
    },
    // Optional so public visitors without accounts can submit enquiries if enabled.
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters.'],
      maxlength: [100, 'Name cannot exceed 100 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      trim: true,
      lowercase: true,
      match: [EMAIL_REGEX, 'Please provide a valid email address.'],
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters.'],
      default: null,
    },
    subject: {
      type: String,
      trim: true,
      maxlength: [150, 'Subject cannot exceed 150 characters.'],
      default: null,
    },
    message: {
      type: String,
      required: [true, 'Message is required.'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters.'],
      maxlength: [2000, 'Message cannot exceed 2000 characters.'],
    },
    status: {
      type: String,
      enum: {
        values: ENQUIRY_STATUSES,
        message: 'Invalid enquiry status.',
      },
      default: 'new',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    adminNote: {
      type: String,
      trim: true,
      maxlength: [1000, 'Admin note cannot exceed 1000 characters.'],
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'enquiries',
    timestamps: true,
    versionKey: false,
  }
);

enquirySchema.index({ status: 1, createdAt: -1 });
enquirySchema.index({ collegeId: 1, status: 1 });
enquirySchema.index({ userId: 1, createdAt: -1 });

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
