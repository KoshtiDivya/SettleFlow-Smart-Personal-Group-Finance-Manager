import PersonalBudget from '../models/PersonalBudget.js';
import PersonalTransaction from '../models/PersonalTransaction.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Helper to compute actual spending for a user's category in a specific month & year
 * Includes strictly 'EXPENSE' transactions. Income is never counted as spending.
 */
const calculateCategorySpend = async (userId, category, month, year) => {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  const result = await PersonalTransaction.aggregate([
    {
      $match: {
        userId,
        type: 'EXPENSE',
        category,
        date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        totalSpentPaise: { $sum: '$amountPaise' },
        transactionCount: { $sum: 1 },
      },
    },
  ]);

  return {
    totalSpentPaise: result.length > 0 ? result[0].totalSpentPaise : 0,
    transactionCount: result.length > 0 ? result[0].transactionCount : 0,
  };
};

/**
 * Create Monthly Category Budget
 * POST /api/personal/budgets
 */
export const createBudget = asyncHandler(async (req, res) => {
  const { category, monthlyBudgetPaise, month, year, alertThresholdPercent } = req.body;

  // Enforce compound uniqueness for user, category, month, year
  const existingBudget = await PersonalBudget.findOne({
    userId: req.user._id,
    category: category.trim(),
    month,
    year,
  });

  if (existingBudget) {
    throw new ApiError(
      409,
      `A budget for '${category.trim()}' already exists for ${month}/${year}.`
    );
  }

  const budget = await PersonalBudget.create({
    userId: req.user._id,
    category: category.trim(),
    monthlyBudgetPaise,
    month,
    year,
    alertThresholdPercent: alertThresholdPercent || 80,
  });

  // Calculate immediate actual spending
  const { totalSpentPaise, transactionCount } = await calculateCategorySpend(
    req.user._id,
    budget.category,
    budget.month,
    budget.year
  );

  const remainingPaise = Math.max(0, budget.monthlyBudgetPaise - totalSpentPaise);
  const percentageConsumed =
    budget.monthlyBudgetPaise > 0
      ? Math.round((totalSpentPaise / budget.monthlyBudgetPaise) * 10000) / 100
      : 0;

  const enrichedBudget = {
    ...budget.toObject(),
    actualSpentPaise: totalSpentPaise,
    remainingPaise,
    percentageConsumed,
    transactionCount,
    isExceeded: totalSpentPaise > budget.monthlyBudgetPaise,
    isThresholdReached: percentageConsumed >= budget.alertThresholdPercent,
  };

  res.status(201).json(
    new ApiResponse(201, { budget: enrichedBudget }, 'Monthly budget created successfully.')
  );
});

/**
 * Get Monthly Budgets with Real-time Spending Calculations
 * GET /api/personal/budgets?month=11&year=2026
 */
export const getBudgets = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
  const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

  // Find all budgets for this user and month/year
  const budgets = await PersonalBudget.find({
    userId: req.user._id,
    month,
    year,
  }).sort({ category: 1 });

  // Compute spend for all categories in parallel
  const enrichedBudgets = await Promise.all(
    budgets.map(async (b) => {
      const { totalSpentPaise, transactionCount } = await calculateCategorySpend(
        req.user._id,
        b.category,
        b.month,
        b.year
      );

      const remainingPaise = Math.max(0, b.monthlyBudgetPaise - totalSpentPaise);
      const percentageConsumed =
        b.monthlyBudgetPaise > 0
          ? Math.round((totalSpentPaise / b.monthlyBudgetPaise) * 10000) / 100
          : 0;

      return {
        ...b.toObject(),
        actualSpentPaise: totalSpentPaise,
        remainingPaise,
        percentageConsumed,
        transactionCount,
        isExceeded: totalSpentPaise > b.monthlyBudgetPaise,
        isThresholdReached: percentageConsumed >= b.alertThresholdPercent,
      };
    })
  );

  // Overall totals
  const totalBudgetPaise = enrichedBudgets.reduce((acc, b) => acc + b.monthlyBudgetPaise, 0);
  const totalSpentPaise = enrichedBudgets.reduce((acc, b) => acc + b.actualSpentPaise, 0);
  const overallRemainingPaise = Math.max(0, totalBudgetPaise - totalSpentPaise);
  const overallPercentageConsumed =
    totalBudgetPaise > 0
      ? Math.round((totalSpentPaise / totalBudgetPaise) * 10000) / 100
      : 0;

  res.status(200).json(
    new ApiResponse(
      200,
      {
        budgets: enrichedBudgets,
        summary: {
          month,
          year,
          totalBudgetPaise,
          totalSpentPaise,
          remainingPaise: overallRemainingPaise,
          overallRemainingPaise,
          percentageConsumed: overallPercentageConsumed,
          overallPercentageConsumed,
          totalBudgets: enrichedBudgets.length,
          totalBudgetsCount: enrichedBudgets.length,
          exceededCount: enrichedBudgets.filter((b) => b.isExceeded).length,
          exceededBudgetsCount: enrichedBudgets.filter((b) => b.isExceeded).length,
          thresholdReachedCount: enrichedBudgets.filter((b) => b.isThresholdReached).length,
        },
      },
      'Budgets retrieved successfully.'
    )
  );
});

