import mongoose from 'mongoose';
import PersonalTransaction from '../models/PersonalTransaction.js';
import PersonalBudget from '../models/PersonalBudget.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

/**
 * Monthly Financial Analytics
 * GET /api/personal/analytics/monthly?month=11&year=2026
 */
export const getMonthlyAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();
  const month = req.query.month ? parseInt(req.query.month, 10) : now.getMonth() + 1;
  const year = req.query.year ? parseInt(req.query.year, 10) : now.getFullYear();

  const userId = req.user._id;

  // Current Month Date Range
  const startDate = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);

  // Previous Month Date Range (Handles January rollover)
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const prevStartDate = new Date(prevYear, prevMonth - 1, 1);
  const prevEndDate = new Date(prevYear, prevMonth, 0, 23, 59, 59, 999);

  // MongoDB Multi-Facet Aggregation for the current month
  const [currentMonthData, previousMonthData, budgets] = await Promise.all([
    PersonalTransaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $facet: {
          overallTotals: [
            {
              $group: {
                _id: '$type',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
          ],
          expenseByCategory: [
            { $match: { type: 'EXPENSE' } },
            {
              $group: {
                _id: '$category',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            { $sort: { totalPaise: -1 } },
          ],
          incomeByCategory: [
            { $match: { type: 'INCOME' } },
            {
              $group: {
                _id: '$category',
                totalPaise: { $sum: '$amountPaise' },
                count: { $sum: 1 },
              },
            },
            { $sort: { totalPaise: -1 } },
          ],
          dailySummary: [
            {
              $group: {
                _id: {
                  day: { $dayOfMonth: '$date' },
                  type: '$type',
                },
                totalPaise: { $sum: '$amountPaise' },
              },
            },
          ],
        },
      },
    ]),

    // Previous month totals for comparison
    PersonalTransaction.aggregate([
      {
        $match: {
          userId: new mongoose.Types.ObjectId(userId),
          date: { $gte: prevStartDate, $lte: prevEndDate },
        },
      },
      {
        $group: {
          _id: '$type',
          totalPaise: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),

    // User's configured budgets for this month
    PersonalBudget.find({ userId, month, year }).lean(),
  ]);

  const facets = currentMonthData[0] || {
    overallTotals: [],
    expenseByCategory: [],
    incomeByCategory: [],
    dailySummary: [],
  };

  // Extract totals
  let totalIncomePaise = 0;
  let totalExpensePaise = 0;
  let totalTransactions = 0;

  for (const item of facets.overallTotals) {
    if (item._id === 'INCOME') totalIncomePaise = item.totalPaise;
    if (item._id === 'EXPENSE') totalExpensePaise = item.totalPaise;
    totalTransactions += item.count;
  }

  // Extract previous month totals
  let prevIncomePaise = 0;
  let prevExpensePaise = 0;
  for (const item of previousMonthData) {
    if (item._id === 'INCOME') prevIncomePaise = item.totalPaise;
    if (item._id === 'EXPENSE') prevExpensePaise = item.totalPaise;
  }

  const netSavingsPaise = totalIncomePaise - totalExpensePaise;
  const prevNetSavingsPaise = prevIncomePaise - prevExpensePaise;

  // Calculate savings rate (% of income saved)
  const savingsRate =
    totalIncomePaise > 0
      ? Math.round(((totalIncomePaise - totalExpensePaise) / totalIncomePaise) * 10000) / 100
      : 0;

  // Format category breakdowns with percentages
  const expenseByCategory = facets.expenseByCategory.map((c) => ({
    category: c._id,
    totalPaise: c.totalPaise,
    count: c.count,
    percentage:
      totalExpensePaise > 0
        ? Math.round((c.totalPaise / totalExpensePaise) * 10000) / 100
        : 0,
  }));

  const incomeByCategory = facets.incomeByCategory.map((c) => ({
    category: c._id,
    totalPaise: c.totalPaise,
    count: c.count,
    percentage:
      totalIncomePaise > 0
        ? Math.round((c.totalPaise / totalIncomePaise) * 10000) / 100
        : 0,
  }));

  // Build complete daily series (day 1 to end of month)
  const dailyMap = {};
  for (let d = 1; d <= daysInMonth; d++) {
    dailyMap[d] = {
      day: d,
      date: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      expensePaise: 0,
      incomePaise: 0,
    };
  }

  for (const entry of facets.dailySummary) {
    const day = entry._id.day;
    if (dailyMap[day]) {
      if (entry._id.type === 'EXPENSE') {
        dailyMap[day].expensePaise = entry.totalPaise;
      } else if (entry._id.type === 'INCOME') {
        dailyMap[day].incomePaise = entry.totalPaise;
      }
    }
  }

  const dailySpendingSummary = Object.values(dailyMap);

  // Overall budget utilization
  const totalBudgetPaise = budgets.reduce((acc, b) => acc + b.monthlyBudgetPaise, 0);
  const budgetUtilization = {
    totalBudgetPaise,
    totalSpentPaise: totalExpensePaise,
    remainingPaise: Math.max(0, totalBudgetPaise - totalExpensePaise),
    percentage:
      totalBudgetPaise > 0
        ? Math.round((totalExpensePaise / totalBudgetPaise) * 10000) / 100
        : 0,
  };

  // Previous month comparison
  const calculateChange = (current, previous) => {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Math.round(((current - previous) / previous) * 10000) / 100;
  };

  const comparisonWithPreviousMonth = {
    previousMonth: {
      month: prevMonth,
      year: prevYear,
      totalIncomePaise: prevIncomePaise,
      totalExpensePaise: prevExpensePaise,
      netSavingsPaise: prevNetSavingsPaise,
    },
    incomeChangePercent: calculateChange(totalIncomePaise, prevIncomePaise),
    expenseChangePercent: calculateChange(totalExpensePaise, prevExpensePaise),
    savingsChangePaise: netSavingsPaise - prevNetSavingsPaise,
  };

  res.status(200).json(
    new ApiResponse(
      200,
      {
        month,
        year,
        totalIncomePaise,
        totalExpensePaise,
        netSavingsPaise,
        savingsRate,
        transactionCount: totalTransactions,
        expenseByCategory,
        incomeByCategory,
        dailySpendingSummary,
        budgetUtilization,
        comparisonWithPreviousMonth,
      },
      'Monthly analytics computed successfully.'
    )
  );
});

