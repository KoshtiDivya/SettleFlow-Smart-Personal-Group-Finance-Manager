import mongoose from 'mongoose';
import Settlement from '../models/Settlement.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { uploadStreamToCloudinary } from '../services/cloudinaryService.js';
import { logGroupActivity } from '../services/activityLogger.js';

const formatINR = (paise) => `₹${(paise / 100).toFixed(2)}`;

/**
 * Record a new peer-to-peer settlement in a group
 * POST /api/groups/:groupId/settlements
 */
export const recordSettlement = asyncHandler(async (req, res) => {
  const group = req.group;
  const {
    payerId: inputPayerId,
    payeeId,
    amountPaise,
    paymentMethod = 'UPI',
    notes = '',
    settledAt,
  } = req.body;

  // Determine payer (default to authenticated caller unless admin records on behalf of members)
  const payerId = inputPayerId ? inputPayerId.toString() : req.user._id.toString();
  const payeeIdStr = payeeId.toString();

  if (payerId === payeeIdStr) {
    throw new ApiError(400, 'Payer and payee cannot be the same user.');
  }

  // Verify both users are active group members
  if (!group.isMember(payerId)) {
    throw new ApiError(400, 'Settlement payer must be an active member of this group.');
  }

  if (!group.isMember(payeeIdStr)) {
    throw new ApiError(400, 'Settlement payee must be an active member of this group.');
  }

  // Caller permission check: Caller must be the payer, payee (confirming receipt), or an admin
  const isCallerPayer = req.user._id.toString() === payerId;
  const isCallerPayee = req.user._id.toString() === payeeIdStr;
  const isAdmin = req.memberRole === 'admin';

  if (!isCallerPayer && !isCallerPayee && !isAdmin) {
    throw new ApiError(
      403,
      'Forbidden. Only the paying member, receiving member, or a group admin can record this settlement.'
    );
  }

  // Handle proof upload via Cloudinary if attached
  let proofUrl = req.body.proofUrl || '';
  if (req.file) {
    proofUrl = await uploadStreamToCloudinary(req.file.buffer, 'settleflow/settlements');
  }

  const settlement = await Settlement.create({
    groupId: group._id,
    payerId,
    payeeId: payeeIdStr,
    amountPaise: Number(amountPaise),
    paymentMethod,
    proofUrl,
    notes: notes.trim(),
    settledAt: settledAt ? new Date(settledAt) : new Date(),
  });

  const [payer, payee] = await Promise.all([
    User.findById(payerId).select('name email avatarUrl upiId'),
    User.findById(payeeIdStr).select('name email avatarUrl upiId'),
  ]);

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'SETTLEMENT_RECORDED',
    summary: `${payer?.name || 'A member'} recorded a settlement payment of ${formatINR(settlement.amountPaise)} to ${payee?.name || 'a member'} via ${paymentMethod}`,
    metadata: {
      settlementId: settlement._id,
      payerId,
      payeeId: payeeIdStr,
      amountPaise: settlement.amountPaise,
      paymentMethod,
    },
  });

  const populatedSettlement = await Settlement.findById(settlement._id)
    .populate('payerId', 'name email avatarUrl upiId')
    .populate('payeeId', 'name email avatarUrl upiId');

  res.status(201).json(
    new ApiResponse(
      201,
      { settlement: populatedSettlement },
      'Settlement recorded successfully.'
    )
  );
});

/**
 * Get all settlements for a group
 * GET /api/groups/:groupId/settlements
 */
