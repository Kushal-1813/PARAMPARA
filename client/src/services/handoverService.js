import { apiRequest } from './api';

export const handoverService = {
  list: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const query = new URLSearchParams(clean).toString();
    return apiRequest(`/handovers${query ? `?${query}` : ''}`);
  },
  getById: (id) => apiRequest(`/handovers/${id}`),
  create: (payload) => apiRequest('/handovers', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/handovers/${id}`, { method: 'PUT', body: payload }),
  submit: (id) => apiRequest(`/handovers/${id}/submit`, { method: 'POST' }),
  startReview: (id) => apiRequest(`/handovers/${id}/start-review`, { method: 'POST' }),
  requestClarification: (id, note) =>
    apiRequest(`/handovers/${id}/request-clarification`, { method: 'POST', body: { note } }),
  resubmit: (id, clarificationResponse) =>
    apiRequest(`/handovers/${id}/resubmit`, {
      method: 'POST',
      body: { clarificationResponse },
    }),
  accept: (id) => apiRequest(`/handovers/${id}/accept`, { method: 'POST' }),
  reject: (id, reason) =>
    apiRequest(`/handovers/${id}/reject`, { method: 'POST', body: { reason } }),
  checkCompleteness: (id) => apiRequest(`/handovers/${id}/check-completeness`, { method: 'POST' }),
  calculateScore: (id) => apiRequest(`/handovers/${id}/calculate-score`, { method: 'POST' }),
  getRisks: (id) => apiRequest(`/handovers/${id}/risks`),
  updateRiskStatus: (handoverId, riskId, payload) =>
    apiRequest(`/handovers/${handoverId}/risks/${riskId}`, { method: 'PATCH', body: payload }),
  getVersions: (id) => apiRequest(`/handovers/${id}/versions`),
  compareVersions: (id, from, to) =>
    apiRequest(`/handovers/${id}/versions/compare?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
};
