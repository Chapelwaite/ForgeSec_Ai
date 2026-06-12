import api from './axios';

export const findingsApi = {
  list: (params) => api.get('/findings', { params }).then((r) => r.data),
  get: (id) => api.get(`/findings/${id}`).then((r) => r.data),
  updateStatus: (id, data) => api.patch(`/findings/${id}/status`, data).then((r) => r.data),
  addEvent: (id, data) => api.post(`/findings/${id}/events`, data).then((r) => r.data),
  generateTest: (id) => api.post(`/findings/${id}/generate-test`).then((r) => r.data),
  generatePatch: (id) => api.post(`/findings/${id}/generate-patch`).then((r) => r.data),
};
