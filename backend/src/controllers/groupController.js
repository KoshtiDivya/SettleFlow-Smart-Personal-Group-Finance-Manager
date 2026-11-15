import { customAlphabet } from 'nanoid';
import Group from '../models/Group.js';

const generateInviteCode = customAlphabet('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 8);
import User from '../models/User.js';
import ActivityLog from '../models/ActivityLog.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { uploadStreamToCloudinary } from '../services/cloudinaryService.js';
import { logGroupActivity } from '../services/activityLogger.js';

/**
 * Create a new Group
 * POST /api/groups
 */
export const createGroup = asyncHandler(async (req, res) => {
  const { name, description, category, monthlyBudgetPaise } = req.body;
  let avatarUrl = req.body.avatarUrl || '';

  // Handle avatar upload via Cloudinary stream if file provided
  if (req.file) {
    avatarUrl = await uploadStreamToCloudinary(req.file.buffer, 'settleflow/groups');
  }

  // Create unique 8-character uppercase invite code
  const inviteCode = generateInviteCode();

  const group = await Group.create({
    name: name.trim(),
    description: description ? description.trim() : '',
    category: category || 'Trip',
    avatarUrl,
    inviteCode,
    createdBy: req.user._id,
    monthlyBudgetPaise: monthlyBudgetPaise || 0,
    members: [
      {
        user: req.user._id,
        role: 'admin',
        joinedAt: new Date(),
      },
    ],
  });

  // Audit Log
  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'GROUP_CREATED',
    summary: `${req.user.name} created the group "${group.name}"`,
    metadata: { category: group.category, monthlyBudgetPaise: group.monthlyBudgetPaise },
  });

  const populatedGroup = await Group.findById(group._id)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId');

  res.status(201).json(
    new ApiResponse(
      201,
      {
        group: populatedGroup,
        userRole: 'admin',
      },
      'Group created successfully.'
    )
  );
});

/**
 * Get all groups for the authenticated user
 * GET /api/groups
 */
export const getGroups = asyncHandler(async (req, res) => {
  const { category, includeArchived } = req.query;

  const filter = {
    'members.user': req.user._id,
  };

  if (includeArchived !== 'true') {
    filter.isArchived = { $ne: true };
  }

  if (category) {
    filter.category = category;
  }

  const groups = await Group.find(filter)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId')
    .sort({ updatedAt: -1 })
    .lean();

  // Attach caller's specific role & member count for easy frontend rendering
  const userIdStr = req.user._id.toString();
  const enrichedGroups = groups.map((g) => {
    const userMember = g.members.find(
      (m) => (m.user?._id || m.user).toString() === userIdStr
    );
    return {
      ...g,
      memberCount: g.members.length,
      userRole: userMember ? userMember.role : null,
    };
  });

  res.status(200).json(
    new ApiResponse(200, { groups: enrichedGroups }, 'Groups retrieved successfully.')
  );
});

/**
 * Get Group Details by ID
 * GET /api/groups/:id
 */
export const getGroupById = asyncHandler(async (req, res) => {
  // Membership already strictly verified by `requireGroupMember`
  const group = await Group.findById(req.group._id)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId')
    .lean();

  res.status(200).json(
    new ApiResponse(
      200,
      {
        group,
        memberCount: group.members.length,
        userRole: req.memberRole,
      },
      'Group details retrieved successfully.'
    )
  );
});

/**
 * Update Group Details
 * PATCH /api/groups/:id
 */
