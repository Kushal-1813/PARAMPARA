import { apiRequest } from './api';

export const assessmentService = {
  list: (projectId = '') => {
    const query = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return apiRequest(`/assessments${query}`);
  },
  generateWithAI: (payload) => apiRequest('/assessments/generate', { method: 'POST', body: payload }),
  createManual: (payload) => apiRequest('/assessments', { method: 'POST', body: payload }),
  getForTaking: (id) => apiRequest(`/assessments/${id}`),
  submitAttempt: (id, answers) =>
    apiRequest(`/assessments/${id}/attempts`, { method: 'POST', body: { answers } }),
  listAttempts: (id) => apiRequest(`/assessments/${id}/attempts`),
  getAttemptReview: (attemptId) => apiRequest(`/assessments/attempts/${attemptId}`),
};
