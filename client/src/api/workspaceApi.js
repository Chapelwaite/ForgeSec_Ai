import api from './axios';

export const workspaceApi = {
  current: () => api.get('/workspace/current').then((r) => r.data),
  update: (data) => api.put('/workspace/current', data).then((r) => r.data),
  members: () => api.get('/workspace/members').then((r) => r.data),
  dashboard: () => api.get('/dashboard').then((r) => r.data),
};