export const updateGroup = asyncHandler(async (req, res) => {
  // Admin role verified by `requireGroupAdmin`
  const group = req.group;
  const { name, description, category, monthlyBudgetPaise } = req.body;

  let avatarUrl = req.body.avatarUrl;
  if (req.file) {
    avatarUrl = await uploadStreamToCloudinary(req.file.buffer, 'settleflow/groups');
  }

  const changes = [];
  if (name !== undefined && name.trim() !== group.name) {
    group.name = name.trim();
    changes.push('name');
  }
  if (description !== undefined) {
    group.description = description.trim();
    changes.push('description');
  }
  if (category !== undefined && category !== group.category) {
    group.category = category;
    changes.push('category');
  }
  if (avatarUrl !== undefined) {
    group.avatarUrl = avatarUrl;
    changes.push('avatar');
  }

  let budgetChanged = false;
  if (monthlyBudgetPaise !== undefined && monthlyBudgetPaise !== group.monthlyBudgetPaise) {
    group.monthlyBudgetPaise = monthlyBudgetPaise;
    budgetChanged = true;
    changes.push('budget');
  }

  await group.save();

  // Audit Logs
  if (budgetChanged) {
    await logGroupActivity({
      groupId: group._id,
      actorId: req.user._id,
      action: 'BUDGET_UPDATED',
      summary: `${req.user.name} updated the monthly group budget to ${group.monthlyBudgetPaise} paise`,
      metadata: { monthlyBudgetPaise: group.monthlyBudgetPaise },
    });
  }

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'GROUP_UPDATED',
    summary: `${req.user.name} updated group settings (${changes.join(', ') || 'saved'})`,
    metadata: { updatedFields: changes },
  });

  const updatedGroup = await Group.findById(group._id)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId');

  res.status(200).json(
    new ApiResponse(
      200,
      { group: updatedGroup, userRole: req.memberRole },
      'Group updated successfully.'
    )
  );
});

/**
 * Delete or Archive Group
 * DELETE /api/groups/:id
 */
export const deleteGroup = asyncHandler(async (req, res) => {
  // Admin check verified by `requireGroupAdmin`
  const group = req.group;
  const { permanent } = req.query;

  if (permanent === 'true') {
    await Group.findByIdAndDelete(group._id);
    await logGroupActivity({
      groupId: group._id,
      actorId: req.user._id,
      action: 'GROUP_DELETED',
      summary: `${req.user.name} permanently deleted group "${group.name}"`,
    });

    return res.status(200).json(
      new ApiResponse(200, null, 'Group permanently deleted.')
    );
  }

  // Safe soft archive by default
  group.isArchived = true;
  await group.save();

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'GROUP_ARCHIVED',
    summary: `${req.user.name} archived group "${group.name}"`,
  });

  res.status(200).json(
    new ApiResponse(200, null, 'Group archived successfully.')
  );
});

/**
 * Get Group Invitation Code
 * GET /api/groups/:id/invite
 */
export const getInviteCode = asyncHandler(async (req, res) => {
  // Member check verified by `requireGroupMember`
  res.status(200).json(
    new ApiResponse(
      200,
      {
        inviteCode: req.group.inviteCode,
        groupName: req.group.name,
        category: req.group.category,
      },
      'Invitation code retrieved.'
    )
  );
});

/**
 * Regenerate Group Invitation Code
 * POST /api/groups/:id/invite/regenerate
 */
export const regenerateInviteCode = asyncHandler(async (req, res) => {
  // Admin check verified by `requireGroupAdmin`
  const group = req.group;
  const newCode = generateInviteCode();
  group.inviteCode = newCode;
  await group.save();

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'INVITE_CODE_REGENERATED',
    summary: `${req.user.name} regenerated the group invitation code`,
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { inviteCode: newCode },
      'Invitation code regenerated successfully.'
    )
  );
});

/**
 * Preview Group by Invite Code
 * GET /api/groups/join/:inviteCode
 */
export const previewGroupByInviteCode = asyncHandler(async (req, res) => {
  const { inviteCode } = req.params;

  if (!inviteCode || inviteCode.trim().length !== 8) {
    throw new ApiError(400, 'Invalid invitation code format.');
  }

  const code = inviteCode.trim();
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const group = await Group.findOne({
    inviteCode: { $regex: new RegExp(`^${escaped}$`, 'i') },
  })
    .populate('createdBy', 'name avatarUrl')
    .lean();

  if (!group || group.isArchived) {
    throw new ApiError(404, 'Invalid or expired invitation code.');
  }

  res.status(200).json(
    new ApiResponse(
      200,
      {
        group: {
          _id: group._id,
          name: group.name,
          description: group.description,
          category: group.category,
          avatarUrl: group.avatarUrl,
          memberCount: group.members.length,
          createdBy: group.createdBy,
        },
      },
      'Group preview retrieved successfully.'
    )
  );
});

