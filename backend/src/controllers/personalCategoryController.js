import PersonalCategory from '../models/PersonalCategory.js';
import PersonalTransaction, { PERSONAL_CATEGORIES } from '../models/PersonalTransaction.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Get All Categories (System Defaults + User's Custom Categories)
 * GET /api/personal/categories
 */
export const getCategories = asyncHandler(async (req, res) => {
  // Fetch custom categories created by this user
  const customCategories = await PersonalCategory.find({ userId: req.user._id }).sort({
    name: 1,
  });

  const customExpense = customCategories
    .filter((c) => c.type === 'EXPENSE')
    .map((c) => ({ id: c._id, name: c.name, type: 'EXPENSE', icon: c.icon, color: c.color, isCustom: true }));

  const customIncome = customCategories
    .filter((c) => c.type === 'INCOME')
    .map((c) => ({ id: c._id, name: c.name, type: 'INCOME', icon: c.icon, color: c.color, isCustom: true }));

  const defaultExpense = PERSONAL_CATEGORIES.EXPENSE.map((name) => ({
    name,
    type: 'EXPENSE',
    isCustom: false,
  }));

  const defaultIncome = PERSONAL_CATEGORIES.INCOME.map((name) => ({
    name,
    type: 'INCOME',
    isCustom: false,
  }));

  res.status(200).json(
    new ApiResponse(
      200,
      {
        expense: [...defaultExpense, ...customExpense],
        income: [...defaultIncome, ...customIncome],
      },
      'Categories retrieved successfully.'
    )
  );
});

/**
 * Create Custom Category
 * POST /api/personal/categories
 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name, type, icon, color } = req.body;
  const trimmedName = name.trim();

  // Check if already in system defaults
  const systemList = type === 'EXPENSE' ? PERSONAL_CATEGORIES.EXPENSE : PERSONAL_CATEGORIES.INCOME;
  if (systemList.some((c) => c.toLowerCase() === trimmedName.toLowerCase())) {
    throw new ApiError(409, `Category '${trimmedName}' already exists as a standard system category.`);
  }

  // Check if custom category already exists for this user
  const existing = await PersonalCategory.findOne({
    userId: req.user._id,
    type,
    name: { $regex: new RegExp(`^${trimmedName}$`, 'i') },
  });

  if (existing) {
    throw new ApiError(409, `You already have a custom ${type.toLowerCase()} category named '${trimmedName}'.`);
  }

  const category = await PersonalCategory.create({
    userId: req.user._id,
    name: trimmedName,
    type,
    icon: icon || 'Tag',
    color: color || '#10B981',
  });

  res.status(201).json(
    new ApiResponse(
      201,
      {
        category: {
          id: category._id,
          name: category.name,
          type: category.type,
          icon: category.icon,
          color: category.color,
          isCustom: true,
        },
      },
      'Custom category created successfully.'
    )
  );
});

/**
 * Delete Custom Category
 * DELETE /api/personal/categories/:id
 */
export const deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await PersonalCategory.findOne({
    _id: id,
    userId: req.user._id,
  });

  if (!category) {
    throw new ApiError(404, 'Category not found or unauthorized.');
  }

  // Check if transactions exist using this category
  const dependentCount = await PersonalTransaction.countDocuments({
    userId: req.user._id,
    category: category.name,
  });

  if (dependentCount > 0) {
    throw new ApiError(
      400,
      `Cannot delete category '${category.name}' because ${dependentCount} transaction(s) are currently associated with it.`
    );
  }

  await category.deleteOne();

  res.status(200).json(
    new ApiResponse(200, null, `Category '${category.name}' deleted successfully.`)
  );
});

