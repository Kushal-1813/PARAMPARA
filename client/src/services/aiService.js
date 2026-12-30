import { apiRequest } from './api';

export const aiService = {
  getStatus: () => apiRequest('/ai/status'),
  listConversations: (projectId) =>
    apiRequest(`/ai/conversations?projectId=${encodeURIComponent(projectId)}`),
  createConversation: (projectId, title) =>
    apiRequest('/ai/conversations', { method: 'POST', body: { projectId, title } }),
  getMessages: (conversationId) => apiRequest(`/ai/conversations/${conversationId}/messages`),
  ask: (conversationId, question) =>
    apiRequest(`/ai/conversations/${conversationId}/ask`, { method: 'POST', body: { question } }),
  deleteConversation: (conversationId) =>
    apiRequest(`/ai/conversations/${conversationId}`, { method: 'DELETE' }),
};
