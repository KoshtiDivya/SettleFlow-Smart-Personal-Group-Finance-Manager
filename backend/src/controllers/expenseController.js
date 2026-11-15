import mongoose from 'mongoose';
import Expense from '../models/Expense.js';
import Group from '../models/Group.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { calculateSplits } from '../services/splitService.js';
import { uploadStreamToCloudinary } from '../services/cloudinaryService.js';
import { logGroupActivity } from '../services/activityLogger.js';

/**
 * Format paise into Indian Rupee string for activity log summaries
 */
const formatINR = (paise) => `₹${(paise / 100).toFixed(2)}`;

/**
 * Create a new Group Expense
 * POST /api/groups/:groupId/expenses
 */
export const createExpense = asyncHandler(async (req, res) => {
  const group = req.group;
  const {
    title,
    amountPaise,
    category,
    paidBy: inputPaidBy,
    splitType = 'EQUAL',
    participants = [],
    notes = '',
    expenseDate,
  } = req.body;

  // Determine payer (defaults to authenticated caller if not provided)
  const payerId = inputPaidBy ? inputPaidBy.toString() : req.user._id.toString();

  // Verify payer belongs to group
  if (!group.isMember(payerId)) {
    throw new ApiError(400, 'Expense payer must be an active member of this group.');
  }

  // Handle receipt upload via Cloudinary if attached
  let receiptUrl = req.body.receiptUrl || '';
  if (req.file) {
    receiptUrl = await uploadStreamToCloudinary(req.file.buffer, 'settleflow/receipts');
  }

  // Calculate and validate integer paise splits
  const splits = calculateSplits({
    amountPaise: Number(amountPaise),
    splitType,
    participants,
    group,
  });

  const expense = await Expense.create({
    groupId: group._id,
    title: title.trim(),
    amountPaise: Number(amountPaise),
    category: category || 'Food & Dining',
    paidBy: payerId,
    splitType,
    splits,
    receiptUrl,
    notes: notes.trim(),
    expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
    createdBy: req.user._id,
  });

  // Audit Log
  const payer = await User.findById(payerId).select('name email');
  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'EXPENSE_CREATED',
    summary: `${req.user.name} logged expense "${expense.title}" for ${formatINR(expense.amountPaise)} (Paid by ${payer?.name || 'a member'})`,
    metadata: {
      expenseId: expense._id,
      amountPaise: expense.amountPaise,
      splitType: expense.splitType,
      participantCount: expense.splits.length,
    },
  });

  const populatedExpense = await Expense.findById(expense._id)
    .populate('paidBy', 'name email avatarUrl upiId')
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('splits.user', 'name email avatarUrl upiId');

  res.status(201).json(
    new ApiResponse(201, { expense: populatedExpense }, 'Expense created successfully.')
  );
});

/**
 * Get all expenses for a group
 * GET /api/groups/:groupId/expenses
 */
export const getGroupExpenses = asyncHandler(async (req, res) => {
  const {
    category,
    splitType,
    paidBy,
    startDate,
    endDate,
    search,
    sortBy = 'expenseDate',
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = req.query;

  const filter = {
    groupId: req.group._id,
    isDeleted: false,
  };

  if (category) {
    filter.category = category;
  }

  if (splitType) {
    filter.splitType = splitType;
  }

  if (paidBy && mongoose.Types.ObjectId.isValid(paidBy)) {
    filter.paidBy = paidBy;
  }

  if (startDate || endDate) {
    filter.expenseDate = {};
    if (startDate) filter.expenseDate.$gte = new Date(startDate);
    if (endDate) filter.expenseDate.$lte = new Date(endDate);
  }

  if (search && search.trim()) {
    filter.title = { $regex: search.trim(), $options: 'i' };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const sortDirection = sortOrder.toLowerCase() === 'asc' ? 1 : -1;
  const sortOptions = { [sortBy]: sortDirection };

  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .populate('paidBy', 'name email avatarUrl upiId')
      .populate('createdBy', 'name email avatarUrl upiId')
      .populate('splits.user', 'name email avatarUrl upiId')
      .lean(),
    Expense.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limitNum) || 1;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        expenses,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
      'Group expenses retrieved successfully.'
    )
  );
});

/**
 * Get single expense details by ID
 * GET /api/groups/:groupId/expenses/:expenseId
 */
export const getExpenseById = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;

  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, 'Invalid expense ID format.');
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    groupId: req.group._id,
    isDeleted: false,
  })
    .populate('paidBy', 'name email avatarUrl upiId')
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('splits.user', 'name email avatarUrl upiId');

  if (!expense) {
    throw new ApiError(404, 'Expense not found or has been deleted.');
  }

  res.status(200).json(
    new ApiResponse(200, { expense }, 'Expense details retrieved successfully.')
  );
});

