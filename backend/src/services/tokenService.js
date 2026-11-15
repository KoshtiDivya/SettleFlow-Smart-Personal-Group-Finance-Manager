import jwt from 'jsonwebtoken';
import crypto from 'crypto';

/**
 * Hash a token using SHA-256 before persisting in the database
 */
export const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Generate Access and Refresh JWT tokens
 */
export const generateTokens = (user) => {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (!accessSecret || !refreshSecret) {
    throw new Error('JWT secrets are not configured in environment variables.');
  }

  const accessToken = jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
    },
    accessSecret,
    {
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    }
  );

  const refreshToken = jwt.sign(
    {
      id: user._id.toString(),
      jti: crypto.randomUUID(),
    },
    refreshSecret,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    }
  );

  return { accessToken, refreshToken };
};

/**
 * Verify Access Token
 */
export const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET);
};

/**
 * Verify Refresh Token
 */
export const verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
};

/**
 * Cookie options for HttpOnly refresh tokens
 */
export const getCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const isSecure = process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE === 'true'
    : isProduction;
  const sameSite = process.env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax');

  return {
    httpOnly: true,
    secure: isSecure,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path: '/',
  };
};

/**
 * Attach Refresh Token HttpOnly Cookie to Response
 */
export const setRefreshTokenCookie = (res, refreshToken) => {
  const cookieName = process.env.COOKIE_NAME || 'refreshToken';
  res.cookie(cookieName, refreshToken, getCookieOptions());
};

/**
 * Clear Refresh Token HttpOnly Cookie from Response
 */
export const clearRefreshTokenCookie = (res) => {
  const cookieName = process.env.COOKIE_NAME || 'refreshToken';
  const options = getCookieOptions();
  delete options.maxAge;
  res.clearCookie(cookieName, options);
};

