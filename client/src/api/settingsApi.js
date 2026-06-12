import api from './axios';

export const settingsApi = {
  get: () => api.get('/settings/workspace').then((r) => r.data),
  update: (data) => api.put('/settings/workspace', data).then((r) => r.data),
};

export const auditApi = {
  list: (params) => api.get('/audit', { params }).then((r) => r.data),
};
