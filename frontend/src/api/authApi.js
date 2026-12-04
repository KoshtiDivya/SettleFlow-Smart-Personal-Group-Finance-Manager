import axiosClient, { getRefreshToken, refreshSession } from './axiosClient.js';

export const authApi = {
  /**
   * Register a new user
   * POST /api/auth/register
   */
  register: async ({ name, email, password, confirmPassword }) => {
    const response = await axiosClient.post('/auth/register', {
      name,
      email,
      password,
      confirmPassword,
    });
    return response.data;
  },

  /**
   * Login user
   * POST /api/auth/login
   */
  login: async ({ email, password }) => {
    const response = await axiosClient.post('/auth/login', {
      email,
      password,
    });
    return response.data;
  },

  /**
   * Refresh access token via HttpOnly cookie (or fallback refresh token if third-party cookies are blocked)
   * POST /api/auth/refresh
   */
  refresh: async () => {
    const accessToken = await refreshSession();
    return { data: { accessToken } };
  },

  /**
   * Logout user and invalidate session cookie
   * POST /api/auth/logout
   */
  logout: async () => {
    const fallbackRefresh = getRefreshToken();
    const response = await axiosClient.post(
      '/auth/logout',
      fallbackRefresh ? { refreshToken: fallbackRefresh } : {}
    );
    return response.data;
  },

  /**
   * Get logged-in user profile
   * GET /api/auth/me
   */
  getMe: async () => {
    const response = await axiosClient.get('/auth/me');
    return response.data;
  },

  /**
   * Update profile (supports JSON or multipart FormData for avatar)
   * PATCH /api/auth/profile
   */
  updateProfile: async (data) => {
    const config = {};
    if (data instanceof FormData) {
      config.headers = { 'Content-Type': undefined };
    }
    const response = await axiosClient.patch('/auth/profile', data, config);
    return response.data;
  },

  /**
   * Change password
   * PATCH /api/auth/change-password
   */
  changePassword: async ({ currentPassword, newPassword, confirmPassword }) => {
    const response = await axiosClient.patch('/auth/change-password', {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  /**
   * Request password reset link
   * POST /api/auth/forgot-password
   */
  forgotPassword: async ({ email }) => {
    const response = await axiosClient.post('/auth/forgot-password', { email });
    return response.data;
  },

  /**
   * Reset password with token from email link
   * POST /api/auth/reset-password/:token
   */
  resetPassword: async (token, { password, confirmPassword }) => {
    const response = await axiosClient.post(`/auth/reset-password/${token}`, {
      password,
      confirmPassword,
    });
    return response.data;
  },
};

export default authApi;
