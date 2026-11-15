import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'EXPENSE_ADDED',
        'EXPENSE_CREATED',
        'EXPENSE_UPDATED',
        'EXPENSE_DELETED',
        'SETTLED',
        'SETTLEMENT_RECORDED',
        'SETTLEMENT_REVERSED',
        'MEMBER_JOINED',
        'GROUP_CREATED',
        'BUDGET_UPDATED',
        'GROUP_UPDATED',
        'GROUP_ARCHIVED',
        'GROUP_DELETED',
        'MEMBER_REMOVED',
        'MEMBER_LEFT',
        'INVITE_CODE_REGENERATED',
        'ROLE_UPDATED',
        'ADMIN_TRANSFERRED',
      ],
      required: true,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: false, // Immutable audit entries
  }
);

activityLogSchema.index({ groupId: 1, createdAt: -1 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

export default ActivityLog;