/**
 * Join Group via Invite Code
 * POST /api/groups/join
 */
export const joinGroup = asyncHandler(async (req, res) => {
  const { inviteCode } = req.body;

  const code = (inviteCode || '').trim();
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const group = await Group.findOne({
    inviteCode: { $regex: new RegExp(`^${escaped}$`, 'i') },
  });

  if (!group) {
    throw new ApiError(404, 'Invalid invitation code. Group does not exist.');
  }

  if (group.isArchived) {
    throw new ApiError(410, 'This group has been archived and is not accepting new members.');
  }

  // Prevent duplicate membership
  if (group.isMember(req.user._id)) {
    throw new ApiError(409, 'You are already a member of this group.');
  }

  // Add user as regular member
  group.members.push({
    user: req.user._id,
    role: 'member',
    joinedAt: new Date(),
  });

  await group.save();

  // Audit log
  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'MEMBER_JOINED',
    summary: `${req.user.name} joined the group via invitation code`,
  });

  const populatedGroup = await Group.findById(group._id)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId');

  res.status(200).json(
    new ApiResponse(
      200,
      {
        group: populatedGroup,
        userRole: 'member',
      },
      'Successfully joined group.'
    )
  );
});

/**
 * Get all members of a Group
 * GET /api/groups/:id/members
 */
export const getGroupMembers = asyncHandler(async (req, res) => {
  // Member check verified by `requireGroupMember`
  const group = await Group.findById(req.group._id)
    .populate('members.user', 'name email avatarUrl upiId defaultCurrency')
    .lean();

  const members = group.members.map((m) => ({
    user: m.user,
    role: m.role,
    joinedAt: m.joinedAt,
    isAdmin: m.role === 'admin',
    isCurrentUser: m.user?._id?.toString() === req.user._id.toString(),
  }));

  res.status(200).json(
    new ApiResponse(200, { members }, 'Group members retrieved successfully.')
  );
});

/**
 * Update a member's role (Promote to Admin or Demote to Member)
 * PATCH /api/groups/:id/members/:userId/role
 */
export const updateMemberRole = asyncHandler(async (req, res) => {
  // Admin check verified by `requireGroupAdmin`
  const group = req.group;
  const { userId } = req.params;
  const newRole = req.body.role.toLowerCase();

  const targetMember = group.members.find(
    (m) => (m.user?._id || m.user).toString() === userId
  );

  if (!targetMember) {
    throw new ApiError(404, 'User is not a member of this group.');
  }

  if (targetMember.role === newRole) {
    return res.status(200).json(
      new ApiResponse(200, { member: targetMember }, `Member is already an ${newRole}.`)
    );
  }

  // Last Admin Protection: cannot demote the only administrator
  if (targetMember.role === 'admin' && newRole === 'member') {
    const adminCount = group.members.filter((m) => m.role === 'admin').length;
    if (adminCount <= 1) {
      throw new ApiError(
        400,
        'Cannot demote the only group administrator. Promote another member to admin first.'
      );
    }
  }

  targetMember.role = newRole;
  await group.save();

  const targetUser = await User.findById(userId).select('name email');

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'ROLE_UPDATED',
    summary: `${req.user.name} changed ${targetUser?.name || 'a member'}'s role to ${newRole}`,
    metadata: { targetUserId: userId, newRole },
  });

  res.status(200).json(
    new ApiResponse(
      200,
      {
        userId,
        newRole,
      },
      `Member role updated to ${newRole} successfully.`
    )
  );
});

/**
 * Remove a member from the Group
 * DELETE /api/groups/:id/members/:userId
 */
