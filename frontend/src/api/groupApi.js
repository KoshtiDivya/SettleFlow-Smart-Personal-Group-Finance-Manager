import axiosClient from './axiosClient';

/**
 * Group Management API Client
 * Connects frontend to backend /api/groups routes
 */
export const groupApi = {
  // --- Group CRUD & Discovery ---
  getGroups: async (params = {}) => {
    const response = await axiosClient.get('/groups', { params });
    return response.data;
  },

  getGroupById: async (id) => {
    const response = await axiosClient.get(`/groups/${id}`);
    return response.data;
  },

  createGroup: async (data) => {
    // If data is FormData, axiosClient automatically removes 'Content-Type' header
    // so the browser sets multipart/form-data boundary for multer
    const response = await axiosClient.post('/groups', data);
    return response.data;
  },

  updateGroup: async (id, data) => {
    const response = await axiosClient.patch(`/groups/${id}`, data);
    return response.data;
  },

  deleteGroup: async (id, permanent = false) => {
    const response = await axiosClient.delete(`/groups/${id}`, {
      params: { permanent: permanent ? 'true' : 'false' },
    });
    return response.data;
  },

  // --- Invitations ---
  getInviteCode: async (id) => {
    const response = await axiosClient.get(`/groups/${id}/invite`);
    return response.data;
  },

  regenerateInviteCode: async (id) => {
    const response = await axiosClient.post(`/groups/${id}/invite/regenerate`);
    return response.data;
  },

  previewGroupByInviteCode: async (inviteCode) => {
    const response = await axiosClient.get(`/groups/join/${inviteCode}`);
    return response.data;
  },

  joinGroup: async (inviteCode) => {
    const response = await axiosClient.post('/groups/join', { inviteCode });
    return response.data;
  },

  // --- Member Management ---
  getGroupMembers: async (id) => {
    const response = await axiosClient.get(`/groups/${id}/members`);
    return response.data;
  },

  updateMemberRole: async (id, userId, role) => {
    const response = await axiosClient.patch(`/groups/${id}/members/${userId}/role`, { role });
    return response.data;
  },

  removeMember: async (id, userId) => {
    const response = await axiosClient.delete(`/groups/${id}/members/${userId}`);
    return response.data;
  },

  leaveGroup: async (id) => {
    const response = await axiosClient.post(`/groups/${id}/leave`);
    return response.data;
  },

  transferOwnership: async (id, newOwnerId) => {
    const response = await axiosClient.post(`/groups/${id}/transfer-ownership`, { newOwnerId });
    return response.data;
  },

  // --- Activity Audit Logs ---
  getGroupActivityLogs: async (id, params = {}) => {
    const response = await axiosClient.get(`/groups/${id}/activity`, { params });
    return response.data;
  },
};

export default groupApi;

