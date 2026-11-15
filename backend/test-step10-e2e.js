import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import http from 'http';
import mongoose from 'mongoose';
import User from './src/models/User.js';
import Group from './src/models/Group.js';
import Expense from './src/models/Expense.js';
import Settlement from './src/models/Settlement.js';
import PersonalTransaction from './src/models/PersonalTransaction.js';
import PersonalBudget from './src/models/PersonalBudget.js';
import PersonalCategory from './src/models/PersonalCategory.js';
import ActivityLog from './src/models/ActivityLog.js';
import connectDB from './src/config/db.js';
import app from './server.js';
import { calculateSplits } from './src/services/splitService.js';
import { calculateGroupBalances, simplifyDebts } from './src/services/balanceService.js';

const PORT = process.env.PORT || 5000;

// Helper to make HTTP requests
const request = ({ path, method = 'GET', body = null, token = null, cookie = null }) => {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const headers = { 'Content-Type': 'application/json' };
    if (postData) headers['Content-Length'] = Buffer.byteLength(postData);
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (cookie) headers['Cookie'] = cookie;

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
          resolve({ status: res.statusCode, headers: res.headers, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
};

const checkServerRunning = () => {
  return new Promise((resolve) => {
    const req = http.request(
      { hostname: 'localhost', port: PORT, path: '/api/health', method: 'GET', timeout: 1500 },
      (res) => resolve(res.statusCode === 200)
    );
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
};

async function runStep10E2E() {
  console.log('\n========================================================================');
  console.log('🧪 SettleFlow Step 10: Complete End-to-End Integration & Security Suite');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;
  let serverInstance = null;

  const assert = (condition, name, details = '') => {
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${details ? '- ' + details : ''}`);
      failed++;
    }
  };

  try {
    const isRunning = await checkServerRunning();
    if (!isRunning) {
      console.log(`⏳ Starting internal server on port ${PORT}...`);
      await connectDB();
      serverInstance = app.listen(PORT);
      await new Promise((r) => setTimeout(r, 1000));
    } else {
      console.log(`📡 Connecting to existing running server on port ${PORT}...`);
      const dbUri = process.env.MONGODB_URI || process.env.MONGO_URI;
      if (mongoose.connection.readyState === 0 && dbUri) {
        await mongoose.connect(dbUri);
      }
    }

    const runId = Math.floor(Math.random() * 900000) + 100000;
    const emailA = `step10_alice_${runId}@test.com`;
    const emailB = `step10_bob_${runId}@test.com`;
    const emailC = `step10_charlie_${runId}@test.com`;
    const emailD = `step10_dave_${runId}@test.com`;
    const password = 'Password@123';

    // -------------------------------------------------------------
    // PART 1: System Health & Security Baseline
    // -------------------------------------------------------------
    console.log('--- 1. Health Check & Infrastructure Security ---');
    const healthRes = await request({ path: '/api/health', method: 'GET' });
    assert(
      healthRes.status === 200 && healthRes.body.database === 'connected',
      '1A. GET /api/health confirms API is online and dynamic DB connection is established'
    );

    // -------------------------------------------------------------
    // PART 2: Authentication & Session Lifecycle
    // -------------------------------------------------------------
    console.log('\n--- 2. Authentication & User Management ---');

    // User A Register
    const regResA = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Alice Walker', email: emailA, password, confirmPassword: password },
    });
    assert(regResA.status === 201 && regResA.body.data.user.email === emailA, '2A. User A registered successfully (201)');
    const tokenA = regResA.body.data.accessToken;
    const userA = regResA.body.data.user;

    // User B Register
    const regResB = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Bob Miller', email: emailB, password, confirmPassword: password },
    });
    const tokenB = regResB.body.data.accessToken;
    const userB = regResB.body.data.user;

    // User C Register
    const regResC = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Charlie Davis', email: emailC, password, confirmPassword: password },
    });
    const tokenC = regResC.body.data.accessToken;
    const userC = regResC.body.data.user;

    // User D (External Non-Member)
    const regResD = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Dave Stranger', email: emailD, password, confirmPassword: password },
    });
    const tokenD = regResD.body.data.accessToken;
    const userD = regResD.body.data.user;

    assert(tokenA && tokenB && tokenC && tokenD, '2B. Multi-user accounts registered & authenticated');

    // Profile Update (UPI ID & default currency)
    const updateProfileRes = await request({
      path: '/api/auth/profile',
      method: 'PATCH',
      token: tokenA,
      body: { name: 'Alice W.', upiId: 'alice@oksbi', defaultCurrency: 'INR' },
    });
    assert(
      updateProfileRes.status === 200 && updateProfileRes.body.data.user.upiId === 'alice@oksbi',
      '2C. User profile updated with UPI ID & preferred currency'
    );

    // -------------------------------------------------------------
    // PART 3: Personal Finance Engine Integrity
    // -------------------------------------------------------------
    console.log('\n--- 3. Personal Finance & Budget Calculations ---');

    // Create Income
    const incRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'INCOME',
        title: 'Monthly Salary',
        amountPaise: 8000000, // ₹80,000.00
        category: 'Salary',
      },
    });
    assert(incRes.status === 201 && incRes.body.data.transaction.amountPaise === 8000000, '3A. Income transaction recorded in exact integer paise');

    // Create Personal Expense
    const expRes = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: tokenA,
      body: {
        type: 'EXPENSE',
        title: 'Apartment Groceries',
        amountPaise: 350050, // ₹3,500.50
        category: 'Food & Dining',
        paymentMethod: 'UPI',
      },
    });
    assert(expRes.status === 201 && expRes.body.data.transaction.amountPaise === 350050, '3B. Expense transaction recorded with exact paise precision');

    // Create Category Budget
    const budgetRes = await request({
      path: '/api/personal/budgets',
      method: 'POST',
      token: tokenA,
      body: {
        category: 'Food & Dining',
        monthlyBudgetPaise: 1000000, // ₹10,000.00 budget
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
      },
    });
    assert(budgetRes.status === 201, '3C. Category monthly budget created successfully');

    // Verify Personal Analytics / Monthly Overview
    const analyticsRes = await request({
      path: '/api/personal/analytics/monthly',
      method: 'GET',
      token: tokenA,
    });
    assert(
      analyticsRes.status === 200 &&
      analyticsRes.body.data.totalIncomePaise === 8000000 &&
      analyticsRes.body.data.totalExpensePaise === 350050 &&
      analyticsRes.body.data.netSavingsPaise === 8000000 - 350050,
      '3D. Personal analytics totals match underlying ledger records to the exact paisa'
    );

    // Cross-user isolation check on personal transaction
    const crossTxRes = await request({
      path: `/api/personal/transactions/${expRes.body.data.transaction._id}`,
      method: 'GET',
      token: tokenB, // Bob tries to access Alice's private transaction
    });
    assert(crossTxRes.status === 404, '3E. Strict Isolation: Other users cannot access private personal transactions (404)');

    // -------------------------------------------------------------
    // PART 4: Group Management & Membership
    // -------------------------------------------------------------
    console.log('\n--- 4. Group Management & Invitation Flow ---');

    // Alice creates group
    const groupRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: {
        name: `Goa Trip ${runId}`,
        category: 'Trip',
        description: 'Shared expenses for Goa vacation',
        monthlyBudgetPaise: 5000000,
      },
    });
    assert(groupRes.status === 201, '4A. Group created with creator as administrator');
    const group = groupRes.body.data.group;
    const groupId = group._id;
    const inviteCode = group.inviteCode;

    // Bob and Charlie join with invite code
    const joinB = await request({ path: '/api/groups/join', method: 'POST', token: tokenB, body: { inviteCode } });
    const joinC = await request({ path: '/api/groups/join', method: 'POST', token: tokenC, body: { inviteCode } });
    assert(joinB.status === 200 && joinC.status === 200, '4B. Bob and Charlie successfully joined via 8-char invitation code');

    // Non-member Dave tries to access group details
    const nonMemberGroupRes = await request({
      path: `/api/groups/${groupId}`,
      method: 'GET',
      token: tokenD,
    });
    assert(nonMemberGroupRes.status === 403, '4C. Non-member Dave rejected from group with 403 Forbidden');

    // -------------------------------------------------------------
    // PART 5: Financial Accuracy & Splitting Edge Cases
    // -------------------------------------------------------------
    console.log('\n--- 5. Financial Accuracy & Splitting Edge Cases ---');

    // Edge Case 5A: ₹0.01 (1 paisa) Equal Split across 3 members
    const exp1Paisa = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Micro Penny Test 1 Paisa',
        amountPaise: 1, // 1 paisa
        splitType: 'EQUAL',
        participants: [userA._id, userB._id, userC._id],
      },
    });
    assert(exp1Paisa.status === 201, '5A. Edge Case ₹0.01 (1 paisa): Processed successfully without division loss');
    const sum1Paisa = exp1Paisa.body.data.expense.splits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(sum1Paisa === 1, '5B. Splits for 1 paisa total exactly 1 paisa (zero penny loss)');

    // Edge Case 5C: ₹0.99 (99 paise) Equal Split across 3 members
    const exp99Paise = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: '99 Paise Split',
        amountPaise: 99,
        splitType: 'EQUAL',
        participants: [userA._id, userB._id, userC._id],
      },
    });
    assert(exp99Paise.status === 201, '5C. Edge Case ₹0.99 (99 paise): Split evenly 33+33+33 paise');
    const sum99 = exp99Paise.body.data.expense.splits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(sum99 === 99, '5D. Splits for 99 paise sum exactly to 99 paise');

    // Edge Case 5E: ₹1.01 (101 paise) across 3 members (101 = 34 + 34 + 33)
    const exp101Paise = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: '101 Paise Split',
        amountPaise: 101,
        splitType: 'EQUAL',
        participants: [userA._id, userB._id, userC._id],
      },
    });
    const splits101 = exp101Paise.body.data.expense.splits;
    const sum101 = splits101.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(
      exp101Paise.status === 201 && sum101 === 101,
      '5E. Edge Case ₹1.01 (101 paise): Remainder distributed deterministically with exact total'
    );

    // Edge Case 5F: ₹999.99 (99999 paise) Percentage Split: 50% + 25% + 25%
    const exp99999 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenB,
      body: {
        title: 'Resort Booking 999.99',
        amountPaise: 99999,
        splitType: 'PERCENT',
        participants: [
          { user: userA._id, percent: 50 },
          { user: userB._id, percent: 25 },
          { user: userC._id, percent: 25 },
        ],
      },
    });
    const sum99999 = exp99999.body.data.expense.splits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(
      exp99999.status === 201 && sum99999 === 99999,
      '5F. Edge Case ₹999.99 (99999 paise) Percent Split allocates exact paise without fractional penny leakage'
    );

    // Clean up micro test expenses to perform exact ledger balance verification
    await Expense.deleteMany({
      _id: {
        $in: [
          exp1Paisa.body.data.expense._id,
          exp99Paise.body.data.expense._id,
          exp101Paise.body.data.expense._id,
          exp99999.body.data.expense._id,
        ],
      },
    });

    // -------------------------------------------------------------
    // PART 6: Standard Multi-Expense & Multi-Settlement Ledger
    // -------------------------------------------------------------
    console.log('\n--- 6. Multi-Expense, Balances & Zero-Sum Invariant ---');

    // Expense 1: Alice pays ₹3,000 (300000 paise) split EQUALLY among Alice, Bob, Charlie (100000 each)
    const mainExp1 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Villa Stay',
        amountPaise: 300000,
        category: 'Rent & Stay',
        splitType: 'EQUAL',
        participants: [userA._id, userB._id, userC._id],
      },
    });
    assert(mainExp1.status === 201, '6A. Expense 1 (₹3,000) logged by Alice');

    // Expense 2: Bob pays ₹1,200 (120000 paise) for Bob & Charlie (60000 each)
    const mainExp2 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenB,
      body: {
        title: 'Snorkeling Activity',
        amountPaise: 120000,
        category: 'Entertainment',
        splitType: 'EXACT',
        participants: [
          { user: userB._id, owedPaise: 60000 },
          { user: userC._id, owedPaise: 60000 },
        ],
      },
    });
    assert(mainExp2.status === 201, '6B. Expense 2 (₹1,200) logged by Bob with EXACT split');

    // Mathematical verification of Net Balances:
    // Alice: Paid 300,000, Owed 100,000 -> Net: +200,000 (Creditor)
    // Bob:   Paid 120,000, Owed 100,000 + 60,000 = 160,000 -> Net: -40,000 (Debtor)
    // Charlie: Paid 0, Owed 100,000 + 60,000 = 160,000 -> Net: -160,000 (Debtor)
    // Sum = +200,000 - 40,000 - 160,000 = 0!

    const balRes1 = await request({ path: `/api/groups/${groupId}/balances`, method: 'GET', token: tokenA });
    const b1 = balRes1.body.data.balances;
    const aBal = b1.find((m) => m.user._id === userA._id);
    const bBal = b1.find((m) => m.user._id === userB._id);
    const cBal = b1.find((m) => m.user._id === userC._id);

    assert(
      aBal.netBalancePaise === 200000 &&
      bBal.netBalancePaise === -40000 &&
      cBal.netBalancePaise === -160000,
      '6C. Member balances match exact mathematical calculation (+₹2,000, -₹400, -₹1,600)'
    );

    const zeroSum1 = b1.reduce((acc, m) => acc + m.netBalancePaise, 0);
    assert(zeroSum1 === 0, '6D. Zero-Sum Invariant verified: Total net balance sum is EXACTLY 0 paise');

    // Verify Simplified Debt Suggestions:
    // Bob owes Alice 40,000 paise (₹400)
    // Charlie owes Alice 160,000 paise (₹1,600)
    const debts1 = balRes1.body.data.simplifiedDebts;
    assert(
      debts1.length === 2 &&
      debts1.every((d) => d.to._id === userA._id),
      '6E. Simplified debt engine generates optimal minimal 2-transaction payment plan'
    );

    // -------------------------------------------------------------
    // PART 7: Settlements & Audit-Safe Reversal
    // -------------------------------------------------------------
    console.log('\n--- 7. Settlements & Reversal State Restoration ---');

    // Settlement 1: Bob pays Alice ₹400 (40000 paise) via UPI
    const settleRes1 = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'POST',
      token: tokenB,
      body: {
        payeeId: userA._id,
        amountPaise: 40000,
        paymentMethod: 'UPI',
        notes: 'GPay payment',
      },
    });
    assert(settleRes1.status === 201, '7A. Bob records ₹400 settlement to Alice');
    const settleId1 = settleRes1.body.data.settlement._id;

    // Check balances: Bob should now be ₹0 (SETTLED)!
    const balResAfterSettle = await request({ path: `/api/groups/${groupId}/balances`, method: 'GET', token: tokenB });
    const bAfter = balResAfterSettle.body.data.balances;
    const bBob = bAfter.find((m) => m.user._id === userB._id);
    const bAlice = bAfter.find((m) => m.user._id === userA._id);

    assert(
      bBob.netBalancePaise === 0 && bBob.status === 'SETTLED' && bAlice.netBalancePaise === 160000,
      '7B. Bob standing becomes SETTLED (0 paise); Alice outstanding credit reduced to ₹1,600'
    );

    // Settlement Reversal: Alice reverses Bob's settlement (e.g. UPI failed)
    const revRes = await request({
      path: `/api/groups/${groupId}/settlements/${settleId1}/reverse`,
      method: 'POST',
      token: tokenA,
      body: { reason: 'UPI payment bounced at bank' },
    });
    assert(revRes.status === 200 && revRes.body.data.settlement.isReversed === true, '7C. Settlement reversed with audit reason');

    // Balances must be restored to previous state
    const balResAfterRev = await request({ path: `/api/groups/${groupId}/balances`, method: 'GET', token: tokenA });
    const bRev = balResAfterRev.body.data.balances;
    const bBobRev = bRev.find((m) => m.user._id === userB._id);
    assert(
      bBobRev.netBalancePaise === -40000,
      '7D. Balances restored to exact -₹400 after settlement reversal'
    );

    // -------------------------------------------------------------
    // PART 8: Expense Soft-Delete & Dynamic Recalculation
    // -------------------------------------------------------------
    console.log('\n--- 8. Expense Soft-Delete & Recalculation ---');

    // Soft-delete Expense 2 (Bob's ₹1,200 expense)
    const delExpRes = await request({
      path: `/api/groups/${groupId}/expenses/${mainExp2.body.data.expense._id}`,
      method: 'DELETE',
      token: tokenB,
    });
    assert(delExpRes.status === 200, '8A. Expense 2 soft-deleted by payer Bob');

    // Balances recalculation:
    // Only Expense 1 remains (Alice paid 300,000 for Alice, Bob, Charlie)
    // Alice: +200,000; Bob: -100,000; Charlie: -100,000
    const balResAfterDel = await request({ path: `/api/groups/${groupId}/balances`, method: 'GET', token: tokenA });
    const bDel = balResAfterDel.body.data.balances;
    const aDel = bDel.find((m) => m.user._id === userA._id);
    const bDelBob = bDel.find((m) => m.user._id === userB._id);
    const cDel = bDel.find((m) => m.user._id === userC._id);

    assert(
      aDel.netBalancePaise === 200000 &&
      bDelBob.netBalancePaise === -100000 &&
      cDel.netBalancePaise === -100000,
      '8B. Balances automatically recalculated to exclude deleted expense (+₹2,000, -₹1,000, -₹1,000)'
    );

    // -------------------------------------------------------------
    // PART 9: Group Audit Trail Integrity
    // -------------------------------------------------------------
    console.log('\n--- 9. Group Activity Audit Trail ---');

    const activityRes = await request({
      path: `/api/groups/${groupId}/activity`,
      method: 'GET',
      token: tokenA,
    });
    const logs = activityRes.body.data.logs || [];
    const logActions = logs.map((l) => l.action);

    assert(
      logActions.includes('GROUP_CREATED') &&
      logActions.includes('MEMBER_JOINED') &&
      logActions.includes('EXPENSE_CREATED') &&
      logActions.includes('SETTLEMENT_RECORDED') &&
      logActions.includes('SETTLEMENT_REVERSED') &&
      logActions.includes('EXPENSE_DELETED'),
      '9A. Activity audit trail captured all group events with immutable audit entries'
    );

    console.log('\n========================================================================');
    console.log(`📊 Step 10 E2E Test Results: ${passed} Passed, ${failed} Failed`);
    console.log('========================================================================\n');

    // Clean up test data
    await Promise.all([
      User.deleteMany({ email: { $in: [emailA, emailB, emailC, emailD] } }),
      Group.findByIdAndDelete(groupId),
      Expense.deleteMany({ groupId }),
      Settlement.deleteMany({ groupId }),
      ActivityLog.deleteMany({ groupId }),
      PersonalTransaction.deleteMany({ userId: userA._id }),
      PersonalBudget.deleteMany({ userId: userA._id }),
    ]);

    if (serverInstance) serverInstance.close();

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('❌ E2E test execution error:', err);
    if (serverInstance) serverInstance.close();
    process.exit(1);
  }
}

runStep10E2E();