export const getGroupSettlements = asyncHandler(async (req, res) => {
  const {
    memberId,
    paymentMethod,
    startDate,
    endDate,
    includeReversed,
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {
    groupId: req.group._id,
  };

  if (includeReversed !== 'true') {
    filter.isReversed = { $ne: true };
  }

  if (memberId && mongoose.Types.ObjectId.isValid(memberId)) {
    filter.$or = [{ payerId: memberId }, { payeeId: memberId }];
  }

  if (paymentMethod) {
    filter.paymentMethod = paymentMethod;
  }

  if (startDate || endDate) {
    filter.settledAt = {};
    if (startDate) filter.settledAt.$gte = new Date(startDate);
    if (endDate) filter.settledAt.$lte = new Date(endDate);
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [settlements, total] = await Promise.all([
    Settlement.find(filter)
      .sort({ settledAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('payerId', 'name email avatarUrl upiId')
      .populate('payeeId', 'name email avatarUrl upiId')
      .populate('reversedBy', 'name email avatarUrl')
      .lean(),
    Settlement.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limitNum) || 1;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        settlements,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
      'Group settlements retrieved successfully.'
    )
  );
});

/**
 * Get single settlement details by ID
 * GET /api/groups/:groupId/settlements/:settlementId
 */
export const getSettlementById = asyncHandler(async (req, res) => {
  const { settlementId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(settlementId)) {
    throw new ApiError(400, 'Invalid settlement ID format.');
  }

  const settlement = await Settlement.findOne({
    _id: settlementId,
    groupId: req.group._id,
  })
    .populate('payerId', 'name email avatarUrl upiId')
    .populate('payeeId', 'name email avatarUrl upiId')
    .populate('reversedBy', 'name email avatarUrl');

  if (!settlement) {
    throw new ApiError(404, 'Settlement not found.');
  }

  res.status(200).json(
    new ApiResponse(200, { settlement }, 'Settlement details retrieved successfully.')
  );
});

/**
 * Reverse/Cancel a recorded settlement (Audit-preserving)
 * POST /api/groups/:groupId/settlements/:settlementId/reverse
 * or DELETE /api/groups/:groupId/settlements/:settlementId
 */
export const reverseSettlement = asyncHandler(async (req, res) => {
  const { settlementId } = req.params;
  const { reason = '' } = req.body || {};
  const group = req.group;

  if (!mongoose.Types.ObjectId.isValid(settlementId)) {
    throw new ApiError(400, 'Invalid settlement ID format.');
  }

  const settlement = await Settlement.findOne({
    _id: settlementId,
    groupId: group._id,
  });

  if (!settlement) {
    throw new ApiError(404, 'Settlement not found.');
  }

  if (settlement.isReversed) {
    throw new ApiError(400, 'Settlement has already been reversed.');
  }

  // Authorization: Only payer, payee, or group admin can reverse
  const userIdStr = req.user._id.toString();
  const isAdmin = req.memberRole === 'admin';
  const isPayer = settlement.payerId.toString() === userIdStr;
  const isPayee = settlement.payeeId.toString() === userIdStr;

  if (!isAdmin && !isPayer && !isPayee) {
    throw new ApiError(
      403,
      'Forbidden. Only the payer, payee, or group admin can reverse this settlement.'
    );
  }

  settlement.isReversed = true;
  settlement.reversedAt = new Date();
  settlement.reversedBy = req.user._id;
  settlement.reversalReason = reason ? reason.trim() : 'Reversed by user request';
  await settlement.save();

  const [payer, payee] = await Promise.all([
    User.findById(settlement.payerId).select('name email'),
    User.findById(settlement.payeeId).select('name email'),
  ]);

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'SETTLEMENT_REVERSED',
    summary: `${req.user.name} reversed settlement of ${formatINR(settlement.amountPaise)} between ${payer?.name || 'payer'} and ${payee?.name || 'payee'}`,
    metadata: {
      settlementId: settlement._id,
      amountPaise: settlement.amountPaise,
      reversalReason: settlement.reversalReason,
    },
  });

  const populatedSettlement = await Settlement.findById(settlement._id)
    .populate('payerId', 'name email avatarUrl upiId')
    .populate('payeeId', 'name email avatarUrl upiId')
    .populate('reversedBy', 'name email avatarUrl');

  res.status(200).json(
    new ApiResponse(
      200,
      { settlement: populatedSettlement },
      'Settlement reversed successfully.'
    )
  );
});

