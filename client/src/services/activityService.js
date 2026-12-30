import { apiRequest } from './api';

export const activityService = {
  list: (params = {}) => {
    const clean = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
    );
    const query = new URLSearchParams(clean).toString();
    return apiRequest(`/activities${query ? `?${query}` : ''}`);
  },
};
