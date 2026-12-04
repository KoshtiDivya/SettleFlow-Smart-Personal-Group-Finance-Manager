import crypto from 'crypto';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import {
  generateTokens,
  hashToken,
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  verifyRefreshToken,
} from '../services/tokenService.js';
import { uploadStreamToCloudinary } from '../services/cloudinaryService.js';
import { sendPasswordResetEmail } from '../services/emailService.js';

/**
 * Register User
 * POST /api/auth/register
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // Prevent duplicate email registration
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email address already exists.');
  }

  // Hash password using User static method
  const passwordHash = await User.hashPassword(password);

  const user = new User({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
  });

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Store hashed refresh token session with 7-day expiration
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  user.refreshTokens = [{ tokenHash, expiresAt }];
  await user.save();

  // Set secure HttpOnly cookie
  setRefreshTokenCookie(res, refreshToken);

  res.status(201).json(
    new ApiResponse(
      201,
      {
        user: user.toSafeObject(),
        accessToken,
        refreshToken,
      },
      'User registered successfully.'
    )
  );
});

/**
 * Login User
 * POST /api/auth/login
 */
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  // Find user and explicitly select passwordHash & refreshTokens
  const user = await User.findOne({ email: normalizedEmail }).select(
    '+passwordHash +refreshTokens'
  );

  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  // Generate tokens
  const { accessToken, refreshToken } = generateTokens(user);

  // Hash refresh token
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Prune expired refresh tokens and append new active session (keep up to 10 devices)
  const now = new Date();
  const activeTokens = (user.refreshTokens || []).filter((t) => t.expiresAt > now);
  activeTokens.push({ tokenHash, expiresAt });

  user.refreshTokens = activeTokens.slice(-10);
  await user.save();

  // Set HttpOnly cookie
  setRefreshTokenCookie(res, refreshToken);

  res.status(200).json(
    new ApiResponse(
      200,
      {
        user: user.toSafeObject(),
        accessToken,
        refreshToken,
      },
      'Logged in successfully.'
    )
  );
});

/**
 * Refresh Access Token
 * POST /api/auth/refresh
 * Rotates the refresh token and detects reuse attempts.
 */
export const refresh = asyncHandler(async (req, res) => {
  const cookieName = process.env.COOKIE_NAME || 'refreshToken';
  const incomingRefreshToken = req.cookies[cookieName] || req.body?.refreshToken;

  if (!incomingRefreshToken) {
    throw new ApiError(401, 'Refresh token not found. Please log in.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(incomingRefreshToken);
  } catch (error) {
    clearRefreshTokenCookie(res);
    throw new ApiError(401, 'Refresh token has expired or is invalid. Please log in again.');
  }

  const user = await User.findById(decoded.id).select('+refreshTokens');
  if (!user) {
    clearRefreshTokenCookie(res);
    throw new ApiError(401, 'User account associated with this session no longer exists.');
  }

  const incomingHash = hashToken(incomingRefreshToken);
  const tokenIndex = user.refreshTokens.findIndex((t) => t.tokenHash === incomingHash);

  // REUSE DETECTION:
  // If the token is valid JWT but its hash is NOT in the database, it was already used or stolen.
  if (tokenIndex === -1) {
    // Revoke all sessions for this compromised account
    user.refreshTokens = [];
    await user.save();
    clearRefreshTokenCookie(res);

    throw new ApiError(
      403,
      'Security alert: Refresh token reuse detected. All active sessions have been terminated. Please log in again.'
    );
  }

  // Token is valid: Rotate it
  // Remove the consumed refresh token
  user.refreshTokens.splice(tokenIndex, 1);

  // Generate fresh token pair
  const { accessToken, refreshToken: newRefreshToken } = generateTokens(user);

  // Store new token hash
  const newTokenHash = hashToken(newRefreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Filter out any other expired tokens (keep up to 10 active sessions)
  const now = new Date();
  user.refreshTokens = user.refreshTokens.filter((t) => t.expiresAt > now);
  user.refreshTokens.push({ tokenHash: newTokenHash, expiresAt });
  if (user.refreshTokens.length > 10) {
    user.refreshTokens = user.refreshTokens.slice(-10);
  }

  await user.save();

  // Set the rotated cookie
  setRefreshTokenCookie(res, newRefreshToken);

  res.status(200).json(
    new ApiResponse(
      200,
      { accessToken, refreshToken: newRefreshToken },
      'Access token refreshed successfully.'
    )
  );
});

/**
 * Logout User
 * POST /api/auth/logout
 * Invalidates the current session's refresh token and clears the cookie.
 */
export const logout = asyncHandler(async (req, res) => {
  const cookieName = process.env.COOKIE_NAME || 'refreshToken';
  const incomingRefreshToken = req.cookies[cookieName] || req.body?.refreshToken;

  if (incomingRefreshToken) {
    try {
      const incomingHash = hashToken(incomingRefreshToken);
      // Remove this token from DB if user can be identified
      const decoded = verifyRefreshToken(incomingRefreshToken);
      if (decoded?.id) {
        await User.findByIdAndUpdate(decoded.id, {
          $pull: { refreshTokens: { tokenHash: incomingHash } },
        });
      }
    } catch {
      // If token verification fails during logout, proceed with cookie cleanup
    }
  }

  clearRefreshTokenCookie(res);

  res.status(200).json(
    new ApiResponse(200, null, 'Logged out successfully.')
  );
});

/**
 * Get Authenticated User Profile
 * GET /api/auth/me
 */
export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json(
    new ApiResponse(200, { user: req.user.toSafeObject() })
  );
});

