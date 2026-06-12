import api from './axios';

export const patchesApi = {
  listForProject: (projectId) => api.get(`/projects/${projectId}/patches`).then((r) => r.data),
  get: (id) => api.get(`/patches/${id}`).then((r) => r.data),
  updateStatus: (id, data) => api.patch(`/patches/${id}/status`, data).then((r) => r.data),
};
