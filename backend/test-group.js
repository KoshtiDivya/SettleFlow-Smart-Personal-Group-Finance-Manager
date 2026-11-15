import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config(); // fallback
import http from 'http';
import mongoose from 'mongoose';
import User from './src/models/User.js';
import Group from './src/models/Group.js';
import ActivityLog from './src/models/ActivityLog.js';
import connectDB from './src/config/db.js';
import app from './server.js';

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

async function runGroupTests() {
  console.log('\n=============================================================');
  console.log('🧪 SettleFlow Step 7: Group Management Backend Test Suite');
  console.log('=============================================================\n');

  let serverInstance = null;
  const isRunning = await checkServerRunning();
  if (!isRunning) {
    console.log('📡 Starting backend server for testing...');
    await connectDB();
    serverInstance = app.listen(PORT);
    // Give it 1 second to bind
    await new Promise((r) => setTimeout(r, 1000));
  } else {
    console.log(`📡 Connecting to already running server on port ${PORT}...`);
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
  }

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

  const timestamp = Date.now();
  const userAEmail = `group_admin_${timestamp}@test.io`;
  const userBEmail = `group_member_${timestamp}@test.io`;
  const userCEmail = `group_outsider_${timestamp}@test.io`;
  const userDEmail = `group_temp_${timestamp}@test.io`;
  const password = 'Password123!';

  let tokenA = '';
  let tokenB = '';
  let tokenC = '';
  let tokenD = '';

  let userAId = '';
  let userBId = '';
  let userCId = '';
  let userDId = '';

  let testGroupId = '';
  let testInviteCode = '';

  try {
    // --- Setup: Register test users ---
    console.log('--- Setting up test users ---');
    const registerUser = async (name, email) => {
      const res = await request({
        path: '/api/auth/register',
        method: 'POST',
        body: { name, email, password, confirmPassword: password },
      });
      return {
        token: res.body?.data?.accessToken,
        id: res.body?.data?.user?._id,
      };
    };

    const userA = await registerUser('Admin Alice', userAEmail);
    tokenA = userA.token;
    userAId = userA.id;

    const userB = await registerUser('Member Bob', userBEmail);
    tokenB = userB.token;
    userBId = userB.id;

    const userC = await registerUser('Outsider Charlie', userCEmail);
    tokenC = userC.token;
    userCId = userC.id;

    const userD = await registerUser('Temp Dave', userDEmail);
    tokenD = userD.token;
    userDId = userD.id;

    assert(tokenA && tokenB && tokenC, 'User Setup: 3 test users registered & authenticated');

    // --- Test 1: Create Group ---
    console.log('\n--- 1. Group Creation ---');
    const createRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: {
        name: 'Goa Summer Trip 2026',
        description: 'Annual college reunion trip to Goa',
        category: 'Trip',
        monthlyBudgetPaise: 5000000, // ₹50,000.00
      },
    });

    assert(
      createRes.status === 201 && createRes.body?.data?.group?._id,
      'POST /api/groups creates group successfully (201)',
      JSON.stringify(createRes.body)
    );

    const groupData = createRes.body?.data?.group;
    testGroupId = groupData?._id;
    testInviteCode = groupData?.inviteCode;

    assert(
      groupData?.members?.length === 1 &&
        groupData?.members[0]?.role === 'admin' &&
        (groupData?.members[0]?.user?._id || groupData?.members[0]?.user).toString() === userAId,
      'Creator is automatically added as group admin'
    );

    assert(
      testInviteCode && testInviteCode.length === 8,
      'Unique 8-character invitation code generated'
    );

    // --- Test 2: Validation Errors on Creation ---
    console.log('\n--- 2. Validation Errors on Group Creation ---');
    const shortNameRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: { name: 'A' }, // min length 2
    });
    assert(
      shortNameRes.status === 400,
      'POST /api/groups rejects name shorter than 2 characters (400)'
    );

    const invalidCategoryRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: { name: 'Valid Name', category: 'InvalidCategory' },
    });
    assert(
      invalidCategoryRes.status === 400,
      'POST /api/groups rejects invalid category (400)'
    );

    const negativeBudgetRes = await request({
      path: '/api/groups',
      method: 'POST',
      token: tokenA,
      body: { name: 'Valid Name', monthlyBudgetPaise: -500 },
    });
    assert(
      negativeBudgetRes.status === 400,
      'POST /api/groups rejects negative budget (400)'
    );

    // --- Test 3: Get All Groups for Authenticated User ---
    console.log('\n--- 3. Group Listing & Isolation ---');
    const listResA = await request({
      path: '/api/groups',
      method: 'GET',
      token: tokenA,
    });
    assert(
      listResA.status === 200 &&
        listResA.body?.data?.groups?.some((g) => g._id === testGroupId),
      'GET /api/groups returns creator group in list (200)'
    );

    const listResC = await request({
      path: '/api/groups',
      method: 'GET',
      token: tokenC,
    });
    assert(
      listResC.status === 200 &&
        !listResC.body?.data?.groups?.some((g) => g._id === testGroupId),
      'Data Isolation: Non-member does not see group in list'
    );

    // --- Test 4: Get Group Details by ID ---
    console.log('\n--- 4. Group Details & Authorization ---');
    const detailsRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'GET',
      token: tokenA,
    });
    assert(
      detailsRes.status === 200 &&
        detailsRes.body?.data?.group?.name === 'Goa Summer Trip 2026' &&
        detailsRes.body?.data?.userRole === 'admin',
      'GET /api/groups/:id returns group details and role for member (200)'
    );

    const invalidIdRes = await request({
      path: '/api/groups/not-a-valid-id',
      method: 'GET',
      token: tokenA,
    });
    assert(
      invalidIdRes.status === 400,
      'GET /api/groups/:id rejects invalid ObjectId format (400)'
    );

    const nonExistentId = new mongoose.Types.ObjectId();
    const notFoundRes = await request({
      path: `/api/groups/${nonExistentId}`,
      method: 'GET',
      token: tokenA,
    });
    assert(
      notFoundRes.status === 404,
      'GET /api/groups/:id returns 404 for non-existent group'
    );

    // --- Test 5: Cross-Group Access Prevention ---
    console.log('\n--- 5. Cross-Group Unauthorized Access ---');
    const crossGroupRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'GET',
      token: tokenC, // User C is not a member
    });
    assert(
      crossGroupRes.status === 403,
      'Cross-Group Security: Non-member blocked with 403 Forbidden'
    );

    // --- Test 6: Invitation Preview ---
    console.log('\n--- 6. Group Invitation Preview ---');
    const previewRes = await request({
      path: `/api/groups/join/${testInviteCode}`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      previewRes.status === 200 &&
        previewRes.body?.data?.group?.name === 'Goa Summer Trip 2026',
      'GET /api/groups/join/:inviteCode returns group preview (200)'
    );

    const invalidPreviewRes = await request({
      path: '/api/groups/join/INVALID9',
      method: 'GET',
      token: tokenB,
    });
    assert(
      invalidPreviewRes.status === 404,
      'GET /api/groups/join/:inviteCode returns 404 for non-existent code'
    );

    // --- Test 7: Join Group via Invitation Code ---
    console.log('\n--- 7. Joining Group ---');
    const joinRes = await request({
      path: '/api/groups/join',
      method: 'POST',
      token: tokenB,
      body: { inviteCode: testInviteCode },
    });
    assert(
      joinRes.status === 200 &&
        joinRes.body?.data?.group?.members?.some(
          (m) => (m.user?._id || m.user).toString() === userBId
        ),
      'POST /api/groups/join allows user to join with valid invite code (200)'
    );

    // --- Test 8: Prevent Duplicate Membership ---
    console.log('\n--- 8. Prevent Duplicate Membership ---');
    const dupJoinRes = await request({
      path: '/api/groups/join',
      method: 'POST',
      token: tokenB, // Already joined
      body: { inviteCode: testInviteCode },
    });
    assert(
      dupJoinRes.status === 409,
      'Duplicate Prevention: Joining same group again returns 409 Conflict'
    );

    // --- Test 9: Update Group Settings (Admin vs Non-Admin) ---
    console.log('\n--- 9. Update Group Settings & Permissions ---');
    const memberUpdateRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'PATCH',
      token: tokenB, // Member, NOT admin
      body: { name: 'Hacked by Bob' },
    });
    assert(
      memberUpdateRes.status === 403,
      'Non-admin member blocked from updating group settings (403)'
    );

    const adminUpdateRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'PATCH',
      token: tokenA, // Admin
      body: {
        name: 'Goa Summer Trip 2026 - Confirmed',
        monthlyBudgetPaise: 7500000,
      },
    });
    assert(
      adminUpdateRes.status === 200 &&
        adminUpdateRes.body?.data?.group?.name === 'Goa Summer Trip 2026 - Confirmed' &&
        adminUpdateRes.body?.data?.group?.monthlyBudgetPaise === 7500000,
      'Admin updates group name and budget successfully (200)'
    );

    // --- Test 10: Regenerate Invite Code ---
    console.log('\n--- 10. Regenerate Invitation Code ---');
    const memberRegenRes = await request({
      path: `/api/groups/${testGroupId}/invite/regenerate`,
      method: 'POST',
      token: tokenB, // Member
    });
    assert(
      memberRegenRes.status === 403,
      'Non-admin member blocked from regenerating invite code (403)'
    );

    const adminRegenRes = await request({
      path: `/api/groups/${testGroupId}/invite/regenerate`,
      method: 'POST',
      token: tokenA, // Admin
    });
    const newInviteCode = adminRegenRes.body?.data?.inviteCode;
    assert(
      adminRegenRes.status === 200 && newInviteCode && newInviteCode !== testInviteCode,
      'Admin regenerates new unique invite code successfully (200)'
    );

    const oldCodePreviewRes = await request({
      path: `/api/groups/join/${testInviteCode}`,
      method: 'GET',
      token: tokenC,
    });
    assert(
      oldCodePreviewRes.status === 404,
      'Old invitation code is invalidated after regeneration (404)'
    );

    // --- Test 11: Member Management & Role Changes ---
    console.log('\n--- 11. Member Management & Role Changes ---');
    const membersRes = await request({
      path: `/api/groups/${testGroupId}/members`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      membersRes.status === 200 && membersRes.body?.data?.members?.length === 2,
      'GET /api/groups/:id/members lists all active members (200)'
    );

    // Promote Bob to Admin
    const promoteRes = await request({
      path: `/api/groups/${testGroupId}/members/${userBId}/role`,
      method: 'PATCH',
      token: tokenA,
      body: { role: 'admin' },
    });
    assert(
      promoteRes.status === 200 && promoteRes.body?.data?.newRole === 'admin',
      'Admin promotes member to admin role (200)'
    );

    // Demote Bob back to member
    const demoteRes = await request({
      path: `/api/groups/${testGroupId}/members/${userBId}/role`,
      method: 'PATCH',
      token: tokenA,
      body: { role: 'member' },
    });
    assert(
      demoteRes.status === 200 && demoteRes.body?.data?.newRole === 'member',
      'Admin demotes member back to regular role (200)'
    );

    // Last Admin Protection: Alice is the only admin, cannot demote Alice
    const lastAdminDemoteRes = await request({
      path: `/api/groups/${testGroupId}/members/${userAId}/role`,
      method: 'PATCH',
      token: tokenA,
      body: { role: 'member' },
    });
    assert(
      lastAdminDemoteRes.status === 400,
      'Last Admin Protection: Cannot demote the only administrator (400)'
    );

    // --- Test 12: Admin Transfer ---
    console.log('\n--- 12. Ownership & Admin Transfer ---');
    const transferRes = await request({
      path: `/api/groups/${testGroupId}/transfer-ownership`,
      method: 'POST',
      token: tokenA,
      body: { newOwnerId: userBId },
    });
    assert(
      transferRes.status === 200 &&
        transferRes.body?.data?.group?.createdBy?._id === userBId,
      'POST /api/groups/:id/transfer-ownership transfers ownership to Bob (200)'
    );

    // Verify Bob is now an Admin
    const bobDetailsRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      bobDetailsRes.body?.data?.userRole === 'admin',
      'New owner Bob holds admin role'
    );

    // --- Test 13: Member Removal ---
    console.log('\n--- 13. Member Removal ---');
    // Have Dave join using the new invite code
    await request({
      path: '/api/groups/join',
      method: 'POST',
      token: tokenD,
      body: { inviteCode: newInviteCode },
    });

    // Bob (admin) removes Dave
    const removeRes = await request({
      path: `/api/groups/${testGroupId}/members/${userDId}`,
      method: 'DELETE',
      token: tokenB,
    });
    assert(
      removeRes.status === 200,
      'Admin removes member Dave from group (200)'
    );

    // Dave cannot access group anymore
    const daveAccessRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'GET',
      token: tokenD,
    });
    assert(
      daveAccessRes.status === 403,
      'Removed member cannot access group details (403)'
    );

    // --- Test 14: Leave Group & Last Admin Protection ---
    console.log('\n--- 14. Leaving Group ---');
    // Ensure Alice is demoted to member, Bob is the sole admin
    await request({
      path: `/api/groups/${testGroupId}/members/${userAId}/role`,
      method: 'PATCH',
      token: tokenB,
      body: { role: 'member' },
    });

    // Bob (sole admin) tries to leave
    const bobLeaveRes = await request({
      path: `/api/groups/${testGroupId}/leave`,
      method: 'POST',
      token: tokenB,
    });
    assert(
      bobLeaveRes.status === 400,
      'Last Admin Protection: Sole admin cannot leave group with other members (400)'
    );

    // Alice (regular member) leaves group
    const aliceLeaveRes = await request({
      path: `/api/groups/${testGroupId}/leave`,
      method: 'POST',
      token: tokenA,
    });
    assert(
      aliceLeaveRes.status === 200,
      'Regular member Alice leaves group successfully (200)'
    );

    // --- Test 15: Activity Log Verification ---
    console.log('\n--- 15. Activity Log Audit Trail ---');
    const activityRes = await request({
      path: `/api/groups/${testGroupId}/activity`,
      method: 'GET',
      token: tokenB,
    });
    const logs = activityRes.body?.data?.logs || [];
    assert(
      activityRes.status === 200 && logs.length >= 5,
      `Activity logs recorded properly (found ${logs.length} logged actions)`
    );

    const loggedActions = logs.map((l) => l.action);
    assert(
      loggedActions.includes('GROUP_CREATED') &&
        loggedActions.includes('MEMBER_JOINED') &&
        loggedActions.includes('GROUP_UPDATED') &&
        loggedActions.includes('INVITE_CODE_REGENERATED'),
      'Audit Trail contains GROUP_CREATED, MEMBER_JOINED, GROUP_UPDATED, INVITE_CODE_REGENERATED'
    );

    // --- Test 16: Safe Group Archiving ---
    console.log('\n--- 16. Safe Group Archiving & Deletion ---');
    const archiveRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'DELETE',
      token: tokenB,
    });
    assert(
      archiveRes.status === 200,
      'DELETE /api/groups/:id safely archives group (200)'
    );

    const postArchiveRes = await request({
      path: `/api/groups/${testGroupId}`,
      method: 'GET',
      token: tokenB,
    });
    assert(
      postArchiveRes.status === 410,
      'Archived group access returns 410 Gone'
    );

    // Clean up created test documents from DB
    await Group.findByIdAndDelete(testGroupId);
    await ActivityLog.deleteMany({ groupId: testGroupId });
    await User.deleteMany({
      _id: { $in: [userAId, userBId, userCId, userDId] },
    });

  } catch (err) {
    console.error('Fatal test error:', err);
    failed++;
  } finally {
    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();
  }

  console.log('\n=============================================================');
  console.log(`📊 Group Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('=============================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runGroupTests();
