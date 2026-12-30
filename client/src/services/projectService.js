import { apiRequest } from './api';

export const projectService = {
  list: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const query = new URLSearchParams(clean).toString();
    return apiRequest(`/projects${query ? `?${query}` : ''}`);
  },
  getById: (id) => apiRequest(`/projects/${id}`),
  create: (payload) => apiRequest('/projects', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/projects/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => apiRequest(`/projects/${id}`, { method: 'DELETE' }),
  assignDevelopers: (id, payload) =>
    apiRequest(`/projects/${id}/assign`, { method: 'PATCH', body: payload }),
  adopt: (id, payload) => apiRequest(`/projects/${id}/adopt`, { method: 'POST', body: payload }),
  toggleBookmark: (projectId) =>
    apiRequest(`/users/me/bookmarks/${projectId}`, { method: 'POST' }),
  addMember: (id, payload) =>
    apiRequest(`/projects/${id}/members`, { method: 'POST', body: payload }),
  removeMember: (id, userId) =>
    apiRequest(`/projects/${id}/members/${userId}`, { method: 'DELETE' }),
  listDevelopers: () => apiRequest('/users/developers'),
};
