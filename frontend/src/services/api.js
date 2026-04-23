import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Request interceptor - add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor - handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  refreshToken: (refreshToken) => api.post('/auth/refresh-token', { refreshToken }),
  generateOTP: () => api.post('/auth/generate-otp'),
  verifyOTP: (otp, type = 'LOGIN') => api.post('/auth/verify-otp', { otp, type }),
  setupTOTP: () => api.post('/auth/mfa/setup-totp'),
  enableTOTP: (token) => api.post('/auth/mfa/enable-totp', { token }),
  disableMFA: (mfaType) => api.post('/auth/mfa/disable', { mfaType }),
  getMFAStatus: () => api.get('/auth/mfa/status'),
  requestPasswordReset: (email) => api.post('/auth/request-password-reset', { email }),
  resetPassword: (token, newPassword) => api.post('/auth/reset-password', { token, newPassword }),
  getProfile: () => api.get('/auth/profile')
};

// Banking API
export const bankingAPI = {
  getAccounts: () => api.get('/banking/accounts'),
  getBalance: (accountId) => api.get(`/banking/accounts/${accountId}/balance`),
  getTransactionHistory: (params) => api.get('/banking/transactions', { params }),
  transferFunds: (data) => api.post('/banking/transfer', data),
  verifyAccount: (accountNumber) => api.get(`/banking/verify-account/${accountNumber}`),
  addBeneficiary: (data) => api.post('/banking/beneficiaries', data),
  getBeneficiaries: () => api.get('/banking/beneficiaries'),
  deleteBeneficiary: (beneficiaryId) => api.delete(`/banking/beneficiaries/${beneficiaryId}`),
  getAccountStats: () => api.get('/banking/stats')
};

// Admin API
export const adminAPI = {
  getAllUsers: (params) => api.get('/admin/users', { params }),
  getUserDetails: (userId) => api.get(`/admin/users/${userId}`),
  toggleUserStatus: (userId, isActive) => api.put(`/admin/users/${userId}/status`, { isActive }),
  toggleUserLock: (userId, isLocked) => api.put(`/admin/users/${userId}/lock`, { isLocked }),
  resetUserPassword: (userId, newPassword) => api.post(`/admin/users/${userId}/reset-password`, { newPassword }),
  getSuspiciousActivities: (days) => api.get('/admin/suspicious-activities', { params: { days } }),
  getFailedLogins: (hours) => api.get('/admin/failed-logins', { params: { hours } }),
  getSystemStats: () => api.get('/admin/stats'),
  getRecentTransactions: (limit) => api.get('/admin/transactions', { params: { limit } }),
  getAuditLogs: (params) => api.get('/admin/audit-logs', { params }),
  blockAccount: (userId, accountId, reason) =>
    api.post(`/admin/users/${userId}/accounts/${accountId}/block`, { reason })
};

export default api;
