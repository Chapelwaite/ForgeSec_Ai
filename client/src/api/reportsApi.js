import api, { getToken } from './axios';

export const reportsApi = {
  list: (params) => api.get('/reports', { params }).then((r) => r.data),
  create: (data) => api.post('/reports', data).then((r) => r.data),
  remove: (id) => api.delete(`/reports/${id}`).then((r) => r.data),
  // Returns a blob for download.
  download: (id) => api.get(`/reports/${id}/download`, { responseType: 'blob' }).then((r) => r),
  downloadUrl: (id) => `${api.defaults.baseURL}/reports/${id}/download`,
};

// Trigger a browser download of a ready report.
export async function downloadReport(report) {
  const res = await reportsApi.download(report.id);
  const ext = { PDF: 'pdf', JSON: 'json', SARIF: 'sarif', CSV: 'csv' }[report.type] || 'bin';
  const blob = new Blob([res.data]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `forgesec-report-${report.id}.${ext}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
