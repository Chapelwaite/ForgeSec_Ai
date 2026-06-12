import api from './axios';

export const testsApi = {
  listForProject: (projectId) => api.get(`/projects/${projectId}/tests`).then((r) => r.data),
  generate: (projectId, data) => api.post(`/projects/${projectId}/tests/generate`, data).then((r) => r.data),
  get: (id) => api.get(`/tests/${id}`).then((r) => r.data),
  updateStatus: (id, data) => api.patch(`/tests/${id}/status`, data).then((r) => r.data),
};
