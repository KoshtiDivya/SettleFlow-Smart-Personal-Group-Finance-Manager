import axiosClient from './axiosClient';

/**
 * Personal Finance API Client
 * Connects frontend to backend /api/personal routes
 */
export const personalApi = {
  // --- Transactions ---
  getTransactions: async (params = {}) => {
    const response = await axiosClient.get('/personal/transactions', { params });
    return response.data;
  },

  getTransactionById: async (id) => {
    const response = await axiosClient.get(`/personal/transactions/${id}`);
    return response.data;
  },

  createTransaction: async (data) => {
    // If data is FormData, axiosClient interceptor automatically removes 'Content-Type'
    // allowing browser to append boundary for multer
    const response = await axiosClient.post('/personal/transactions', data);
    return response.data;
  },

  updateTransaction: async (id, data) => {
    const response = await axiosClient.patch(`/personal/transactions/${id}`, data);
    return response.data;
  },

  deleteTransaction: async (id) => {
    const response = await axiosClient.delete(`/personal/transactions/${id}`);
    return response.data;
  },

  // --- Categories ---
  getCategories: async () => {
    const response = await axiosClient.get('/personal/categories');
    return response.data;
  },

  createCategory: async (categoryData) => {
    const response = await axiosClient.post('/personal/categories', categoryData);
    return response.data;
  },

  deleteCategory: async (id) => {
    const response = await axiosClient.delete(`/personal/categories/${id}`);
    return response.data;
  },

  // --- Budgets ---
  getBudgets: async (params = {}) => {
    const response = await axiosClient.get('/personal/budgets', { params });
    return response.data;
  },

  getBudgetById: async (id) => {
    const response = await axiosClient.get(`/personal/budgets/${id}`);
    return response.data;
  },

  createBudget: async (budgetData) => {
    const response = await axiosClient.post('/personal/budgets', budgetData);
    return response.data;
  },

  updateBudget: async (id, budgetData) => {
    const response = await axiosClient.patch(`/personal/budgets/${id}`, budgetData);
    return response.data;
  },

  deleteBudget: async (id) => {
    const response = await axiosClient.delete(`/personal/budgets/${id}`);
    return response.data;
  },

  // --- Monthly Analytics ---
  getMonthlyAnalytics: async (params = {}) => {
    const response = await axiosClient.get('/personal/analytics/monthly', { params });
    return response.data;
  },
};

