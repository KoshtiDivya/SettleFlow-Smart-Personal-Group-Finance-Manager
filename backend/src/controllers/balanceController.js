import mongoose from 'mongoose';
import Group from '../models/Group.js';
import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { calculateGroupBalances, simplifyDebts } from '../services/balanceService.js';

/**
 * Get comprehensive group balances, member-wise net amounts, and simplified debts
 * GET /api/groups/:groupId/balances
 */
export const getGroupBalances = asyncHandler(async (req, res) => {
  const groupId = req.group._id;

  // Populate group with full member profiles
  const group = await Group.findById(groupId)
    .populate('members.user', 'name email avatarUrl upiId defaultCurrency')
    .lean();

  // Fetch all active expenses and settlements for this group
  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId, isDeleted: false }).lean(),
    Settlement.find({ groupId, isReversed: false }).lean(),
  ]);

  // Compute exact integer paise balances
  const {
    memberBalances,
    totalGroupSpendingPaise,
    totalSettledPaise,
    activeExpenseCount,
    settlementCount,
  } = calculateGroupBalances(group, expenses, settlements);

  // Compute debt simplification (min-cash-flow payment paths)
  const simplifiedDebts = simplifyDebts(memberBalances);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        balances: memberBalances,
        simplifiedDebts,
        summary: {
          totalGroupSpendingPaise,
          totalSettledPaise,
          activeExpenseCount,
          settlementCount,
          memberCount: memberBalances.length,
        },
      },
      'Group balances and debt simplification retrieved successfully.'
    )
  );
});

/**
 * Get balance and personalized debt position for a specific member
 * GET /api/groups/:groupId/balances/:userId
 */
export const getMemberBalance = asyncHandler(async (req, res) => {
  const groupId = req.group._id;
  const targetUserId =
    req.params.userId === 'me'
      ? req.user._id.toString()
      : req.params.userId.toString();

  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(400, 'Invalid user ID format.');
  }

  const group = await Group.findById(groupId)
    .populate('members.user', 'name email avatarUrl upiId defaultCurrency')
    .lean();

  const isMember = group.members.some(
    (m) => (m.user?._id || m.user).toString() === targetUserId
  );

  if (!isMember) {
    throw new ApiError(404, 'User is not a member of this group.');
  }

  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId, isDeleted: false }).lean(),
    Settlement.find({ groupId, isReversed: false }).lean(),
  ]);

  const { memberBalances, totalGroupSpendingPaise } = calculateGroupBalances(
    group,
    expenses,
    settlements
  );

  const simplifiedDebts = simplifyDebts(memberBalances);

  const memberBalance = memberBalances.find(
    (m) => m.user._id.toString() === targetUserId
  );

  // Filter simplified debts involving this member
  const debtsOwedByMember = simplifiedDebts.filter(
    (d) => d.from._id.toString() === targetUserId
  );
  const debtsOwedToMember = simplifiedDebts.filter(
    (d) => d.to._id.toString() === targetUserId
  );

  res.status(200).json(
    new ApiResponse(
      200,
      {
        memberBalance,
        debtsOwedByMember,
        debtsOwedToMember,
        totalGroupSpendingPaise,
      },
      'Member balance details retrieved successfully.'
    )
  );
});

/**
 * Get quick high-level balance overview of the group
 * GET /api/groups/:groupId/balances/summary
 */
export const getBalanceSummary = asyncHandler(async (req, res) => {
  const groupId = req.group._id;

  const group = await Group.findById(groupId)
    .populate('members.user', 'name email avatarUrl upiId')
    .lean();

  const [expenses, settlements] = await Promise.all([
    Expense.find({ groupId, isDeleted: false }).lean(),
    Settlement.find({ groupId, isReversed: false }).lean(),
  ]);

  const {
    memberBalances,
    totalGroupSpendingPaise,
    totalSettledPaise,
    activeExpenseCount,
    settlementCount,
  } = calculateGroupBalances(group, expenses, settlements);

  const simplifiedDebts = simplifyDebts(memberBalances);

  const totalOutstandingDebtPaise = simplifiedDebts.reduce(
    (acc, d) => acc + d.amountPaise,
    0
  );

  res.status(200).json(
    new ApiResponse(
      200,
      {
        totalGroupSpendingPaise,
        totalSettledPaise,
        totalOutstandingDebtPaise,
        activeExpenseCount,
        settlementCount,
        memberCount: memberBalances.length,
        isFullySettled: totalOutstandingDebtPaise === 0,
      },
      'Group balance summary retrieved successfully.'
    )
  );
});