/**
 * Update an existing Expense
 * PATCH /api/groups/:groupId/expenses/:expenseId
 */
export const updateExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  const group = req.group;

  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, 'Invalid expense ID format.');
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    groupId: group._id,
    isDeleted: false,
  });

  if (!expense) {
    throw new ApiError(404, 'Expense not found or has been deleted.');
  }

  // Authorization: Only group admin, expense creator, or expense payer can modify
  const userIdStr = req.user._id.toString();
  const isAdmin = req.memberRole === 'admin';
  const isCreator = expense.createdBy.toString() === userIdStr;
  const isPayer = expense.paidBy.toString() === userIdStr;

  if (!isAdmin && !isCreator && !isPayer) {
    throw new ApiError(
      403,
      'Forbidden. Only the expense creator, payer, or a group admin can update this expense.'
    );
  }

  const {
    title,
    amountPaise,
    category,
    paidBy: inputPaidBy,
    splitType,
    participants,
    notes,
    expenseDate,
  } = req.body;

  let changes = [];

  if (title !== undefined && title.trim() !== expense.title) {
    expense.title = title.trim();
    changes.push('title');
  }

  if (category !== undefined && category !== expense.category) {
    expense.category = category;
    changes.push('category');
  }

  if (notes !== undefined) {
    expense.notes = notes.trim();
    changes.push('notes');
  }

  if (expenseDate !== undefined) {
    expense.expenseDate = new Date(expenseDate);
    changes.push('date');
  }

  if (inputPaidBy !== undefined) {
    const newPayerId = inputPaidBy.toString();
    if (!group.isMember(newPayerId)) {
      throw new ApiError(400, 'New payer must be an active member of this group.');
    }
    expense.paidBy = newPayerId;
    changes.push('payer');
  }

  if (req.file) {
    expense.receiptUrl = await uploadStreamToCloudinary(
      req.file.buffer,
      'settleflow/receipts'
    );
    changes.push('receipt');
  }

  // Recalculate splits if amount, splitType, or participants updated
  const newAmount = amountPaise !== undefined ? Number(amountPaise) : expense.amountPaise;
  const newSplitType = splitType || expense.splitType;
  const newParticipants = participants || expense.splits;

  if (amountPaise !== undefined || splitType !== undefined || participants !== undefined) {
    const updatedSplits = calculateSplits({
      amountPaise: newAmount,
      splitType: newSplitType,
      participants: newParticipants,
      group,
    });

    expense.amountPaise = newAmount;
    expense.splitType = newSplitType;
    expense.splits = updatedSplits;
    changes.push('splits');
  }

  await expense.save();

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'EXPENSE_UPDATED',
    summary: `${req.user.name} updated expense "${expense.title}" (${changes.join(', ') || 'saved'})`,
    metadata: {
      expenseId: expense._id,
      updatedFields: changes,
      amountPaise: expense.amountPaise,
    },
  });

  const updatedExpense = await Expense.findById(expense._id)
    .populate('paidBy', 'name email avatarUrl upiId')
    .populate('createdBy', 'name email avatarUrl upiId')
    .populate('splits.user', 'name email avatarUrl upiId');

  res.status(200).json(
    new ApiResponse(200, { expense: updatedExpense }, 'Expense updated successfully.')
  );
});

/**
 * Soft-delete an Expense
 * DELETE /api/groups/:groupId/expenses/:expenseId
 */
export const deleteExpense = asyncHandler(async (req, res) => {
  const { expenseId } = req.params;
  const group = req.group;

  if (!mongoose.Types.ObjectId.isValid(expenseId)) {
    throw new ApiError(400, 'Invalid expense ID format.');
  }

  const expense = await Expense.findOne({
    _id: expenseId,
    groupId: group._id,
    isDeleted: false,
  });

  if (!expense) {
    throw new ApiError(404, 'Expense not found or already deleted.');
  }

  // Authorization: Only group admin, creator, or payer can delete
  const userIdStr = req.user._id.toString();
  const isAdmin = req.memberRole === 'admin';
  const isCreator = expense.createdBy.toString() === userIdStr;
  const isPayer = expense.paidBy.toString() === userIdStr;

  if (!isAdmin && !isCreator && !isPayer) {
    throw new ApiError(
      403,
      'Forbidden. Only the expense creator, payer, or group admin can delete this expense.'
    );
  }

  expense.isDeleted = true;
  await expense.save();

  await logGroupActivity({
    groupId: group._id,
    actorId: req.user._id,
    action: 'EXPENSE_DELETED',
    summary: `${req.user.name} deleted expense "${expense.title}" (${formatINR(expense.amountPaise)})`,
    metadata: {
      expenseId: expense._id,
      amountPaise: expense.amountPaise,
    },
  });

  res.status(200).json(
    new ApiResponse(200, null, 'Expense deleted successfully.')
  );
});

