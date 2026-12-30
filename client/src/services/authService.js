import { apiRequest } from './api';

export const authService = {
  getHealth: () => apiRequest('/health'),
  register: (payload) => apiRequest('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
  getMe: () => apiRequest('/auth/me'),
  changePassword: (payload) => apiRequest('/auth/change-password', { method: 'PUT', body: payload }),
  updateProfile: (payload) => apiRequest('/users/me', { method: 'PATCH', body: payload }),
  listUsers: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return apiRequest(`/users${query ? `?${query}` : ''}`);
  },
  updateUserAccess: (userId, payload) =>
    apiRequest(`/users/${userId}/role`, { method: 'PATCH', body: payload }),
};
