import mongoose from 'mongoose';
import { customAlphabet } from 'nanoid';

const generateInviteCode = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8);

const memberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'member', 'ADMIN', 'MEMBER'],
      default: 'member',
      lowercase: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      minlength: [2, 'Group name must be at least 2 characters'],
      maxlength: [60, 'Group name cannot exceed 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [250, 'Description cannot exceed 250 characters'],
      default: '',
    },
    category: {
      type: String,
      enum: ['Trip', 'Home', 'Office', 'Event', 'Couple', 'Other'],
      default: 'Trip',
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    inviteCode: {
      type: String,
      unique: true,
      index: true,
      default: () => generateInviteCode(),
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [memberSchema],
    monthlyBudgetPaise: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Budget must be an integer in paise/cents',
      },
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast invite lookup and user's joined groups
groupSchema.index({ 'members.user': 1, isArchived: 1 });

// Helper methods on group instance
groupSchema.methods.isMember = function (userId) {
  if (!userId) return false;
  const idStr = userId.toString();
  return this.members.some((m) => (m.user?._id || m.user).toString() === idStr);
};

groupSchema.methods.isAdmin = function (userId) {
  if (!userId) return false;
  const idStr = userId.toString();
  return this.members.some(
    (m) => (m.user?._id || m.user).toString() === idStr && m.role === 'admin'
  );
};

groupSchema.methods.getMemberRole = function (userId) {
  if (!userId) return null;
  const idStr = userId.toString();
  const member = this.members.find(
    (m) => (m.user?._id || m.user).toString() === idStr
  );
  return member ? member.role : null;
};

const Group = mongoose.model('Group', groupSchema);

export default Group;

