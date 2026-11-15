import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import User from './src/models/User.js';
import Group from './src/models/Group.js';
import Expense from './src/models/Expense.js';
import Settlement from './src/models/Settlement.js';
import PersonalTransaction from './src/models/PersonalTransaction.js';
import PersonalBudget from './src/models/PersonalBudget.js';
import ActivityLog from './src/models/ActivityLog.js';
import connectDB from './src/config/db.js';
import app from './server.js';

let TARGET_PORT = 5000;

const checkPortRunning = (port) => {
  return new Promise((resolve) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, path: '/api/health', method: 'GET', timeout: 2000 },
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

const request = ({ path, method = 'GET', body = null, token = null }) => {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const headers = { 'Content-Type': 'application/json' };
    if (postData) headers['Content-Length'] = Buffer.byteLength(postData);
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const req = http.request(
      { hostname: '127.0.0.1', port: TARGET_PORT, path, method, headers },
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

async function runDemoTest() {
  console.log('\n========================================================================');
  console.log('🚀 Running Comprehensive SettleFlow Verification for Demo Users');
  console.log('========================================================================\n');

  let server = null;
  const is5000Running = await checkPortRunning(5000);
  if (is5000Running) {
    console.log('📡 Connected to live SettleFlow server running on port 5000.');
    TARGET_PORT = 5000;
  } else {
    TARGET_PORT = 5099;
    console.log(`📡 Port 5000 not active. Starting server on test port ${TARGET_PORT}...`);
    await connectDB();
    server = app.listen(TARGET_PORT);
    await new Promise((r) => setTimeout(r, 1000));
  }

  let passed = 0;
  let failed = 0;

  const assert = (condition, name, details = '') => {
    if (condition) {
      console.log(`✅ [PASS] ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${name} ${details ? '- ' + JSON.stringify(details) : ''}`);
      failed++;
    }
  };

  try {
    const users = [
      { email: 'demo1@gmail.com', name: 'Demo One', password: 'Test@123' },
      { email: 'demo2@gmail.com', name: 'Demo Two', password: 'Test@123' },
      { email: 'demo3@gmail.com', name: 'Demo Three', password: 'Test@123' },
    ];

    const authData = [];

    console.log('\n--- 1. AUTHENTICATION & REGISTRATION ---');
    for (const u of users) {
      // Try registering
      let regRes = await request({
        path: '/api/auth/register',
        method: 'POST',
        body: {
          name: u.name,
          email: u.email,
          password: u.password,
          confirmPassword: u.password,
        },
      });

      let token = '';
      let userObj = null;

      if (regRes.status === 201) {
        assert(true, `Registered user ${u.email}`);
        token = regRes.body.data.accessToken;
        userObj = regRes.body.data.user;
      } else if (regRes.status === 409) {
        console.log(`ℹ️ User ${u.email} already exists, logging in...`);
        const loginRes = await request({
          path: '/api/auth/login',
          method: 'POST',
          body: { email: u.email, password: u.password },
        });

        if (loginRes.status === 200) {
          assert(true, `Logged in existing user ${u.email}`);
          token = loginRes.body.data.accessToken;
          userObj = loginRes.body.data.user;
        } else {
          // Reset password directly if old password was different
          const existing = await User.findOne({ email: u.email });
          existing.password = u.password;
          await existing.save();
          const retryLogin = await request({
            path: '/api/auth/login',
            method: 'POST',
            body: { email: u.email, password: u.password },
          });
          assert(retryLogin.status === 200, `Reset and logged in ${u.email}`);
          token = retryLogin.body.data.accessToken;
          userObj = retryLogin.body.data.user;
        }
      } else {
        assert(false, `Register ${u.email}`, regRes.body);
      }

      authData.push({ ...u, token, id: userObj._id || userObj.id });
    }

    const [u1, u2, u3] = authData;

    console.log('\n--- 2. PERSONAL FINANCE (INCOME, EXPENSES, BUDGETS) ---');
    // U1 adds income
    const incRes1 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u1.token,
      body: {
        title: 'Monthly Salary',
        amountPaise: 5000000, // ₹50,000.00
        type: 'INCOME',
        category: 'Salary',
        date: new Date().toISOString(),
      },
    });
    assert(incRes1.status === 201, 'User 1: Add Personal Income (₹50,000)');

    // U1 adds expense
    const expRes1 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u1.token,
      body: {
        title: 'Supermarket Groceries',
        amountPaise: 250000, // ₹2,500.00
        type: 'EXPENSE',
        category: 'Food & Dining',
        date: new Date().toISOString(),
      },
    });
    assert(expRes1.status === 201, 'User 1: Add Personal Expense (₹2,500)');

    // U2 adds income & expense
    const incRes2 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u2.token,
      body: {
        title: 'Freelance Project',
        amountPaise: 2000000, // ₹20,000.00
        type: 'INCOME',
        category: 'Other Income',
        date: new Date().toISOString(),
      },
    });
    assert(incRes2.status === 201, 'User 2: Add Personal Income (₹20,000)');

    const expRes2 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u2.token,
      body: {
        title: 'Electric Bill',
        amountPaise: 180000, // ₹1,800.00
        type: 'EXPENSE',
        category: 'Bills & Utilities',
        date: new Date().toISOString(),
      },
    });
    assert(expRes2.status === 201, 'User 2: Add Personal Expense (₹1,800)');

    // U3 adds income & expense
    const incRes3 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u3.token,
      body: {
        title: 'Consulting Fee',
        amountPaise: 1500000, // ₹15,000.00
        type: 'INCOME',
        category: 'Other Income',
        date: new Date().toISOString(),
      },
    });
    assert(incRes3.status === 201, 'User 3: Add Personal Income (₹15,000)');

    const expRes3 = await request({
      path: '/api/personal/transactions',
      method: 'POST',
      token: u3.token,
      body: {
        title: 'Coffee & Books',
        amountPaise: 65000, // ₹650.00
        type: 'EXPENSE',
        category: 'Entertainment',
        date: new Date().toISOString(),
      },
    });
    assert(expRes3.status === 201, 'User 3: Add Personal Expense (₹650)');

    // Check U1 personal transactions list
    const listRes1 = await request({
      path: '/api/personal/transactions?page=1&limit=10',
      method: 'GET',
      token: u1.token,
    });
    assert(
      listRes1.status === 200 && listRes1.body.data.transactions.length >= 2,
      'User 1: Retrieve transactions list'
    );

    // Check personal analytics
    const curYear = new Date().getFullYear();
    const curMonth = new Date().getMonth() + 1;
    const analyticsRes = await request({
      path: `/api/personal/analytics/monthly?year=${curYear}&month=${curMonth}`,
      method: 'GET',
      token: u1.token,
    });
    assert(
      analyticsRes.status === 200 && analyticsRes.body.data.totalIncomePaise >= 5000000,
      'User 1: Monthly Analytics computed successfully'
    );

    console.log('\n--- 3. GROUP CREATION & MULTI-USER JOIN VIA INVITE CODE ---');
    // User 1 creates group "Trip"
    const createGroupRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: u1.token,
      body: {
        name: 'Trip',
        description: 'Goa Holiday Trip with Friends',
        category: 'Trip',
        monthlyBudgetPaise: 3000000, // ₹30,000.00
      },
    });
    assert(createGroupRes.status === 201, 'User 1: Create Group "Trip"');

    const group = createGroupRes.body.data.group;
    const groupId = group._id;
    const inviteCode = group.inviteCode;
    console.log(`🏷️ Group created! ID: ${groupId}, Invite Code: "${inviteCode}"`);
    assert(
      typeof inviteCode === 'string' && inviteCode.length === 8,
      'Group invite code is 8 characters long'
    );

    // Test preview with exact code
    const previewRes2 = await request({
      path: `/api/groups/join/${inviteCode}`,
      method: 'GET',
      token: u2.token,
    });
    assert(previewRes2.status === 200, `User 2: Preview group by invite code "${inviteCode}"`);
    assert(previewRes2.body.data.group.name === 'Trip', 'Preview matches group name "Trip"');

    // Test join for User 2
    const joinRes2 = await request({
      path: '/api/groups/join',
      method: 'POST',
      token: u2.token,
      body: { inviteCode },
    });
    assert(joinRes2.status === 200, `User 2: Join group via invite code "${inviteCode}"`);

    // Test preview with lowercase code (case-insensitivity test!)
    const lowercaseCode = inviteCode.toLowerCase();
    const previewRes3 = await request({
      path: `/api/groups/join/${lowercaseCode}`,
      method: 'GET',
      token: u3.token,
    });
    assert(
      previewRes3.status === 200,
      `User 3: Preview group with lowercase code "${lowercaseCode}" (case-insensitive)`
    );

    // Test join for User 3 with lowercase code
    const joinRes3 = await request({
      path: '/api/groups/join',
      method: 'POST',
      token: u3.token,
      body: { inviteCode: lowercaseCode },
    });
    assert(
      joinRes3.status === 200,
      `User 3: Join group via lowercase code "${lowercaseCode}" (case-insensitive)`
    );

    // Verify all 3 members are in the group
    const membersRes = await request({
      path: `/api/groups/${groupId}/members`,
      method: 'GET',
      token: u1.token,
    });
    assert(membersRes.status === 200, 'Retrieve group members');
    const memberCount = membersRes.body.data.members.length;
    assert(memberCount === 3, `Group has 3 members joined (found ${memberCount})`);

    // Test duplicate join prevention
    const dupJoinRes = await request({
      path: '/api/groups/join',
      method: 'POST',
      token: u2.token,
      body: { inviteCode },
    });
    assert(dupJoinRes.status === 409, 'Duplicate join rejected with 409 Conflict');

    console.log('\n--- 4. INDIVIDUAL GROUP EXPENSES (EACH USER ADDS EXPENSES) ---');
    // Expense 1: User 1 pays ₹9,000 for "Flight Tickets", split equally among U1, U2, U3
    const exp1 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: u1.token,
      body: {
        title: 'Flight Tickets',
        amountPaise: 900000, // ₹9,000.00
        category: 'Travel & Transport',
        splitType: 'EQUAL',
        paidBy: u1.id,
        participants: [u1.id, u2.id, u3.id],
        notes: 'Round-trip flight booking',
      },
    });
    assert(exp1.status === 201, 'User 1: Adds expense "Flight Tickets" (₹9,000 paid by U1)');

    // Expense 2: User 2 pays ₹6,000 for "Hotel Booking", split equally among U1, U2, U3
    const exp2 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: u2.token,
      body: {
        title: 'Hotel Villa Booking',
        amountPaise: 600000, // ₹6,000.00
        category: 'Rent & Stay',
        splitType: 'EQUAL',
        paidBy: u2.id,
        participants: [u1.id, u2.id, u3.id],
        notes: '3-night stay at villa',
      },
    });
    assert(exp2.status === 201, 'User 2: Adds expense "Hotel Villa Booking" (₹6,000 paid by U2)');

    // Expense 3: User 3 pays ₹3,000 for "Dinner & Drinks", split equally among U1, U2, U3
    const exp3 = await request({
      path: `/api/groups/${groupId}/expenses`,
      method: 'POST',
      token: u3.token,
      body: {
        title: 'Beachside Dinner & Drinks',
        amountPaise: 300000, // ₹3,000.00
        category: 'Food & Dining',
        splitType: 'EQUAL',
        paidBy: u3.id,
        participants: [u1.id, u2.id, u3.id],
        notes: 'Dinner at fisherman cove',
      },
    });
    assert(exp3.status === 201, 'User 3: Adds expense "Beachside Dinner & Drinks" (₹3,000 paid by U3)');

    console.log('\n--- 5. BALANCES & DEBT SIMPLIFICATION ---');
    // Total spent: 9000 + 6000 + 3000 = 18000
    // Each person share: 6000
    // U1 paid 9000, owes 6000 => net balance: +3000
    // U2 paid 6000, owes 6000 => net balance: 0
    // U3 paid 3000, owes 6000 => net balance: -3000
    const balanceRes = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: u1.token,
    });
    assert(balanceRes.status === 200, 'Retrieve group balances');

    const balances = balanceRes.body.data.balances;
    const u1Bal = balances.find((b) => (b.user?._id || b.user) === u1.id);
    const u2Bal = balances.find((b) => (b.user?._id || b.user) === u2.id);
    const u3Bal = balances.find((b) => (b.user?._id || b.user) === u3.id);

    console.log(`💰 Balances: U1 = ₹${u1Bal?.netBalancePaise / 100}, U2 = ₹${u2Bal?.netBalancePaise / 100}, U3 = ₹${u3Bal?.netBalancePaise / 100}`);

    assert(u1Bal?.netBalancePaise === 300000, 'User 1 net balance is +₹3,000 (creditor)');
    assert(u2Bal?.netBalancePaise === 0, 'User 2 net balance is ₹0 (settled)');
    assert(u3Bal?.netBalancePaise === -300000, 'User 3 net balance is -₹3,000 (debtor)');

    const simplifiedDebts = balanceRes.body.data.simplifiedDebts;
    console.log('📊 Simplified Debts:', simplifiedDebts);
    assert(simplifiedDebts.length === 1, 'Simplified debts reduced to exactly 1 transaction');
    assert(
      (simplifiedDebts[0].from?._id || simplifiedDebts[0].from) === u3.id &&
      (simplifiedDebts[0].to?._id || simplifiedDebts[0].to) === u1.id &&
      simplifiedDebts[0].amountPaise === 300000,
      'User 3 owes User 1 exactly ₹3,000'
    );

    console.log('\n--- 6. SETTLEMENT ---');
    // User 3 pays User 1 ₹3,000
    const settleRes = await request({
      path: `/api/groups/${groupId}/settlements`,
      method: 'POST',
      token: u3.token,
      body: {
        payerId: u3.id,
        payeeId: u1.id,
        amountPaise: 300000, // ₹3,000.00
        paymentMethod: 'UPI',
        notes: 'Settled via UPI',
      },
    });
    assert(settleRes.status === 201, 'User 3 settles ₹3,000 with User 1 via UPI');

    // Verify all balances are now 0
    const balanceAfterSettle = await request({
      path: `/api/groups/${groupId}/balances`,
      method: 'GET',
      token: u1.token,
    });
    const afterDebts = balanceAfterSettle.body.data.simplifiedDebts;
    assert(afterDebts.length === 0, 'All group debts are completely settled (0 debts remaining)');

    console.log('\n--- 7. ACTIVITY LOGS AUDIT ---');
    const actRes = await request({
      path: `/api/groups/${groupId}/activity`,
      method: 'GET',
      token: u1.token,
    });
    console.log('Activity response:', actRes.status, actRes.body);
    assert(actRes.status === 200, 'Retrieve group activity audit logs', actRes.body);
    const logs = actRes.body?.data?.logs || [];
    console.log(`📜 Activity log count: ${logs.length}`);
    const actions = logs.map((l) => l.action);
    assert(actions.includes('GROUP_CREATED'), 'Activity includes GROUP_CREATED');
    assert(actions.includes('MEMBER_JOINED'), 'Activity includes MEMBER_JOINED');
    assert(actions.includes('EXPENSE_CREATED'), 'Activity includes EXPENSE_CREATED');
    assert(actions.includes('SETTLEMENT_RECORDED'), 'Activity includes SETTLEMENT_RECORDED');

  } catch (err) {
    console.error('💥 Unexpected error during test run:', err);
    failed++;
  } finally {
    if (server) server.close();
    if (mongoose.connection.readyState === 1) await mongoose.connection.close();
  }

  console.log('\n========================================================================');
  console.log(`🏁 TEST RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log('========================================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runDemoTest();
