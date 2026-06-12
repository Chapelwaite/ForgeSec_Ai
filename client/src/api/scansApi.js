import api from './axios';

export const scansApi = {
  list: (params) => api.get('/scans', { params }).then((r) => r.data),
  get: (id) => api.get(`/scans/${id}`).then((r) => r.data),
  create: (data) => api.post('/scans', data).then((r) => r.data),
  cancel: (id) => api.post(`/scans/${id}/cancel`).then((r) => r.data),
  jobs: (id) => api.get(`/scans/${id}/jobs`).then((r) => r.data),
  logs: (id) => api.get(`/scans/${id}/logs`).then((r) => r.data),
};
