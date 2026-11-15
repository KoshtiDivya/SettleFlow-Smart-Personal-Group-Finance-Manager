import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import authApi from '../api/authApi';
import { setAccessToken } from '../api/axiosClient';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Silent session restoration on app load using HttpOnly refresh cookie
  const checkAuth = useCallback(async () => {
    try {
      const refreshRes = await authApi.refresh();
      const token = refreshRes?.data?.accessToken;

      if (token) {
        setAccessToken(token);
        const meRes = await authApi.getMe();
        setUser(meRes?.data?.user || null);
      } else {
        setUser(null);
        setAccessToken(null);
      }
    } catch {
      setUser(null);
      setAccessToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();

    // Listen for silent refresh failure event from axiosClient
    const handleSessionExpired = () => {
      setUser(null);
      setAccessToken(null);
      setLoading(false);
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('auth:session-expired', handleSessionExpired);
    };
  }, [checkAuth]);

  const login = async ({ email, password }) => {
    const res = await authApi.login({ email, password });
    const { user: userData, accessToken } = res.data || {};
    setAccessToken(accessToken);
    setUser(userData);
    return res;
  };

  const register = async ({ name, email, password, confirmPassword }) => {
    const res = await authApi.register({ name, email, password, confirmPassword });
    const { user: userData, accessToken } = res.data || {};
    setAccessToken(accessToken);
    setUser(userData);
    return res;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setAccessToken(null);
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
    const newToken = res?.data?.accessToken;
    if (newToken) {
      setAccessToken(newToken);
    }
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