/**
 * Get Single Budget by ID
 * GET /api/personal/budgets/:id
 */
export const getBudgetById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const budget = await PersonalBudget.findOne({
    _id: id,
    userId: req.user._id,
  });

  if (!budget) {
    throw new ApiError(404, 'Budget not found or unauthorized.');
  }

  const { totalSpentPaise, transactionCount } = await calculateCategorySpend(
    req.user._id,
    budget.category,
    budget.month,
    budget.year
  );

  const remainingPaise = Math.max(0, budget.monthlyBudgetPaise - totalSpentPaise);
  const percentageConsumed =
    budget.monthlyBudgetPaise > 0
      ? Math.round((totalSpentPaise / budget.monthlyBudgetPaise) * 10000) / 100
      : 0;

  const enrichedBudget = {
    ...budget.toObject(),
    actualSpentPaise: totalSpentPaise,
    remainingPaise,
    percentageConsumed,
    transactionCount,
    isExceeded: totalSpentPaise > budget.monthlyBudgetPaise,
    isThresholdReached: percentageConsumed >= budget.alertThresholdPercent,
  };

  res.status(200).json(
    new ApiResponse(200, { budget: enrichedBudget }, 'Budget retrieved successfully.')
  );
});

/**
 * Update Monthly Budget
 * PATCH /api/personal/budgets/:id
 */
export const updateBudget = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { monthlyBudgetPaise, alertThresholdPercent } = req.body;

  const budget = await PersonalBudget.findOne({
    _id: id,
    userId: req.user._id,
  });

  if (!budget) {
    throw new ApiError(404, 'Budget not found or unauthorized.');
  }

  if (monthlyBudgetPaise !== undefined) budget.monthlyBudgetPaise = monthlyBudgetPaise;
  if (alertThresholdPercent !== undefined) budget.alertThresholdPercent = alertThresholdPercent;

  await budget.save();

  const { totalSpentPaise, transactionCount } = await calculateCategorySpend(
    req.user._id,
    budget.category,
    budget.month,
    budget.year
  );

  const remainingPaise = Math.max(0, budget.monthlyBudgetPaise - totalSpentPaise);
  const percentageConsumed =
    budget.monthlyBudgetPaise > 0
      ? Math.round((totalSpentPaise / budget.monthlyBudgetPaise) * 10000) / 100
      : 0;

  const enrichedBudget = {
    ...budget.toObject(),
    actualSpentPaise: totalSpentPaise,
    remainingPaise,
    percentageConsumed,
    transactionCount,
    isExceeded: totalSpentPaise > budget.monthlyBudgetPaise,
    isThresholdReached: percentageConsumed >= budget.alertThresholdPercent,
  };

  res.status(200).json(
    new ApiResponse(200, { budget: enrichedBudget }, 'Budget updated successfully.')
  );
});

/**
 * Delete Monthly Budget
 * DELETE /api/personal/budgets/:id
 */
export const deleteBudget = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const budget = await PersonalBudget.findOneAndDelete({
    _id: id,
    userId: req.user._id,
  });

  if (!budget) {
    throw new ApiError(404, 'Budget not found or unauthorized.');
  }

  res.status(200).json(new ApiResponse(200, null, 'Budget deleted successfully.'));
});

