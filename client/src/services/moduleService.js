import { apiRequest } from './api';

export const moduleService = {
  getGraph: (projectId) => apiRequest(`/dependencies?projectId=${encodeURIComponent(projectId)}`),
  createModule: (payload) => apiRequest('/modules', { method: 'POST', body: payload }),
  updateModule: (id, payload) => apiRequest(`/modules/${id}`, { method: 'PUT', body: payload }),
  deleteModule: (id) => apiRequest(`/modules/${id}`, { method: 'DELETE' }),
  createDependency: (payload) => apiRequest('/dependencies', { method: 'POST', body: payload }),
  deleteDependency: (id) => apiRequest(`/dependencies/${id}`, { method: 'DELETE' }),
};
