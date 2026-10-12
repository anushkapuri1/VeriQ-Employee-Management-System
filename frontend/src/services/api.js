import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for unified error formatting
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const errorMsg =
      error.response?.data?.error ||
      error.response?.data?.message ||
      (error.response?.data?.errors ? Object.values(error.response.data.errors).join(', ') : null) ||
      error.message ||
      'An unexpected network error occurred';
    return Promise.reject({ ...error, formattedMessage: errorMsg });
  }
);

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (data) => api.post('/auth/register', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
};

export const employeesAPI = {
  getAll: (params) => api.get('/employees', { params }),
  getById: (id) => api.get(`/employees/${id}`),
  create: (data) => api.post('/employees', data),
  update: (id, data) => api.put(`/employees/${id}`, data),
  delete: (id) => api.delete(`/employees/${id}`),
  exportCsvUrl: '/api/employees/export',
  importCsv: (formData) =>
    api.post('/employees/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export const departmentsAPI = {
  getAll: () => api.get('/departments'),
  create: (data) => api.post('/departments', data),
  update: (id, data) => api.put(`/departments/${id}`, data),
  delete: (id) => api.delete(`/departments/${id}`),
};

export const qualityAPI = {
  getScores: () => api.get('/quality/scores'),
  triggerScan: () => api.post('/quality/scan'),
  getIssues: (params) => api.get('/quality/issues', { params }),
  resolveIssue: (id, data) => api.put(`/quality/issues/${id}/resolve`, data),
  getTrends: () => api.get('/quality/trends'),
  getTargets: () => api.get('/quality/targets'),
  saveTarget: (data) => api.post('/quality/targets', data),
};

export const validationAPI = {
  test: (data) => api.post('/validate/test', data),
  getStats: () => api.get('/validate/stats'),
};

export const tqmAPI = {
  getOverview: () => api.get('/tqm/overview'),
  getPareto: () => api.get('/tqm/pareto'),
  getImprovement: () => api.get('/tqm/improvement'),
  getPdca: () => api.get('/tqm/pdca'),
  getFishbone: () => api.get('/tqm/fishbone'),
  addFishboneCause: (data) => api.post('/tqm/fishbone', data),
  deleteFishboneCause: (id) => api.delete(`/tqm/fishbone/${id}`),
  saveFishboneConclusion: (data) => api.post('/tqm/fishbone/conclusion', data),
  getInitiatives: (params) => api.get('/tqm/initiatives', { params }),
  createInitiative: (data) => api.post('/tqm/initiatives', data),
  updateInitiative: (id, data) => api.put(`/tqm/initiatives/${id}`, data),
  deleteInitiative: (id) => api.delete(`/tqm/initiatives/${id}`),
};

export const auditAPI = {
  getLogs: (params) => api.get('/audit/logs', { params }),
};

export const reportsAPI = {
  getSummary: () => api.get('/reports/summary'),
  getDeptDistribution: () => api.get('/reports/department-distribution'),
  getQualityAnalysis: () => api.get('/reports/quality-analysis'),
  getAuditActivity: () => api.get('/reports/audit-activity'),
  getReachTrend: () => api.get('/reports/reach-trend'),
};

export const settingsAPI = {
  getSettings: () => api.get('/settings'),
  updateSettings: (data) => api.put('/settings', data),
};

export default api;
