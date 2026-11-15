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
import ActivityLog from './src/models/ActivityLog.js';
import connectDB from './src/config/db.js';
import app from './server.js';
import { calculateSplits } from './src/services/splitService.js';
import { calculateGroupBalances, simplifyDebts } from './src/services/balanceService.js';

const PORT = process.env.PORT || 5000;

// Helper to make HTTP requests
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

async function runStep9ATests() {
  console.log('\n=============================================================');
  console.log('🧪 SettleFlow Step 9A: Group Expenses & Settlements Test Suite');
  console.log('=============================================================\n');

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
      console.log(`📡 Connecting to already running server on port ${PORT}...`);
      const dbUri = process.env.MONGODB_URI || process.env.MONGO_URI;
      if (mongoose.connection.readyState === 0 && dbUri) {
        await mongoose.connect(dbUri);
      }
    }

    const runId = Math.floor(Math.random() * 90000) + 10000;
    const emailA = `exp_alice_${runId}@test.com`;
    const emailB = `exp_bob_${runId}@test.com`;
    const emailC = `exp_charlie_${runId}@test.com`;
    const emailDave = `exp_dave_${runId}@test.com`; // Non-member
    const password = 'Password@123';

    console.log('--- Setting up test users & group ---');

    // Register Users
    const resA = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Alice Admin', email: emailA, password, confirmPassword: password },
    });
    const tokenA = resA.body.data.accessToken;
    const userA = resA.body.data.user;

    const resB = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Bob Member', email: emailB, password, confirmPassword: password },
    });
    const tokenB = resB.body.data.accessToken;
    const userB = resB.body.data.user;

    const resC = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Charlie Member', email: emailC, password, confirmPassword: password },
    });
    const tokenC = resC.body.data.accessToken;
    const userC = resC.body.data.user;

    const resDave = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { name: 'Dave NonMember', email: emailDave, password, confirmPassword: password },
    });
    const tokenDave = resDave.body.data.accessToken;
    const userDave = resDave.body.data.user;

    assert(tokenA && tokenB && tokenC && tokenDave, 'User Setup: 4 users registered & authenticated');

    // Create Group with Alice
    const createGroupRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: {
        name: `Goa Trip ${runId}`,
        category: 'Trip',
        description: 'Test group for expense splitting',
        monthlyBudgetPaise: 1000000,
      },
    });
    const group = createGroupRes.body.data.group;
    const groupId = group._id;
    const inviteCode = group.inviteCode;

    // Bob and Charlie join group
    await request({ path: '/api/groups/join', method: 'POST', token: tokenB, body: { inviteCode } });
    await request({ path: '/api/groups/join', method: 'POST', token: tokenC, body: { inviteCode } });

    console.log('\n--- 1. Expense Splitting Unit Engine Tests ---');

    // 1A: Equal Split 3 members with remainder paise
    const dummyGroup = {
      members: [{ user: userA._id }, { user: userB._id }, { user: userC._id }],
    };
    const eqSplits = calculateSplits({
      amountPaise: 100000, // ₹1,000.00
      splitType: 'EQUAL',
      participants: [userA._id, userB._id, userC._id],
      group: dummyGroup,
    });
    const eqSum = eqSplits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(
      eqSplits.length === 3 && eqSum === 100000 && eqSplits.some((s) => s.owedPaise === 33334),
      '1A. Equal Split (₹1,000 / 3 members) distributes remainder paise deterministically with zero loss'
    );

    // 1B: Exact Split
    const exactSplits = calculateSplits({
      amountPaise: 100000,
      splitType: 'EXACT',
      participants: [
        { user: userA._id, owedPaise: 50000 },
        { user: userB._id, owedPaise: 30000 },
        { user: userC._id, owedPaise: 20000 },
      ],
      group: dummyGroup,
    });
    const exactSum = exactSplits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(
      exactSplits.length === 3 && exactSum === 100000,
      '1B. Exact Split (₹500 + ₹300 + ₹200) equals exact expense amount'
    );

    // 1C: Exact Split Mismatch Rejection
    let exactMismatchThrew = false;
    try {
      calculateSplits({
        amountPaise: 100000,
        splitType: 'EXACT',
        participants: [
          { user: userA._id, owedPaise: 50000 },
          { user: userB._id, owedPaise: 30000 },
          { user: userC._id, owedPaise: 10000 }, // sum 90000 !== 100000
        ],
        group: dummyGroup,
      });
    } catch (e) {
      exactMismatchThrew = e.statusCode === 400;
    }
    assert(exactMismatchThrew, '1C. Exact Split mismatch (sum !== amount) throws 400 Bad Request');

    // 1D: Percentage Split with Fractional Residuals
    const pctSplits = calculateSplits({
      amountPaise: 100000,
      splitType: 'PERCENT',
      participants: [
        { user: userA._id, percent: 33.33 },
        { user: userB._id, percent: 33.33 },
        { user: userC._id, percent: 33.34 },
      ],
      group: dummyGroup,
    });
    const pctSum = pctSplits.reduce((acc, s) => acc + s.owedPaise, 0);
    assert(
      pctSplits.length === 3 && pctSum === 100000,
      '1D. Percentage Split (33.33% + 33.33% + 33.34%) allocates integer paise exactly without penny leakage'
    );

    // 1E: Reject Percentage Split not summing to 100%
    let pctInvalidThrew = false;
    try {
      calculateSplits({
        amountPaise: 100000,
        splitType: 'PERCENT',
        participants: [
          { user: userA._id, percent: 50 },
          { user: userB._id, percent: 30 },
          // sum 80 !== 100
        ],
        group: dummyGroup,
      });
    } catch (e) {
      pctInvalidThrew = e.statusCode === 400;
    }
    assert(pctInvalidThrew, '1E. Percentage Split totaling < 100% throws 400 Bad Request');

    console.log('\n--- 2. Expense API Creation & Validation ---');

    // 2A: Create Equal Split Expense via API
    const exp1Res = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Seafood Dinner',
        amountPaise: 90000, // ₹900.00
        category: 'Food & Dining',
        splitType: 'EQUAL',
        participants: [userA._id, userB._id, userC._id],
        notes: 'Delicious dinner by the beach',
      },
    });
    assert(
      exp1Res.status === 201 && exp1Res.body.data.expense.amountPaise === 90000,
      '2A. POST /api/groups/:id/expenses creates equal expense successfully (201)'
    );
    const exp1Id = exp1Res.body.data.expense._id;

    // 2B: Reject expense with negative or floating point amount
    const invalidAmtRes = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Invalid Float Expense',
        amountPaise: 900.5,
        splitType: 'EQUAL',
        participants: [userA._id, userB._id],
      },
    });
    assert(
      invalidAmtRes.status === 400,
      '2B. POST /api/groups/:id/expenses rejects non-integer amount (400)'
    );

    // 2C: Reject non-member participant in split
    const nonMemberSplitRes = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Non member split',
        amountPaise: 50000,
        splitType: 'EQUAL',
        participants: [userA._id, userDave._id], // Dave is not in group
      },
    });
    assert(
      nonMemberSplitRes.status === 400,
      '2C. POST /api/groups/:id/expenses rejects non-member in split (400)'
    );

    // 2D: Reject non-member payer
    const nonMemberPayerRes = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenA,
      body: {
        title: 'Non member payer',
        amountPaise: 50000,
        paidBy: userDave._id,
        splitType: 'EQUAL',
        participants: [userA._id, userB._id],
      },
    });
    assert(
      nonMemberPayerRes.status === 400,
      '2D. POST /api/groups/:id/expenses rejects non-member payer (400)'
    );

    // 2E: Create Second Expense (Bob pays for Bob and Charlie)
    const exp2Res = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: tokenB,
      body: {
        title: 'Scooter Rental',
        amountPaise: 60000, // ₹600.00
        category: 'Travel & Transport',
        splitType: 'EXACT',
        participants: [
          { user: userB._id, owedPaise: 30000 },
          { user: userC._id, owedPaise: 30000 },
        ],
      },
    });
    assert(
      exp2Res.status === 201 && exp2Res.body.data.expense.splits.length === 2,
      '2E. Bob creates second expense with EXACT split (201)'
    );
    const exp2Id = exp2Res.body.data.expense._id;

    console.log('\n--- 3. Expense Retrieval, Filtering & Pagination ---');

    // 3A: List expenses for group
    const listRes = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'GET',
      token: tokenC,
    });
    assert(
      listRes.status === 200 && listRes.body.data.expenses.length === 2,
      '3A. GET /api/groups/:id/expenses lists all active group expenses (200)'
    );

    // 3B: Filter expenses by category
    const filterCatRes = await request({
      path: `/api/groups/${groupId}/expenses?category=${encodeURIComponent('Travel & Transport')}`,
      method: 'GET',
      token: tokenA,
    });
    assert(
      filterCatRes.status === 200 && filterCatRes.body.data.expenses.length === 1,
      '3B. Expense filtering by category returns exact matches'
    );

    // 3C: Search expenses by title
    const searchRes = await request({
      path: `/api/groups/${groupId}/expenses?search=Dinner`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      searchRes.status === 200 && searchRes.body.data.expenses[0].title === 'Seafood Dinner',
      '3C. Expense title search returns correct match'
    );

    // 3D: Get individual expense details
    const getSingleRes = await request({
      path: `/api/groups/${groupId}/expenses/${exp1Id}`,
      method: 'GET',
      token: tokenA,
    });
    assert(
      getSingleRes.status === 200 && getSingleRes.body.data.expense.title === 'Seafood Dinner',
      '3D. GET /api/groups/:id/expenses/:id returns populated expense details (200)'
    );

    // 3E: Non-member cannot access group expenses
    const nonMemberGetRes = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'GET',
      token: tokenDave,
    });
    assert(
      nonMemberGetRes.status === 403,
      '3E. Non-member blocked from group expenses with 403 Forbidden'
    );

    console.log('\n--- 4. Expense Update & Deletion ---');

    // 4A: Update expense
    const updateRes = await request({
      path: `/api/groups/${groupId}/expenses/${exp1Id}`,
      method: 'PATCH',
      token: tokenA,
      body: {
        title: 'Seafood Dinner Buffet',
        notes: 'Includes drinks & desserts',
      },
    });
    assert(
      updateRes.status === 200 && updateRes.body.data.expense.title === 'Seafood Dinner Buffet',
      '4A. PATCH /api/groups/:id/expenses/:id updates expense details (200)'
    );

    // 4B: Non-payer/non-admin member cannot update expense
    const unauthUpdateRes = await request({
      path: `/api/groups/${groupId}/expenses/${exp2Id}`,
      method: 'PATCH',
      token: tokenC, // Charlie didn't pay for exp2 and isn't admin
      body: { title: 'Hacked Title' },
    });
    assert(
      unauthUpdateRes.status === 403,
      '4B. Regular non-payer member blocked from updating expense (403)'
    );

    console.log('\n--- 5. Balance Calculations & Zero-Sum Invariant ---');

    // 5A: Get group balances
    // State so far:
    // Exp 1: Alice paid 90,000 for Alice, Bob, Charlie (30,000 each)
    //   Alice net: +60,000
    //   Bob net:   -30,000
    //   Charlie net: -30,000
    // Exp 2: Bob paid 60,000 for Bob and Charlie (30,000 each)
    //   Bob: +60,000 paid, -30,000 owed -> net +30,000
    //   Charlie: 0 paid, -30,000 owed -> net -30,000
    // Combined Net Balances:
    //   Alice:   +60,000 - 0 = +60,000 (Creditor)
    //   Bob:     -30,000 + 30,000 = 0 (Settled)
    //   Charlie: -30,000 - 30,000 = -60,000 (Debtor)
    // Sum = +60,000 + 0 + (-60,000) = 0!
    const balanceRes = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: tokenA,
    });
    assert(balanceRes.status === 200, '5A. GET /api/groups/:id/balances returns balance state (200)');

    const balances = balanceRes.body.data.balances;
    const aliceBal = balances.find((b) => b.user._id === userA._id);
    const bobBal = balances.find((b) => b.user._id === userB._id);
    const charlieBal = balances.find((b) => b.user._id === userC._id);

    assert(
      aliceBal.netBalancePaise === 60000 &&
      bobBal.netBalancePaise === 0 &&
      charlieBal.netBalancePaise === -60000,
      '5B. Member balances match exact mathematical calculation (+₹600, ₹0, -₹600)'
    );

    const netSum = balances.reduce((acc, b) => acc + b.netBalancePaise, 0);
    assert(netSum === 0, '5C. Zero-Sum Invariant: Sum of all member balances is EXACTLY 0 paise');

    // 5D: Individual member balance
    const meBalRes = await request({
      path: `/api/groups/${groupId}/balances/me`,
      method: 'GET',
      token: tokenC,
    });
    assert(
      meBalRes.status === 200 && meBalRes.body.data.memberBalance.netBalancePaise === -60000,
      '5D. GET /api/groups/:id/balances/me returns authenticated member balance'
    );

    console.log('\n--- 6. Debt Simplification Engine ---');

    // 6A: Simplified debts check
    // Charlie owes 60,000; Alice is owed 60,000.
    // Minimum transaction: Charlie pays Alice 60,000.
    const simplified = balanceRes.body.data.simplifiedDebts;
    assert(
      simplified.length === 1 &&
      simplified[0].from._id === userC._id &&
      simplified[0].to._id === userA._id &&
      simplified[0].amountPaise === 60000,
      '6A. Debt simplification generates minimum optimal payment (Charlie -> Alice ₹600)'
    );

    // 6B: Verify no zero-value or self payments in simplification
    const noInvalidDebts = simplified.every((d) => d.amountPaise > 0 && d.from._id !== d.to._id);
    assert(noInvalidDebts, '6B. Debt simplification contains zero-value transactions and no self-payments');

    console.log('\n--- 7. Settlements Management & Reversal ---');

    // 7A: Record settlement (Charlie pays Alice 40,000 paise / ₹400)
    const settleRes = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'POST',
      token: tokenC,
      body: {
        payeeId: userA._id,
        amountPaise: 40000,
        paymentMethod: 'UPI',
        notes: 'Partial settlement via GPay',
      },
    });
    assert(
      settleRes.status === 201 && settleRes.body.data.settlement.amountPaise === 40000,
      '7A. POST /api/groups/:id/settlements records settlement successfully (201)'
    );
    const settleId = settleRes.body.data.settlement._id;

    // 7B: Verify updated balances after settlement
    // Alice was +60,000, received 40,000 -> remaining credit +20,000
    // Charlie was -60,000, paid 40,000 -> remaining debt -20,000
    const balanceAfterSettleRes = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: tokenA,
    });
    const balancesAfter = balanceAfterSettleRes.body.data.balances;
    const aliceAfter = balancesAfter.find((b) => b.user._id === userA._id);
    const charlieAfter = balancesAfter.find((b) => b.user._id === userC._id);

    assert(
      aliceAfter.netBalancePaise === 20000 && charlieAfter.netBalancePaise === -20000,
      '7B. Outstanding balances correctly reduced after partial settlement (+₹200 and -₹200)'
    );

    // 7C: Reject settlement with same payer and payee
    const selfSettleRes = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'POST',
      token: tokenA,
      body: {
        payeeId: userA._id, // same as payer
        amountPaise: 10000,
      },
    });
    assert(
      selfSettleRes.status === 400,
      '7C. Reject settlement between the same user (400)'
    );

    // 7D: Reject settlement with non-member
    const nonMemberSettleRes = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'POST',
      token: tokenA,
      body: {
        payeeId: userDave._id,
        amountPaise: 10000,
      },
    });
    assert(
      nonMemberSettleRes.status === 400,
      '7D. Reject settlement involving non-member (400)'
    );

    // 7E: List group settlements
    const listSettleRes = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      listSettleRes.status === 200 && listSettleRes.body.data.settlements.length === 1,
      '7E. GET /api/groups/:id/settlements lists active settlements (200)'
    );

    // 7F: Reverse settlement (Audit-preserving reversal)
    const reverseRes = await request({
      path: `/api/groups/${groupId}/settlements/${settleId}/reverse`,
      method: 'POST',
      token: tokenA,
      body: { reason: 'Incorrect UPI reference ID entered' },
    });
    assert(
      reverseRes.status === 200 && reverseRes.body.data.settlement.isReversed === true,
      '7F. POST /api/groups/:id/settlements/:id/reverse reverses settlement safely (200)'
    );

    // 7G: Verify balances restored after settlement reversal
    const balanceAfterReversalRes = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: tokenA,
    });
    const balancesRev = balanceAfterReversalRes.body.data.balances;
    const aliceRev = balancesRev.find((b) => b.user._id === userA._id);
    const charlieRev = balancesRev.find((b) => b.user._id === userC._id);

    assert(
      aliceRev.netBalancePaise === 60000 && charlieRev.netBalancePaise === -60000,
      '7G. Balances restored to original amounts (+₹600 and -₹600) upon settlement reversal'
    );

    console.log('\n--- 8. Activity Log Audit Trail ---');

    // 8A: Check activity logs for logged events
    const logsRes = await request({
      path: `/api/groups/${groupId}/activity`,
      method: 'GET',
      token: tokenA,
    });
    const logs = logsRes.body.data.logs;
    const actions = logs.map((l) => l.action);

    assert(
      actions.includes('EXPENSE_CREATED') &&
      actions.includes('EXPENSE_UPDATED') &&
      actions.includes('SETTLEMENT_RECORDED') &&
      actions.includes('SETTLEMENT_REVERSED'),
      '8A. Activity audit trail captured all expense & settlement actions'
    );

    console.log('\n--- 9. Soft-Delete Expense & Recalculate ---');

    // 9A: Soft-delete expense 2
    const delExpRes = await request({
      path: `/api/groups/${groupId}/expenses/${exp2Id}`,
      method: 'DELETE',
      token: tokenB, // Bob paid for exp2
    });
    assert(delExpRes.status === 200, '9A. DELETE /api/groups/:id/expenses/:id soft-deletes expense (200)');

    // 9B: Verify balances after soft-delete
    // Only Exp 1 remains: Alice +60,000, Bob -30,000, Charlie -30,000
    const balanceAfterDel = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: tokenA,
    });
    const bDel = balanceAfterDel.body.data.balances;
    const aD = bDel.find((b) => b.user._id === userA._id);
    const bD = bDel.find((b) => b.user._id === userB._id);
    const cD = bDel.find((b) => b.user._id === userC._id);

    assert(
      aD.netBalancePaise === 60000 &&
      bD.netBalancePaise === -30000 &&
      cD.netBalancePaise === -30000,
      '9B. Group balances accurately exclude deleted expense (+₹600, -₹300, -₹300)'
    );

    console.log('\n=============================================================');
    console.log(`📊 Step 9A Test Results: ${passed} Passed, ${failed} Failed`);
    console.log('=============================================================\n');

    // Clean up test data
    await Promise.all([
      User.deleteMany({ email: { $in: [emailA, emailB, emailC, emailDave] } }),
      Group.findByIdAndDelete(groupId),
      Expense.deleteMany({ groupId }),
      Settlement.deleteMany({ groupId }),
      ActivityLog.deleteMany({ groupId }),
    ]);

    if (serverInstance) {
      serverInstance.close();
    }

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Test suite execution error:', err);
    if (serverInstance) serverInstance.close();
    process.exit(1);
  }
}

runStep9ATests();
