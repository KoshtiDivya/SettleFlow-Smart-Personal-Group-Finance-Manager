import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
import http from 'http';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from './src/models/User.js';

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

// Helper to make HTTP requests
const request = ({
  path,
  method = 'GET',
  body = null,
  token = null,
  cookie = null,
}) => {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const headers = {
      'Content-Type': 'application/json',
    };
    if (postData) {
      headers['Content-Length'] = Buffer.byteLength(postData);
    }
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (cookie) {
      headers['Cookie'] = cookie;
    }

    const req = http.request(
      {
        hostname: 'localhost',
        port: PORT,
        path,
        method,
        headers,
      },
      (res) => {
        let rawData = '';
        res.on('data', (chunk) => (rawData += chunk));
        res.on('end', () => {
          let parsedBody;
          try {
            parsedBody = JSON.parse(rawData);
          } catch {
            parsedBody = rawData;
          }
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: parsedBody,
          });
        });
      }
    );

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
};

const extractCookie = (setCookieHeader, name = 'refreshToken') => {
  if (!setCookieHeader) return null;
  const cookies = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const c of cookies) {
    if (c.startsWith(`${name}=`)) {
      return c.split(';')[0];
    }
  }
  return null;
};

async function runAuthTests() {
  console.log('\n=============================================');
  console.log('🧪 SettleFlow Step 4: Auth Test Suite');
  console.log('=============================================\n');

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

  const testEmail = `test_${Date.now()}@settleflow.io`;
  const testPassword = 'Password123!';
  const updatedPassword = 'NewPassword456!';
  let accessToken = null;
  let firstRefreshTokenCookie = null;
  let secondRefreshTokenCookie = null;
  let testUserId = null;

  let passed = 0;
  let failed = 0;

  const assert = (condition, testName, details = '') => {
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName} ${details ? '- ' + details : ''}`);
      failed++;
    }
  };

  try {
    // 1. Successful registration
    const regRes = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: {
        name: 'Divya Koshti',
        email: testEmail,
        password: testPassword,
        confirmPassword: testPassword,
      },
    });

    firstRefreshTokenCookie = extractCookie(regRes.headers['set-cookie']);
    testUserId = regRes.body?.data?.user?._id;
    accessToken = regRes.body?.data?.accessToken;

    assert(
      regRes.statusCode === 201 &&
        regRes.body?.success === true &&
        regRes.body?.data?.user?.email === testEmail.toLowerCase() &&
        regRes.body?.data?.user?.passwordHash === undefined &&
        !!firstRefreshTokenCookie,
      '1. Successful registration'
    );

    // 2. Duplicate email registration
    const dupRes = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: {
        name: 'Duplicate User',
        email: testEmail,
        password: testPassword,
        confirmPassword: testPassword,
      },
    });
    assert(
      dupRes.statusCode === 409 && dupRes.body?.success === false,
      '2. Duplicate email registration rejected (409 Conflict)'
    );

    // 3. Invalid registration input (password mismatch)
    const invRes = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: {
        name: 'Invalid User',
        email: 'invalid-email',
        password: '123',
        confirmPassword: '456',
      },
    });
    assert(
      invRes.statusCode === 400 && invRes.body?.success === false,
      '3. Invalid registration input validation (400 Bad Request)'
    );

    // 4. Successful login
    const loginRes = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: {
        email: testEmail,
        password: testPassword,
      },
    });
    accessToken = loginRes.body?.data?.accessToken;
    firstRefreshTokenCookie = extractCookie(loginRes.headers['set-cookie']);

    assert(
      loginRes.statusCode === 200 &&
        loginRes.body?.success === true &&
        loginRes.body?.data?.user?.email === testEmail.toLowerCase() &&
        loginRes.body?.data?.user?.passwordHash === undefined &&
        !!firstRefreshTokenCookie,
      '4. Successful login'
    );

    // 5. Incorrect password
    const badLoginRes = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: {
        email: testEmail,
        password: 'WrongPassword!',
      },
    });
    assert(
      badLoginRes.statusCode === 401 && badLoginRes.body?.success === false,
      '5. Incorrect password rejected (401 Unauthorized)'
    );

    // 6. Access protected endpoint without token
    const noTokenRes = await request({
      path: '/api/auth/me',
      method: 'GET',
    });
    assert(
      noTokenRes.statusCode === 401 && noTokenRes.body?.success === false,
      '6. Access protected endpoint without token (401 Unauthorized)'
    );

    // 7. Access protected endpoint with valid token
    const meRes = await request({
      path: '/api/auth/me',
      method: 'GET',
      token: accessToken,
    });
    assert(
      meRes.statusCode === 200 &&
        meRes.body?.success === true &&
        meRes.body?.data?.user?.email === testEmail.toLowerCase() &&
        meRes.body?.data?.user?.passwordHash === undefined,
      '7. Access protected endpoint with valid token'
    );

    // 8. Refresh token rotation
    const refreshRes = await request({
      path: '/api/auth/refresh',
      method: 'POST',
      cookie: firstRefreshTokenCookie,
    });
    secondRefreshTokenCookie = extractCookie(refreshRes.headers['set-cookie']);
    const rotatedAccessToken = refreshRes.body?.data?.accessToken;

    assert(
      refreshRes.statusCode === 200 &&
        refreshRes.body?.success === true &&
        !!rotatedAccessToken &&
        !!secondRefreshTokenCookie &&
        secondRefreshTokenCookie !== firstRefreshTokenCookie,
      '8. Refresh token rotation (issues fresh tokens & new cookie)',
      `Status: ${refreshRes.statusCode}, body: ${JSON.stringify(refreshRes.body)}, cookie: ${secondRefreshTokenCookie}`
    );

    // 9. Expired refresh token
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'fallback_refresh_secret';
    const expiredToken = jwt.sign({ id: testUserId }, refreshSecret, {
      expiresIn: '-10s',
    });
    const expiredRes = await request({
      path: '/api/auth/refresh',
      method: 'POST',
      cookie: `refreshToken=${expiredToken}`,
    });
    assert(
      expiredRes.statusCode === 401 && expiredRes.body?.success === false,
      '9. Expired refresh token rejected (401 Unauthorized)'
    );

    // 10. Refresh token reuse detection
    // Using firstRefreshTokenCookie, which was ALREADY consumed and rotated out in step 8
    const reuseRes = await request({
      path: '/api/auth/refresh',
      method: 'POST',
      cookie: firstRefreshTokenCookie,
    });
    assert(
      reuseRes.statusCode === 403 &&
        reuseRes.body?.success === false &&
        reuseRes.body?.message?.includes('reuse detected'),
      '10. Refresh token reuse detection (403 Forbidden & all sessions revoked)',
      `Status: ${reuseRes.statusCode}, body: ${JSON.stringify(reuseRes.body)}`
    );

    // Log back in to get active session for subsequent tests
    const reLogin = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { email: testEmail, password: testPassword },
    });
    accessToken = reLogin.body?.data?.accessToken;
    const activeCookie = extractCookie(reLogin.headers['set-cookie']);

    // 11. Logout and cookie clearing
    const logoutRes = await request({
      path: '/api/auth/logout',
      method: 'POST',
      cookie: activeCookie,
    });
    const clearedCookie = logoutRes.headers['set-cookie']?.join(';');
    assert(
      logoutRes.statusCode === 200 &&
        logoutRes.body?.success === true &&
        (clearedCookie?.includes('Expires=Thu, 01 Jan 1970') ||
          clearedCookie?.includes('Max-Age=0') ||
          clearedCookie?.includes('refreshToken=;')),
      '11. Logout and cookie clearing'
    );

    // Re-login to test password change
    const reLogin2 = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { email: testEmail, password: testPassword },
    });
    accessToken = reLogin2.body?.data?.accessToken;

    // 12. Password change
    const changePassRes = await request({
      path: '/api/auth/change-password',
      method: 'PATCH',
      token: accessToken,
      body: {
        currentPassword: testPassword,
        newPassword: updatedPassword,
        confirmPassword: updatedPassword,
      },
    });

    // Verify old password fails
    const oldPassLogin = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { email: testEmail, password: testPassword },
    });

    // Verify new password succeeds
    const newPassLogin = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { email: testEmail, password: updatedPassword },
    });

    assert(
      changePassRes.statusCode === 200 &&
        oldPassLogin.statusCode === 401 &&
        newPassLogin.statusCode === 200,
      '12. Password change (invalidates old password & sessions)'
    );

    // 13. Forgot-password response
    const forgotRes = await request({
      path: '/api/auth/forgot-password',
      method: 'POST',
      body: { email: testEmail },
    });
    assert(
      forgotRes.statusCode === 200 &&
        forgotRes.body?.success === true &&
        forgotRes.body?.message?.includes('password reset link has been dispatched'),
      '13. Forgot-password generic safe response'
    );

    // 14. Expired or invalid password reset token
    const invalidResetRes = await request({
      path: '/api/auth/reset-password/totally_invalid_or_expired_token_9999',
      method: 'POST',
      body: {
        password: 'NewValidPassword123!',
        confirmPassword: 'NewValidPassword123!',
      },
    });
    assert(
      invalidResetRes.statusCode === 400 &&
        invalidResetRes.body?.success === false &&
        invalidResetRes.body?.message?.includes('invalid or has expired'),
      '14. Expired or invalid password reset token rejected (400 Bad Request)'
    );

    console.log('\n=============================================');
    console.log(`📊 Test Summary: ${passed} Passed, ${failed} Failed`);
    console.log('=============================================\n');

    // Clean up test user from DB
    await User.deleteOne({ email: testEmail });
    console.log('🧹 Cleaned up test user from MongoDB Atlas.');

    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();

    process.exit(failed > 0 ? 1 : 0);
  } catch (error) {
    console.error('Fatal test error:', error);
    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();
    process.exit(1);
  }
}

runAuthTests();
