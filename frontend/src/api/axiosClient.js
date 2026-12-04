import axios from 'axios';

const rawEnvUrl =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL)
    ? import.meta.env.VITE_API_URL.trim().replace(/\/+$/, '')
    : '';

// Ensure the base URL points to the backend /api endpoint without duplicating '/api'
export const API_BASE_URL = rawEnvUrl
  ? (rawEnvUrl.endsWith('/api') ? rawEnvUrl : `${rawEnvUrl}/api`)
  : 'http://localhost:5000/api';

const ACCESS_TOKEN_KEY = 'settleflow_access_token';
const REFRESH_TOKEN_KEY = 'settleflow_refresh_token';

const readStorage = (key) => {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
};

const writeStorage = (key, value) => {
  try {
    if (typeof window === 'undefined') return;
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage quota/privacy restrictions
  }
};

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true, // Send HttpOnly refresh cookie across CORS
  headers: {
    'Content-Type': 'application/json',
  },
});

let accessToken = readStorage(ACCESS_TOKEN_KEY);
let refreshTokenFallback = readStorage(REFRESH_TOKEN_KEY);
let refreshPromise = null;
let failedQueue = [];

export const setAccessToken = (token) => {
  accessToken = token || null;
  writeStorage(ACCESS_TOKEN_KEY, accessToken);
};

export const getAccessToken = () => accessToken || readStorage(ACCESS_TOKEN_KEY);

export const setRefreshToken = (token) => {
  refreshTokenFallback = token || null;
  writeStorage(REFRESH_TOKEN_KEY, refreshTokenFallback);
};

export const getRefreshToken = () => refreshTokenFallback || readStorage(REFRESH_TOKEN_KEY);

export const clearAuthTokens = () => {
  accessToken = null;
  refreshTokenFallback = null;
  writeStorage(ACCESS_TOKEN_KEY, null);
  writeStorage(REFRESH_TOKEN_KEY, null);
};

// Keep in-memory tokens synchronized across browser tabs
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === ACCESS_TOKEN_KEY) {
      accessToken = e.newValue || null;
    } else if (e.key === REFRESH_TOKEN_KEY) {
      refreshTokenFallback = e.newValue || null;
    }
  });
}

/**
 * Resolve or reject all queued requests once token refresh resolves
 */
const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Deduplicated session refresh lock.
 * Prevents React StrictMode double-mounts or concurrent API calls from rotating
 * the same refresh token twice and triggering reuse detection.
 */
export const refreshSession = async () => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const latestFallbackRefresh = getRefreshToken();
      const { data } = await axios.post(
        `${API_BASE_URL}/auth/refresh`,
        latestFallbackRefresh ? { refreshToken: latestFallbackRefresh } : {},
        { withCredentials: true }
      );

      const newAccessToken = data?.data?.accessToken;
      const newRefreshToken = data?.data?.refreshToken;

      if (!newAccessToken) {
        throw new Error('Refresh response missing access token');
      }

      setAccessToken(newAccessToken);
      if (newRefreshToken) {
        setRefreshToken(newRefreshToken);
      }

      return newAccessToken;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
};

// Request Interceptor: Inject Bearer token & handle FormData
axiosClient.interceptors.request.use(
  (config) => {
    const currentToken = getAccessToken();
    if (currentToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${currentToken}`;
    }

    // When sending FormData, delete default Content-Type so browser sets multipart/form-data boundary
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Silent Refresh with Deduplicated Queue Lock
axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      !error.response ||
      error.response.status !== 401 ||
      originalRequest._retry ||
      originalRequest.url?.includes('/auth/login') ||
      originalRequest.url?.includes('/auth/register') ||
      originalRequest.url?.includes('/auth/refresh')
    ) {
      return Promise.reject(error);
    }

    // If a refresh is already in flight, queue this request until it resolves
    if (refreshPromise) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      })
        .then((newToken) => {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          return axiosClient(originalRequest);
        })
        .catch((err) => Promise.reject(err));
    }

    originalRequest._retry = true;

    try {
      const newAccessToken = await refreshSession();
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
      processQueue(null, newAccessToken);
      return axiosClient(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError, null);

      const status = refreshError?.response?.status;
      // Only wipe session & log out when the server explicitly rejects auth (401/403).
      // Transient 5xx errors or network hiccups (e.g. Render cold start) should NOT force logout.
      if (status === 401 || status === 403) {
        clearAuthTokens();
        window.dispatchEvent(new CustomEvent('auth:session-expired'));
      }

      return Promise.reject(refreshError);
    }
  }
);

export default axiosClient;