/**
 * Update Profile
 * PATCH /api/auth/profile
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, upiId, defaultCurrency } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (name !== undefined && name.trim()) user.name = name.trim();
  if (upiId !== undefined) user.upiId = upiId.trim();
  if (defaultCurrency !== undefined && defaultCurrency.trim()) {
    user.defaultCurrency = defaultCurrency.trim().toUpperCase();
  }

  // Handle avatar image upload if provided
  if (req.file) {
    const avatarUrl = await uploadStreamToCloudinary(
      req.file.buffer,
      'settleflow/avatars'
    );
    user.avatarUrl = avatarUrl;
  }

  await user.save();

  res.status(200).json(
    new ApiResponse(
      200,
      { user: user.toSafeObject() },
      'Profile updated successfully.'
    )
  );
});

/**
 * Change Password
 * PATCH /api/auth/change-password
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+passwordHash +refreshTokens');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw new ApiError(400, 'Current password does not match.');
  }

  // Update password
  user.passwordHash = await User.hashPassword(newPassword);

  // Invalidate all existing sessions for security
  user.refreshTokens = [];

  // Issue new session for current device
  const { accessToken, refreshToken } = generateTokens(user);
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  user.refreshTokens.push({ tokenHash, expiresAt });

  await user.save();

  setRefreshTokenCookie(res, refreshToken);

  res.status(200).json(
    new ApiResponse(
      200,
      { accessToken, refreshToken },
      'Password changed successfully. All other sessions have been logged out.'
    )
  );
});

/**
 * Forgot Password
 * POST /api/auth/forgot-password
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail });

  // Security best practice: Never reveal if an email exists or not
  if (user) {
    // Generate secure random reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(resetToken);

    // Set expiration (15 minutes default)
    const expiresMs = 15 * 60 * 1000;
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = new Date(Date.now() + expiresMs);
    await user.save();

    // Resolve clean frontend origin for the reset link (avoids comma-separated lists or trailing slashes)
    const configuredFrontends = (process.env.FRONTEND_URL || '')
      .split(',')
      .map((u) => u.trim().replace(/\/+$/, ''))
      .filter(Boolean);

    const requestOrigin = (req.get('origin') || '').trim().replace(/\/+$/, '');
    const isAllowedOrigin =
      requestOrigin &&
      (configuredFrontends.includes(requestOrigin) ||
        /^https:\/\/settleflow-finance\.netlify\.app$/.test(requestOrigin) ||
        /^https:\/\/[a-zA-Z0-9-]+--settleflow-finance\.netlify\.app$/.test(requestOrigin) ||
        /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(requestOrigin));

    const frontendUrl = isAllowedOrigin
      ? requestOrigin
      : configuredFrontends[0] ||
        (process.env.NODE_ENV === 'production'
          ? 'https://settleflow-finance.netlify.app'
          : 'http://localhost:5173');

    const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

    await sendPasswordResetEmail({
      email: user.email,
      name: user.name,
      resetToken,
      resetUrl,
    });
  }

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      'If an account with that email exists, a password reset link has been dispatched.'
    )
  );
});

/**
 * Reset Password
 * POST /api/auth/reset-password/:token
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  if (!token) {
    throw new ApiError(400, 'Password reset token is required.');
  }

  const tokenHash = hashToken(token);

  // Find user with matching unexpired token
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetTokenHash +passwordResetExpires +refreshTokens');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or has expired.');
  }

  // Update password & clear reset token
  user.passwordHash = await User.hashPassword(password);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;

  // Invalidate all active sessions
  user.refreshTokens = [];
  await user.save();

  clearRefreshTokenCookie(res);

  res.status(200).json(
    new ApiResponse(
      200,
      null,
      'Password has been reset successfully. Please log in with your new password.'
    )
  );
});

