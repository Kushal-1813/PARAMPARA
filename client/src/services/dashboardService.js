import { apiRequest } from './api';

export const dashboardService = {
  getSummary: () => apiRequest('/dashboard/summary'),
};
