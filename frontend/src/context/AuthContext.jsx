import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import authApi from '../api/authApi';
import {
  getAccessToken,
  setAccessToken,
  setRefreshToken,
  clearAuthTokens,
} from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Silent session restoration on app load (access token first, then deduplicated refresh)
  const checkAuth = useCallback(async () => {
    try {
      if (getAccessToken()) {
        const meRes = await authApi.getMe();
        setUser(meRes?.data?.user || null);
        return;
      }

      const refreshRes = await authApi.refresh();
      const token = refreshRes?.data?.accessToken;

      if (token) {
        const meRes = await authApi.getMe();
        setUser(meRes?.data?.user || null);
      } else {
        setUser(null);
        clearAuthTokens();
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403 || !status) {
        // Clear state only when unauthorized or no valid local session exists
        if (status === 401 || status === 403 || !getAccessToken()) {
          setUser(null);
          clearAuthTokens();
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();

    // Listen for silent refresh failure event from axiosClient
    const handleSessionExpired = () => {
      setUser(null);
      clearAuthTokens();
      setLoading(false);
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('auth:session-expired', handleSessionExpired);
    };
  }, [checkAuth]);

  const login = async ({ email, password }) => {
    const res = await authApi.login({ email, password });
    const { user: userData, accessToken, refreshToken } = res.data || {};
    setAccessToken(accessToken);
    if (refreshToken) setRefreshToken(refreshToken);
    setUser(userData);
    return res;
  };

  const register = async ({ name, email, password, confirmPassword }) => {
    const res = await authApi.register({ name, email, password, confirmPassword });
    const { user: userData, accessToken, refreshToken } = res.data || {};
    setAccessToken(accessToken);
    if (refreshToken) setRefreshToken(refreshToken);
    setUser(userData);
    return res;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      clearAuthTokens();
      setUser(null);
    }
  };

  const updateProfile = async (formDataOrObject) => {
    const res = await authApi.updateProfile(formDataOrObject);
    const updatedUser = res?.data?.user;
    if (updatedUser) {
      setUser(updatedUser);
    }
    return res;
  };

  const changePassword = async ({ currentPassword, newPassword, confirmPassword }) => {
    const res = await authApi.changePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    const { accessToken: newToken, refreshToken: newRefresh } = res?.data || {};
    if (newToken) setAccessToken(newToken);
    if (newRefresh) setRefreshToken(newRefresh);
    return res;
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    checkAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
