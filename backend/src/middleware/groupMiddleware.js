import mongoose from 'mongoose';
import Group from '../models/Group.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Group Membership Authorization Middleware
 * Verifies that the requested group exists and that the authenticated user is an active member.
 * Attaches `req.group` and `req.memberRole` for downstream handlers.
 */
export const requireGroupMember = asyncHandler(async (req, res, next) => {
  const groupId = req.params.id || req.params.groupId;

  if (!groupId || !mongoose.Types.ObjectId.isValid(groupId)) {
    throw new ApiError(400, 'Invalid group ID format.');
  }

  const group = await Group.findById(groupId);

  if (!group) {
    throw new ApiError(404, 'Group not found.');
  }

  if (group.isArchived) {
    throw new ApiError(410, 'This group has been archived.');
  }

  const userIdStr = req.user._id.toString();
  const member = group.members.find(
    (m) => (m.user?._id || m.user).toString() === userIdStr
  );

  if (!member) {
    throw new ApiError(403, 'Access denied. You are not a member of this group.');
  }

  req.group = group;
  req.memberRole = member.role;
  next();
});

/**
 * Group Admin Authorization Middleware
 * Must follow `requireGroupMember`.
 * Ensures the member has 'admin' role in the group.
 */
export const requireGroupAdmin = (req, res, next) => {
  if (!req.group || !req.memberRole) {
    return next(new ApiError(500, 'Group authorization state missing.'));
  }

  if (req.memberRole !== 'admin') {
    return next(
      new ApiError(403, 'Forbidden. Only group administrators can perform this action.')
    );
  }

  next();
};

