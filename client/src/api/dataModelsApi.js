import api from './axios';

export const dataModelsApi = {
  list: (projectId) => api.get(`/projects/${projectId}/models`).then((r) => r.data),
  get: (projectId, modelId) => api.get(`/projects/${projectId}/models/${modelId}`).then((r) => r.data),
};