export const removeMember = asyncHandler(async (req, res) => {
  // Admin check verified by `requireGroupAdmin`
  const group = req.group;
  const { userId } = req.params;

  // Cannot remove self via this endpoint; must use leaveGroup
  if (userId === req.user._id.toString()) {
    throw new ApiError(400, 'Cannot remove yourself using this action. Use leave group instead.');
  }

  const memberIndex = group.members.findIndex(
    (m) => (m.user?._id || m.user).toString() === userId
  );

  if (memberIndex === -1) {
    throw new ApiError(404, 'User is not a member of this group.');
  }

  const targetMember = group.members[memberIndex];

  // Protect last admin from being removed
  if (targetMember.role === 'admin') {
    const adminCount = group.members.filter((m) => m.role === 'admin').length;
    if (adminCount <= 1) {
      throw new ApiError(400, 'Cannot remove the only group administrator.');
    }
  }

  // Remove member
  group.members.splice(memberIndex, 1);
  await group.save();

  const removedUser = await User.findById(userId).select('name email');

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'MEMBER_REMOVED',
    summary: `${req.user.name} removed ${removedUser?.name || 'a member'} from the group`,
    metadata: { removedUserId: userId },
  });

  res.status(200).json(
    new ApiResponse(200, null, 'Member removed from group successfully.')
  );
});

/**
 * Leave Group
 * POST /api/groups/:id/leave
 */
export const leaveGroup = asyncHandler(async (req, res) => {
  // Member check verified by `requireGroupMember`
  const group = req.group;
  const userIdStr = req.user._id.toString();

  const member = group.members.find(
    (m) => (m.user?._id || m.user).toString() === userIdStr
  );

  if (!member) {
    throw new ApiError(404, 'You are not a member of this group.');
  }

  // Last Admin Protection: cannot leave if only admin and other members exist
  if (member.role === 'admin') {
    const adminCount = group.members.filter((m) => m.role === 'admin').length;
    const remainingMembersCount = group.members.length - 1;

    if (adminCount <= 1 && remainingMembersCount > 0) {
      throw new ApiError(
        400,
        'You are the only administrator. Please promote another member to admin before leaving, or archive the group.'
      );
    }
  }

  // Remove current user from members
  group.members = group.members.filter(
    (m) => (m.user?._id || m.user).toString() !== userIdStr
  );

  // If no members left in group, archive it
  if (group.members.length === 0) {
    group.isArchived = true;
  }

  await group.save();

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'MEMBER_LEFT',
    summary: `${req.user.name} left the group`,
  });

  res.status(200).json(
    new ApiResponse(200, null, 'You have left the group successfully.')
  );
});

/**
 * Transfer Group Ownership
 * POST /api/groups/:id/transfer-ownership
 */
export const transferOwnership = asyncHandler(async (req, res) => {
  // Admin check verified by `requireGroupAdmin`
  const group = req.group;
  const { newOwnerId } = req.body;

  if (newOwnerId === req.user._id.toString()) {
    throw new ApiError(400, 'You already own this group.');
  }

  const targetMember = group.members.find(
    (m) => (m.user?._id || m.user).toString() === newOwnerId
  );

  if (!targetMember) {
    throw new ApiError(404, 'Target user is not a member of this group.');
  }

  // Ensure new owner is granted admin role
  targetMember.role = 'admin';
  group.createdBy = newOwnerId;
  await group.save();

  const newOwner = await User.findById(newOwnerId).select('name email');

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'ADMIN_TRANSFERRED',
    summary: `${req.user.name} transferred group ownership to ${newOwner?.name || 'another member'}`,
    metadata: { previousOwnerId: req.user._id, newOwnerId },
  });

  const updatedGroup = await Group.findById(group._id)
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('members.user', 'name email avatarUrl upiId');

  res.status(200).json(
    new ApiResponse(
      200,
      { group: updatedGroup },
      'Group ownership transferred successfully.'
    )
  );
});

/**
 * Get Group Activity Logs
 * GET /api/groups/:id/activity
 */
export const getGroupActivityLogs = asyncHandler(async (req, res) => {
  // Member check verified by `requireGroupMember`
  const { page = 1, limit = 20 } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [logs, total] = await Promise.all([
    ActivityLog.find({ groupId: req.group._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('actorId', 'name email avatarUrl')
      .lean(),
    ActivityLog.countDocuments({ groupId: req.group._id }),
  ]);

  const totalPages = Math.ceil(total / limitNum) || 1;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        logs,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
      'Group activity logs retrieved successfully.'
    )
  );
});

