import axiosClient from './axiosClient.js';

/**
 * Group Expenses, Splitting, Balances & Settlements API Client
 * Connects frontend to backend /api/groups/:groupId/expenses,
 * /api/groups/:groupId/balances, and /api/groups/:groupId/settlements routes.
 */
export const groupExpenseApi = {
  // ==========================================
  // --- Group Expenses ---
  // ==========================================

  /**
   * Get all expenses for a group with filtering, searching, and pagination
   * @param {string} groupId
   * @param {Object} params - { category, splitType, paidBy, startDate, endDate, search, sortBy, sortOrder, page, limit }
   */
  getGroupExpenses: async (groupId, params = {}) => {
    const response = await axiosClient.get(`/groups/${groupId}/expenses`, { params });
    return response.data;
  },

  /**
   * Get details of a single group expense
   * @param {string} groupId
   * @param {string} expenseId
   */
  getExpenseById: async (groupId, expenseId) => {
    const response = await axiosClient.get(`/groups/${groupId}/expenses/${expenseId}`);
    return response.data;
  },

  /**
   * Create a new group expense
   * Accepts JSON object or FormData (for receipts).
   * Note: axiosClient automatically drops Content-Type when payload is FormData.
   * @param {string} groupId
   * @param {Object|FormData} data
   */
  createExpense: async (groupId, data) => {
    const response = await axiosClient.post(`/groups/${groupId}/expenses`, data);
    return response.data;
  },

  /**
   * Update an existing group expense
   * @param {string} groupId
   * @param {string} expenseId
   * @param {Object|FormData} data
   */
  updateExpense: async (groupId, expenseId, data) => {
    const response = await axiosClient.patch(`/groups/${groupId}/expenses/${expenseId}`, data);
    return response.data;
  },

  /**
   * Soft-delete an expense
   * @param {string} groupId
   * @param {string} expenseId
   */
  deleteExpense: async (groupId, expenseId) => {
    const response = await axiosClient.delete(`/groups/${groupId}/expenses/${expenseId}`);
    return response.data;
  },

  // ==========================================
  // --- Group Balances & Debt Simplification ---
  // ==========================================

  /**
   * Get comprehensive group member balances and simplified debt graph
   * @param {string} groupId
   */
  getGroupBalances: async (groupId) => {
    const response = await axiosClient.get(`/groups/${groupId}/balances`);
    return response.data;
  },

  /**
   * Get quick high-level balance overview of the group
   * @param {string} groupId
   */
  getBalanceSummary: async (groupId) => {
    const response = await axiosClient.get(`/groups/${groupId}/balances/summary`);
    return response.data;
  },

  /**
   * Get specific member or current user's balance and personalized debt position
   * @param {string} groupId
   * @param {string} userId - 'me' or user ObjectId
   */
  getMemberBalance: async (groupId, userId = 'me') => {
    const response = await axiosClient.get(`/groups/${groupId}/balances/${userId}`);
    return response.data;
  },

  // ==========================================
  // --- Settlements ---
  // ==========================================

  /**
   * Record a peer-to-peer settlement payment
   * Accepts JSON object or FormData (with proof attachment)
   * @param {string} groupId
   * @param {Object|FormData} data
   */
  recordSettlement: async (groupId, data) => {
    const response = await axiosClient.post(`/groups/${groupId}/settlements`, data);
    return response.data;
  },

  /**
   * Get all recorded settlements for a group
   * @param {string} groupId
   * @param {Object} params - { memberId, paymentMethod, startDate, endDate, includeReversed, page, limit }
   */
  getGroupSettlements: async (groupId, params = {}) => {
    const response = await axiosClient.get(`/groups/${groupId}/settlements`, { params });
    return response.data;
  },

  /**
   * Get single settlement details
   * @param {string} groupId
   * @param {string} settlementId
   */
  getSettlementById: async (groupId, settlementId) => {
    const response = await axiosClient.get(`/groups/${groupId}/settlements/${settlementId}`);
    return response.data;
  },

  /**
   * Reverse a recorded settlement (Audit-preserving)
   * @param {string} groupId
   * @param {string} settlementId
   * @param {Object} data - { reason }
   */
  reverseSettlement: async (groupId, settlementId, data = {}) => {
    const response = await axiosClient.post(
      `/groups/${groupId}/settlements/${settlementId}/reverse`,
      data
    );
    return response.data;
  },
};

export default groupExpenseApi;
