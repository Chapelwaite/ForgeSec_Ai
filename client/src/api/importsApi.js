import api from './axios';

export const importsApi = {
  sample: (data) => api.post('/imports/sample', data || {}).then((r) => r.data),
  github: (data) => api.post('/imports/github', data).then((r) => r.data),
  zip: (file, fields = {}, onUploadProgress) => {
    const form = new FormData();
    form.append('file', file);
    Object.entries(fields).forEach(([k, v]) => v != null && form.append(k, v));
    return api
      .post('/imports/zip', form, { headers: { 'Content-Type': 'multipart/form-data' }, onUploadProgress })
      .then((r) => r.data);
  },
  status: (projectId) => api.get(`/imports/${projectId}/status`).then((r) => r.data),
};
