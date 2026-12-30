import { apiRequest } from './api';

export const taskService = {
  list: (projectId, statusOrFilters = '') => {
    const params = new URLSearchParams({ projectId });
    if (typeof statusOrFilters === 'string' && statusOrFilters) {
      params.set('status', statusOrFilters);
    } else if (statusOrFilters && typeof statusOrFilters === 'object') {
      if (statusOrFilters.status) params.set('status', statusOrFilters.status);
      if (statusOrFilters.weekNumber !== undefined && statusOrFilters.weekNumber !== '') {
        params.set('weekNumber', String(statusOrFilters.weekNumber));
      }
    }
    return apiRequest(`/tasks?${params.toString()}`);
  },
  create: (payload) => apiRequest('/tasks', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/tasks/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => apiRequest(`/tasks/${id}`, { method: 'DELETE' }),
  suggestWeekly: (projectId, weekNumber) =>
    apiRequest('/tasks/suggest', { method: 'POST', body: { projectId, weekNumber } }),
};

export const issueService = {
  list: (projectId, filters = {}) => {
    const params = new URLSearchParams({ projectId });
    if (filters.status) params.set('status', filters.status);
    if (filters.severity) params.set('severity', filters.severity);
    return apiRequest(`/issues?${params.toString()}`);
  },
  create: (payload) => apiRequest('/issues', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/issues/${id}`, { method: 'PUT', body: payload }),
  remove: (id) => apiRequest(`/issues/${id}`, { method: 'DELETE' }),
};
