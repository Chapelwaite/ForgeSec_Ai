import api from './axios';

export const routeMapApi = {
  list: (projectId) => api.get(`/projects/${projectId}/routes`).then((r) => r.data),
  get: (projectId, routeId) => api.get(`/projects/${projectId}/routes/${routeId}`).then((r) => r.data),
};
