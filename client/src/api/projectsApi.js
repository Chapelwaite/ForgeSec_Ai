import api from './axios';

export const projectsApi = {
  list: (params) => api.get('/projects', { params }).then((r) => r.data),
  get: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  create: (data) => api.post('/projects', data).then((r) => r.data),
  update: (id, data) => api.put(`/projects/${id}`, data).then((r) => r.data),
  archive: (id) => api.post(`/projects/${id}/archive`).then((r) => r.data),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data),
  routes: (id) => api.get(`/projects/${id}/routes`).then((r) => r.data),
  models: (id) => api.get(`/projects/${id}/models`).then((r) => r.data),
  tests: (id) => api.get(`/projects/${id}/tests`).then((r) => r.data),
  generateTests: (id, data) => api.post(`/projects/${id}/tests/generate`, data).then((r) => r.data),
  patches: (id) => api.get(`/projects/${id}/patches`).then((r) => r.data),
};
