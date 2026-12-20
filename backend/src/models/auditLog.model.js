import mongoose from 'mongoose';
import { AUDIT_ENTITY_TYPES } from './constants.js';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Actor reference is required.'],
    },
    action: {
      type: String,
      required: [true, 'Action name is required.'],
      trim: true,
      uppercase: true,
      maxlength: [100, 'Action name cannot exceed 100 characters.'],
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required.'],
      enum: {
        values: AUDIT_ENTITY_TYPES,
        message: 'Invalid audit entity type.',
      },
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Entity ID is required.'],
    },
    // Sanitized diff snapshot — never store passwords, tokens, or secrets.
    changes: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    metadata: {
      ipAddress: {
        type: String,
        trim: true,
        default: null,
      },
      userAgent: {
        type: String,
        trim: true,
        maxlength: [500, 'User agent cannot exceed 500 characters.'],
        default: null,
      },
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    collection: 'auditLogs',
    timestamps: false,
    versionKey: false,
  }
);

auditLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
