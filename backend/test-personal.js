import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
import http from 'http';
import mongoose from 'mongoose';
import User from './src/models/User.js';
import PersonalTransaction from './src/models/PersonalTransaction.js';
import PersonalBudget from './src/models/PersonalBudget.js';
import PersonalCategory from './src/models/PersonalCategory.js';
import app from './server.js';
import connectDB from './src/config/db.js';

const PORT = process.env.PORT || 5000;

// Check if server is running
const checkServerRunning = () => {
  return new Promise((resolve) => {
    const req = http.request(
      { hostname: 'localhost', port: PORT, path: '/api/health', method: 'GET', timeout: 1500 },
      (res) => {
        resolve(res.statusCode === 200);
      }
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
};

const request = ({ path, method = 'GET', body = null, token = null }) => {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const headers = { 'Content-Type': 'application/json' };
    if (postData) headers['Content-Length'] = Buffer.byteLength(postData);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(
      { hostname: 'localhost', port: PORT, path, method, headers },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
};

async function runPersonalFinanceTests() {
  console.log('\n=============================================================');
  console.log('🧪 SettleFlow Step 5: Personal Finance Backend Test Suite');
  console.log('=============================================================\n');

  let passed = 0;
  let failed = 0;

  const assert = (condition, name, details = '') => {
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${details ? '- ' + details : ''}`);
      failed++;
    }
  };

  let serverInstance = null;
  const isRunning = await checkServerRunning();
  if (!isRunning) {
    console.log('📡 Starting backend server for testing...');
    await connectDB();
    serverInstance = app.listen(PORT);
    await new Promise((r) => setTimeout(r, 1000));
  } else {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
  }

  const testUserAEmail = `user_a_${Date.now()}@test.io`;
  const testUserBEmail = `user_b_${Date.now()}@test.io`;
  const password = 'Password123!';

  let tokenA = null;
  let tokenB = null;
  let userAId = null;
  let userBId = null;
  let transactionAId = null;
  let budgetAId = null;
  let categoryAId = null;

  try {
    // Register User A
    const regA = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'User A', email: testUserAEmail, password, confirmPassword: password },
    });
    tokenA = regA.body?.data?.accessToken;
    userAId = regA.body?.data?.user?._id;

    // Register User B (for isolation testing)
    const regB = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'User B', email: testUserBEmail, password, confirmPassword: password },
    });
    tokenB = regB.body?.data?.accessToken;
    userBId = regB.body?.data?.user?._id;

    // 1. Create income
    const incRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'INCOME',
        title: 'Monthly Salary',
        amountPaise: 10000000, // ₹1,00,000.00
        category: 'Salary',
        paymentMethod: 'Net Banking',
        date: '2026-11-01T10:00:00Z',
      },
    });
    assert(
      incRes.status === 201 &&
        incRes.body?.success === true &&
        incRes.body?.data?.transaction?.amountPaise === 10000000 &&
        incRes.body?.data?.transaction?.type === 'INCOME',
      '1. Create income transaction'
    );

    // 2. Create expense
    const expRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'EXPENSE',
        title: 'Supermarket Groceries',
        amountPaise: 450000, // ₹4,500.00
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        date: '2026-11-05T12:30:00Z',
      },
    });
    transactionAId = expRes.body?.data?.transaction?._id;
    assert(
      expRes.status === 201 &&
        expRes.body?.success === true &&
        expRes.body?.data?.transaction?.amountPaise === 450000 &&
        expRes.body?.data?.transaction?.type === 'EXPENSE',
      '2. Create expense transaction'
    );

    // 3. Reject invalid amount (negative or 0)
    const badAmountRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'EXPENSE',
        title: 'Zero Amount',
        amountPaise: 0,
        category: 'Shopping',
      },
    });
    assert(
      badAmountRes.status === 400 && badAmountRes.body?.success === false,
      '3. Reject invalid amount (<= 0)'
    );

    // 4. Reject decimal monetary values (e.g. 450.50)
    const decimalAmountRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'EXPENSE',
        title: 'Decimal Amount',
        amountPaise: 450.50,
        category: 'Shopping',
      },
    });
    assert(
      decimalAmountRes.status === 400 && decimalAmountRes.body?.success === false,
      '4. Reject decimal monetary values (strictly integer paise enforced)'
    );

    // 5. Reject invalid transaction type
    const badTypeRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'TRANSFER', // invalid
        title: 'Invalid Type',
        amountPaise: 50000,
        category: 'Other',
      },
    });
    assert(
      badTypeRes.status === 400 && badTypeRes.body?.success === false,
      '5. Reject invalid transaction type'
    );

    // 6. Get user's transactions
    const listRes = await request({
      path: '/api/personal/transactions',
      method: 'GET',
      token: tokenA,
    });
    assert(
      listRes.status === 200 &&
        listRes.body?.data?.transactions?.length >= 2 &&
        listRes.body?.data?.pagination?.total >= 2,
      "6. Get user's transactions"
    );

    // 7. Prevent access to another user's transaction
    const unauthorizedAccessRes = await request({
      path: `/api/personal/transactions/${transactionAId}`,
      method: 'GET',
      token: tokenB, // User B trying to read User A's transaction
    });
    assert(
      unauthorizedAccessRes.status === 404,
      "7. Prevent access to another user's transaction (404 Not Found)"
    );

    // 8. Update transaction
    const updateRes = await request({
      path: `/api/personal/transactions/${transactionAId}`,
      method: 'PATCH',
      token: tokenA,
      body: {
        title: 'Supermarket Groceries & Snacks',
        amountPaise: 480000, // updated to ₹4,800.00
      },
    });
    assert(
      updateRes.status === 200 &&
        updateRes.body?.data?.transaction?.title === 'Supermarket Groceries & Snacks' &&
        updateRes.body?.data?.transaction?.amountPaise === 480000,
      '8. Update transaction'
    );

    // 9. Delete transaction (create temporary one to delete)
    const toDeleteRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: { type: 'EXPENSE', title: 'To Delete', amountPaise: 10000, category: 'Other' },
    });
    const deleteId = toDeleteRes.body?.data?.transaction?._id;
    const deleteRes = await request({
      path: `/api/personal/transactions/${deleteId}`,
      method: 'DELETE',
      token: tokenA,
    });
    assert(
      deleteRes.status === 200 && deleteRes.body?.success === true,
      '9. Delete transaction'
    );

    // 10. Search and filter transactions
    const categoryParam = encodeURIComponent('Food & Dining');
    const searchRes = await request({
      path: `/api/personal/transactions?search=Groceries&type=EXPENSE&category=${categoryParam}`,
      method: 'GET',
      token: tokenA,
    });
    assert(
      searchRes.status === 200 &&
        searchRes.body?.data?.transactions?.length === 1 &&
        searchRes.body?.data?.transactions[0]?.title?.includes('Groceries'),
      '10. Search and filter transactions by keyword and category'
    );

    // 11. Pagination
    const pageRes = await request({
      path: '/api/personal/transactions?page=1&limit=1',
      method: 'GET',
      token: tokenA,
    });
    assert(
      pageRes.status === 200 &&
        pageRes.body?.data?.transactions?.length === 1 &&
        pageRes.body?.data?.pagination?.limit === 1 &&
        pageRes.body?.data?.pagination?.totalPages >= 2,
      '11. Pagination controls'
    );

    // 12. Create monthly budget
    const budgetRes = await request({
      path: '/api/personal/budgets',
      method: 'POST',
      token: tokenA,
      body: {
        category: 'Food & Dining',
        monthlyBudgetPaise: 1000000, // ₹10,000.00 budget
        month: 11,
        year: 2026,
        alertThresholdPercent: 80,
      },
    });
    budgetAId = budgetRes.body?.data?.budget?._id;
    assert(
      budgetRes.status === 201 &&
        budgetRes.body?.data?.budget?.monthlyBudgetPaise === 1000000 &&
        budgetRes.body?.data?.budget?.category === 'Food & Dining',
      '12. Create monthly budget'
    );

    // 13. Reject duplicate monthly category budget
    const dupBudgetRes = await request({
      path: '/api/personal/budgets',
      method: 'POST',
      token: tokenA,
      body: {
        category: 'Food & Dining',
        monthlyBudgetPaise: 1500000,
        month: 11,
        year: 2026,
      },
    });
    assert(
      dupBudgetRes.status === 409,
      '13. Reject duplicate monthly category budget (409 Conflict)'
    );

    // 14. Calculate budget utilization correctly
    // We spent ₹4,800 (480000 paise) out of ₹10,000 (1000000 paise) budget
    // Expected: actualSpentPaise = 480000, remainingPaise = 520000, percentageConsumed = 48%
    const budgetsListRes = await request({
      path: '/api/personal/budgets?month=11&year=2026',
      method: 'GET',
      token: tokenA,
    });
    const foodBudget = budgetsListRes.body?.data?.budgets?.find(
      (b) => b.category === 'Food & Dining'
    );
    assert(
      budgetsListRes.status === 200 &&
        foodBudget?.actualSpentPaise === 480000 &&
        foodBudget?.remainingPaise === 520000 &&
        foodBudget?.percentageConsumed === 48 &&
        foodBudget?.isExceeded === false,
      '14. Calculate budget utilization correctly (480000 / 1000000 = 48%)'
    );

    // 15. Calculate monthly income and expenses
    const analyticsRes = await request({
      path: '/api/personal/analytics/monthly?month=11&year=2026',
      method: 'GET',
      token: tokenA,
    });
    const analytics = analyticsRes.body?.data;
    assert(
      analyticsRes.status === 200 &&
        analytics?.totalIncomePaise === 10000000 &&
        analytics?.totalExpensePaise === 480000,
      '15. Calculate monthly income (₹1,00,000) and expenses (₹4,800)'
    );

    // 16. Calculate net savings
    // Expected: 10000000 - 480000 = 9520000 paise (₹95,200.00), savingsRate = 95.2%
    assert(
      analytics?.netSavingsPaise === 9520000 &&
        analytics?.savingsRate === 95.2 &&
        analytics?.expenseByCategory?.length === 1 &&
        analytics?.dailySpendingSummary?.length === 30, // November has 30 days
      '16. Calculate net savings (₹95,200) and savings rate (95.2%)'
    );

    // 17. Compare previous month
    // Add transaction in previous month (October 2026) to test comparison
    await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'EXPENSE',
        title: 'October Dinner',
        amountPaise: 200000,
        category: 'Food & Dining',
        date: '2026-10-15T18:00:00Z',
      },
    });

    const compareAnalyticsRes = await request({
      path: '/api/personal/analytics/monthly?month=11&year=2026',
      method: 'GET',
      token: tokenA,
    });
    const prevMonthData = compareAnalyticsRes.body?.data?.comparisonWithPreviousMonth;
    assert(
      compareAnalyticsRes.status === 200 &&
        prevMonthData?.previousMonth?.totalExpensePaise === 200000,
      '17. Compare with previous month totals'
    );

    // 18. Handle months without transactions
    const emptyMonthRes = await request({
      path: '/api/personal/analytics/monthly?month=1&year=2025',
      method: 'GET',
      token: tokenA,
    });
    assert(
      emptyMonthRes.status === 200 &&
        emptyMonthRes.body?.data?.totalIncomePaise === 0 &&
        emptyMonthRes.body?.data?.totalExpensePaise === 0 &&
        emptyMonthRes.body?.data?.netSavingsPaise === 0 &&
        emptyMonthRes.body?.data?.savingsRate === 0,
      '18. Handle months without transactions gracefully'
    );

    // 19. Verify category isolation & custom category creation
    const customCatRes = await request({
      path: '/api/personal/categories',
      method: 'POST',
      token: tokenA,
      body: { name: 'Gym & Crossfit', type: 'EXPENSE', icon: 'Dumbbell', color: '#10B981' },
    });
    categoryAId = customCatRes.body?.data?.category?.id;

    // Check categories for User B - should NOT see User A's custom category
    const catListB = await request({
      path: '/api/personal/categories',
      method: 'GET',
      token: tokenB,
    });
    const bHasACat = catListB.body?.data?.expense?.some((c) => c.name === 'Gym & Crossfit');
    assert(
      customCatRes.status === 201 && bHasACat === false,
      "19. Verify user category isolation (User B does not see User A's custom category)"
    );

    // 20. Verify unauthorized requests are rejected (No Token)
    const unauthorizedRes = await request({
      path: '/api/personal/transactions',
      method: 'GET',
      // no token passed
    });
    assert(
      unauthorizedRes.status === 401 && unauthorizedRes.body?.success === false,
      '20. Verify unauthorized requests are rejected (401 Unauthorized)'
    );

    console.log('\n=============================================================');
    console.log(`📊 Test Summary: ${passed} Passed, ${failed} Failed`);
    console.log('=============================================================\n');

    // Clean up test records
    await Promise.all([
      User.deleteMany({ email: { $in: [testUserAEmail, testUserBEmail] } }),
      PersonalTransaction.deleteMany({ userId: { $in: [userAId, userBId] } }),
      PersonalBudget.deleteMany({ userId: { $in: [userAId, userBId] } }),
      PersonalCategory.deleteMany({ userId: { $in: [userAId, userBId] } }),
    ]);
    console.log('🧹 Cleaned up test data from MongoDB Atlas.');

    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();

    process.exit(failed > 0 ? 1 : 0);
  } catch (err) {
    console.error('Fatal test error:', err);
    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();
    process.exit(1);
  }
}

runPersonalFinanceTests();
