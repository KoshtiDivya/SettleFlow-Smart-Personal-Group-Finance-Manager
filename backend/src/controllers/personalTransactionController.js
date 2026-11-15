import PersonalTransaction from '../models/PersonalTransaction.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { uploadStreamToCloudinary } from '../services/cloudinaryService.js';

// Escape special regex characters to prevent regex injection attacks
const escapeRegex = (string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Create Personal Transaction (Income or Expense)
 * POST /api/personal/transactions
 */
export const createTransaction = asyncHandler(async (req, res) => {
  const {
    type,
    title,
    amountPaise,
    category,
    notes,
    date,
    paymentMethod,
    isRecurring,
  } = req.body;

  let receiptUrl = req.body.receiptUrl || '';

  // Handle receipt image upload via Cloudinary stream if file provided
  if (req.file) {
    receiptUrl = await uploadStreamToCloudinary(
      req.file.buffer,
      'settleflow/receipts'
    );
  }

  const transaction = await PersonalTransaction.create({
    userId: req.user._id, // Enforce authenticated user ownership
    type,
    title: title.trim(),
    amountPaise,
    category: category.trim(),
    notes: notes ? notes.trim() : '',
    date: date ? new Date(date) : new Date(),
    paymentMethod: paymentMethod || 'UPI',
    receiptUrl,
    isRecurring: Boolean(isRecurring),
  });

  res.status(201).json(
    new ApiResponse(
      201,
      { transaction },
      `${type === 'INCOME' ? 'Income' : 'Expense'} recorded successfully.`
    )
  );
});

/**
 * Get All User Transactions with Search, Filters, Sorting & Pagination
 * GET /api/personal/transactions
 */
export const getTransactions = asyncHandler(async (req, res) => {
  const {
    search,
    type,
    category,
    paymentMethod,
    startDate,
    endDate,
    sortBy = 'date',
    sortOrder = 'desc',
    page = 1,
    limit = 20,
  } = req.query;

  // Base query: strictly isolated to the authenticated user
  const filter = { userId: req.user._id };

  // Filter by transaction type (INCOME / EXPENSE)
  if (type) {
    filter.type = type;
  }

  // Filter by category
  if (category) {
    filter.category = category;
  }

  // Filter by payment method
  if (paymentMethod) {
    filter.paymentMethod = paymentMethod;
  }

  // Filter by date range
  if (startDate || endDate) {
    filter.date = {};
    if (startDate) {
      filter.date.$gte = new Date(startDate);
    }
    if (endDate) {
      // Set to end of day if only date is passed
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  // Search by title or notes (case-insensitive)
  if (search && search.trim()) {
    const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: searchRegex }, { notes: searchRegex }];
  }

  // Sorting
  const sort = {};
  const order = sortOrder === 'asc' ? 1 : -1;
  if (['date', 'amountPaise', 'title', 'createdAt'].includes(sortBy)) {
    sort[sortBy] = order;
  } else {
    sort.date = -1;
  }
  // Secondary sort by _id for deterministic pagination
  sort._id = -1;

  // Pagination calculations
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [transactions, total] = await Promise.all([
    PersonalTransaction.find(filter).sort(sort).skip(skip).limit(limitNum).lean(),
    PersonalTransaction.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limitNum) || 1;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        transactions,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
      'Transactions retrieved successfully.'
    )
  );
});

/**
 * Get Single Transaction by ID
 * GET /api/personal/transactions/:id
 */
export const getTransactionById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const transaction = await PersonalTransaction.findOne({
    _id: id,
    userId: req.user._id, // Enforce isolation
  });

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found or unauthorized.');
  }

  res.status(200).json(
    new ApiResponse(200, { transaction }, 'Transaction retrieved successfully.')
  );
});

/**
 * Update Personal Transaction
 * PATCH /api/personal/transactions/:id
 */
export const updateTransaction = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const transaction = await PersonalTransaction.findOne({
    _id: id,
    userId: req.user._id,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found or unauthorized.');
  }

  const {
    type,
    title,
    amountPaise,
    category,
    notes,
    date,
    paymentMethod,
    isRecurring,
  } = req.body;

  if (type !== undefined) transaction.type = type;
  if (title !== undefined) transaction.title = title.trim();
  if (amountPaise !== undefined) transaction.amountPaise = amountPaise;
  if (category !== undefined) transaction.category = category.trim();
  if (notes !== undefined) transaction.notes = notes.trim();
  if (date !== undefined) transaction.date = new Date(date);
  if (paymentMethod !== undefined) transaction.paymentMethod = paymentMethod;
  if (isRecurring !== undefined) transaction.isRecurring = Boolean(isRecurring);

  // If a new receipt file is uploaded, stream to Cloudinary
  if (req.file) {
    const receiptUrl = await uploadStreamToCloudinary(
      req.file.buffer,
      'settleflow/receipts'
    );
    transaction.receiptUrl = receiptUrl;
  } else if (req.body.receiptUrl !== undefined) {
    transaction.receiptUrl = req.body.receiptUrl;
  }

  await transaction.save();

  res.status(200).json(
    new ApiResponse(200, { transaction }, 'Transaction updated successfully.')
  );
});

/**
 * Delete Personal Transaction
 * DELETE /api/personal/transactions/:id
 */
export const deleteTransaction = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const transaction = await PersonalTransaction.findOneAndDelete({
    _id: id,
    userId: req.user._id,
  });

  if (!transaction) {
    throw new ApiError(404, 'Transaction not found or unauthorized.');
  }

  res.status(200).json(
    new ApiResponse(200, null, 'Transaction deleted successfully.')
  );
});

