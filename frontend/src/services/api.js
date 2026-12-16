import axios from 'axios';

const rawApiOrigin = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const resolvedBaseURL = rawApiOrigin
  ? (rawApiOrigin.endsWith('/api') ? rawApiOrigin : `${rawApiOrigin}/api`)
  : '/api';

const api = axios.create({
  baseURL: resolvedBaseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor for unified error formatting
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (
        typeof window !== 'undefined' &&
        !window.location.pathname.startsWith('/login') &&
        !error.config?.url?.includes('/auth/me') &&
        !error.config?.url?.includes('/auth/login')
      ) {
        window.location.href = '/login?expired=1';
      }
    }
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
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  getRegistrationCatalog: () => api.get('/auth/registration-catalog'),
  validateEmailDomain: (email) => api.get('/auth/validate-email', { params: { email } }),
  registerUniversal: (data) => api.post('/auth/register-universal', data),
  register: (data) => api.post('/auth/register-universal', data),
  registerCompany: (data) => api.post('/auth/register-company', data),
  registerHR: (data) => api.post('/auth/invite', { ...data, role: 'HR_MANAGER' }),
  registerEmployee: (data) => api.post('/auth/invite', { ...data, role: 'EMPLOYEE' }),
  registerAnalyst: (data) => api.post('/auth/invite', { ...data, role: 'HR_MANAGER' }),
  verifyEmail: (token) => api.post('/auth/verify-email', { token }),
  requestEmailVerification: (data) => api.post('/auth/resend-verification', data),
  confirmEmailVerification: (data) => api.post('/auth/verify-email', data),
  getEmailVerificationStatus: () => api.get('/auth/me'),
  resendVerification: (email) => api.post('/auth/resend-verification', { email }),
  forgotPassword: (data) => api.post('/auth/forgot-password', typeof data === 'string' ? { email: data } : data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  validateResetToken: (token) => api.get('/auth/invitation-details', { params: { token } }),
  getCompanyUsers: () => api.get('/auth/users'),
  updateUserRole: (id, data) => api.put(`/auth/users/${id}/role`, data),
  updateUserPermissions: (id, data) => api.put(`/auth/users/${id}/role`, data),

  // Invitations
  invite: (data) => api.post('/auth/invite', data),
  getInvitations: (params) => api.get('/auth/invitations', { params }),
  resendInvitation: (id) => api.post(`/auth/invitations/${id}/resend`),
  revokeInvitation: (id) => api.post(`/auth/invitations/${id}/revoke`),
  getInvitationDetails: (token) => api.get('/auth/invitation-details', { params: { token } }),
  acceptInvitation: (data) => api.post('/auth/accept-invitation', data),

  // Phone & OTP
  validatePhone: (data) => api.post('/auth/phone/validate', data),
  sendOtp: (data) => api.post('/auth/phone/send-otp', data),
  verifyOtp: (data) => api.post('/auth/phone/verify-otp', data),
};

export const invitationsAPI = {
  create: (data) => api.post('/auth/invite', data),
  getAll: (params) => api.get('/auth/invitations', { params }),
  resend: (id) => api.post(`/auth/invitations/${id}/resend`),
  revoke: (id) => api.post(`/auth/invitations/${id}/revoke`),
  getByToken: (token) => api.get(`/auth/invitations/validate/${encodeURIComponent(token)}`),
  validate: (token) => api.get(`/auth/invitations/validate/${encodeURIComponent(token)}`),
  accept: (data) => api.post('/auth/accept-invitation', data),
};

export const employeesAPI = {
  getAll: (params) => api.get('/employees', { params }),
  getCountries: () => Promise.resolve({ data: { countries: ['US', 'CA', 'GB', 'DE', 'IN', 'FR', 'AU'] } }),
  getById: (id) => api.get(`/employees/${id}`),
  create: (data) => api.post('/employees', data),
  update: (id, data) => api.put(`/employees/${id}`, data),
  delete: (id) => api.delete(`/employees/${id}`),
  getMyProfile: () => api.get('/employees/me'),
  getMyQuality: () => api.get('/validation/metrics'),
  getTrustProfile: (id) => api.get(`/employees/${id}/trust-profile`),
  getMyTrustProfile: () => api.get('/employees/me/trust-profile'),
  offboard: (id, data) => api.post(`/employees/${id}/offboard`, data),
  getSalary: (id) => api.get(`/employees/${id}/salary`),
  submitSalaryRevision: (id, data) => api.post(`/employees/${id}/salary-revision-request`, data),
  getBankDetails: (id, reveal = false) => api.get(`/employees/${id}/bank-details`, { params: { reveal } }),
  updateBankDetails: (id, data) => api.put(`/employees/${id}/bank-details`, data),
  getDocuments: (id) => api.get(`/employees/${id}/documents`),
  uploadDocument: (id, formData) => api.post(`/employees/${id}/documents`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  deleteDocument: (id, docId) => api.delete(`/employees/${id}/documents/${docId}`),
  exportCsvUrl: '/api/employees/export/csv',
  importCsv: (formData) => api.post('/employees/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
};

export const departmentsAPI = {
  getAll: (params) => api.get('/departments', { params }),
  create: (data) => api.post('/departments', data),
  update: (id, data) => api.put(`/departments/${id}`, data),
  delete: (id) => api.delete(`/departments/${id}`),
};

export const validationAPI = {
  getRules: () => api.get('/validation/rules'),
  triggerRun: (data) => api.post('/validation/run', data || {}),
  getRuns: (params) => api.get('/validation/runs', { params }),
  getRunDetails: (id, params) => api.get(`/validation/runs/${id}`, { params }),
  getMetrics: () => api.get('/validation/metrics'),
  test: (data) => api.post('/validation/test', data || {}),
  getStats: () => api.get('/validation/stats'),
};

export const defectsAPI = {
  getAll: (params) => api.get('/defects', { params }),
  getById: (id) => api.get(`/defects/${id}`),
  updateStatus: (id, data) => api.put(`/defects/${id}/status`, data),
  revalidate: (id) => api.post(`/defects/${id}/revalidate`),
  assign: (id, data) => api.put(`/defects/${id}/assign`, data),
};

export const qualityAPI = {
  getScores: () => api.get('/validation/metrics'),
  triggerScan: (data) => api.post('/validation/run', data || {}),
  getIssues: (params) => api.get('/defects', { params }),
  resolveIssue: (id) => api.post(`/defects/${id}/revalidate`),
  assignIssue: (id, data) => api.put(`/defects/${id}/assign`, data),
  getTeamAssignees: () => api.get('/employees').then(res => ({ data: { assignees: res.data.employees || [] } })),
  getTrends: () => api.get('/validation/metrics'),
  getTargets: () => Promise.resolve({ data: { targets: [] } }),
  saveTarget: (data) => Promise.resolve({ data }),
};

export const payrollAPI = {
  getComponents: () => api.get('/payroll/components'),
  createComponent: (data) => api.post('/payroll/components', data),
  deleteComponent: (id) => api.delete(`/payroll/components/${id}`),
  getPeriods: () => api.get('/payroll/periods'),
  createPeriod: (data) => api.post('/payroll/periods', data),
  getPeriodDetails: (id) => api.get(`/payroll/periods/${id}`),
  calculatePeriod: (id) => api.post(`/payroll/periods/${id}/calculate`),
  transitionPeriod: (id, target_status) => api.post(`/payroll/periods/${id}/transition`, { target_status }),
  addAdjustment: (entryId, data) => api.post(`/payroll/entries/${entryId}/adjustments`, data),
  recordPayment: (entryId, data) => api.post(`/payroll/entries/${entryId}/payment`, data),
  getPayslips: (params) => api.get('/payroll/payslips', { params }),
  getPayslip: (id) => api.get(`/payroll/payslips/${id}`),
  getMyPayslips: () => api.get('/payroll/payslips'),
  getAllPeriods: () => api.get('/payroll/periods'),
  calculatePayroll: (periodId) => api.post(`/payroll/periods/${periodId}/calculate`),
  getPeriodSummary: (periodId) => api.get(`/payroll/periods/${periodId}`),
  getPeriodRecords: (periodId) => api.get(`/payroll/periods/${periodId}`),
  updatePaymentStatus: (entryId, status) => api.post(`/payroll/entries/${entryId}/payment`, { status }),

  // Helpers for Payroll dashboard
  getRecords: (params) => {
    if (params?.period_id) {
      return api.get(`/payroll/periods/${params.period_id}`).then((res) => ({
        data: {
          records: res.data.entries || [],
          total: res.data.entries?.length || 0,
        },
      }));
    }
    return Promise.resolve({ data: { records: [], total: 0 } });
  },
  getSummary: (params) => {
    if (params?.period_id) {
      return api.get(`/payroll/periods/${params.period_id}`).then((res) => ({
        data: res.data.period,
      }));
    }
    return Promise.resolve({ data: {} });
  },
  generateRecords: ({ period_id }) => api.post(`/payroll/periods/${period_id}/calculate`),
  submitRecord: (id) => api.post(`/payroll/entries/${id}/status`, { status: 'submitted' }),
  approveRecord: (id) => api.post(`/payroll/entries/${id}/status`, { status: 'approved' }),
  finalizeRecord: (id) => api.post(`/payroll/entries/${id}/status`, { status: 'finalized' }),
  approveAllInPeriod: (periodId) => api.post(`/payroll/periods/${periodId}/transition`, { target_status: 'approved' }),
  finalizeAllInPeriod: (periodId) => api.post(`/payroll/periods/${periodId}/transition`, { target_status: 'finalized' }),
  updateRecord: (id, data) => api.put(`/payroll/entries/${id}`, data),
  deleteRecord: (id) => api.delete(`/payroll/entries/${id}`),
  confirmPayment: (id, data) => api.post(`/payroll/entries/${id}/payment`, {
    status: data.status || 'payment_confirmed',
    reference: data.payment_reference,
  }),
  getStructures: () => api.get('/payroll/structures'),
  createStructure: (data) => api.post('/payroll/structures', data),
  getMySalary: () => api.get('/payroll/my-salary'),
  exportCsvUrl: '/api/payroll/export/csv',
  downloadPayslipUrl: (id) => `/api/payroll/payslips/${id}`,
};

export const tqmAPI = {
  getOverview: () => api.get('/tqm/overview'),
  getPareto: () => api.get('/tqm/pareto'),
  getImprovement: () => api.get('/tqm/initiatives'),
  getPdca: () => api.get('/tqm/pdca'),
  createPdca: (data) => api.post('/tqm/pdca', data),
  updatePdca: (id, data) => api.put(`/tqm/pdca/${id}`, data),
  getFishbone: () => api.get('/tqm/fishbone'),
  createFishbone: (data) => api.post('/tqm/fishbone', data),
  addFishboneCause: (data) => {
    const analysisId = data.analysis_id || 1;
    return api.post(`/tqm/fishbone/${analysisId}/causes`, data);
  },
  deleteFishboneCause: (causeId) => api.delete(`/tqm/fishbone/causes/${causeId}`),
  saveFishboneConclusion: (data) => api.post('/tqm/fishbone/conclusion', typeof data === 'string' ? { conclusion: data } : data),
  getInitiatives: (params) => api.get('/tqm/initiatives', { params }),
  createInitiative: (data) => api.post('/tqm/initiatives', data),
  updateInitiative: (id, data) => api.put(`/tqm/initiatives/${id}`, data),
  deleteInitiative: (id) => api.delete(`/tqm/initiatives/${id}`),
  addInitiativeAction: (initId, data) => api.post(`/tqm/initiatives/${initId}/actions`, data),
};

export const auditAPI = {
  getLogs: (params) => api.get('/audit', { params }),
  getTrail: (params) => api.get('/audit', { params }),
  getEvents: (params) => api.get('/audit', { params }),
  getHealth: () => api.get('/audit/health'),
  logClientEvent: (data) => api.post('/audit/client-event', data),
};

export const correctionsAPI = {
  getAll: (params) => api.get('/corrections', { params }),
  submit: (data) => api.post('/corrections', data),
  review: (id, data) => api.post(`/corrections/${id}/review`, data),
  cancel: (id) => api.post(`/corrections/${id}/cancel`),
  delete: (id) => api.delete(`/corrections/${id}`),
};

export const reportsAPI = {
  getSummary: () => api.get('/reports/summary'),
  getWorkforceSummary: () => api.get('/reports/summary'),
  getQualitySummary: () => api.get('/reports/summary'),
  getQualityAnalysis: () => api.get('/validation/metrics'),
  getPayrollSummary: () => api.get('/reports/summary'),
  getDeptDistribution: () => api.get('/reports/dept-distribution'),
  getAuditActivity: () => api.get('/reports/audit-activity'),
  getReachTrend: () => api.get('/reports/reach-trend'),
  getDailyActivity: (params) => api.get('/reports/daily-activity', { params }),
  getIndustryWorkforce: () => api.get('/reports/industry-workforce'),
  exportEmployeesCsvUrl: '/api/employees/export/csv',
};

export const notificationsAPI = {
  getAll: () => api.get('/notifications'),
  markRead: (id) => api.post(`/notifications/${id}/read`),
  markAllRead: () => api.post('/notifications/read-all'),
};

export const companyAPI = {
  get: () => api.get('/company'),
  update: (data) => api.put('/company', data),
};

export const settingsAPI = {
  getSettings: () => api.get('/settings'),
  updateSettings: (data) => api.put('/settings', data),
  getCompanySettings: () => api.get('/company'),
  updateCompanySettings: (data) => api.put('/company', data),
  getDepartments: () => api.get('/departments'),
};

export const approvalsAPI = {
  getAll: (params) => api.get('/approvals', { params }),
  getById: (id) => api.get(`/approvals/${id}`),
  approve: (id, data) => api.post(`/approvals/${id}/approve`, data || {}),
  reject: (id, data) => api.post(`/approvals/${id}/reject`, data || {}),
  requestChanges: (id, data) => api.post(`/approvals/${id}/request-changes`, data || {}),
  getStats: () => api.get('/approvals/stats'),
  getPolicies: () => api.get('/approvals/policies'),
  updatePolicies: (data) => api.put('/approvals/policies', data),
};

export const superAdminAPI = {
  getStats: () => api.get('/super-admin/stats'),
  getCompanies: (params) => api.get('/super-admin/companies', { params }),
  getCompany: (id) => api.get(`/super-admin/companies/${id}`),
  approveCompany: (id, data) => api.post(`/super-admin/companies/${id}/approve`, data || {}),
  rejectCompany: (id, data) => api.post(`/super-admin/companies/${id}/reject`, data || {}),
  updateCompanyStatus: (id, data) => api.put(`/super-admin/companies/${id}/status`, data),
  getActivity: (params) => api.get('/super-admin/activity', { params }),
  getAudit: (params) => api.get('/super-admin/activity', { params }),
  getOverview: () => api.get('/super-admin/stats'),
  getAudits: () => api.get('/super-admin/activity'),
};

export const industryAPI = {
  getTemplates: () => api.get('/industry/templates'),
  getWorkspace: () => api.get('/industry/workspace'),
  updateConfig: (data) => api.put('/industry/config', data),
  getDashboardMetrics: () => api.get('/industry/dashboard-metrics'),
  getLocations: (params) => api.get('/industry/locations', { params }),
  createLocation: (data) => api.post('/industry/locations', data),
  updateLocation: (id, data) => api.put(`/industry/locations/${id}`, data),
  archiveLocation: (id) => api.delete(`/industry/locations/${id}`),
};

export const rolesAPI = {
  getPermissions: () => api.get('/roles/permissions'),
  getRoles: () => api.get('/roles'),
  createRole: (data) => api.post('/roles', data),
  updateRole: (id, data) => api.put(`/roles/${id}`, data),
  assignRole: (data) => api.post('/roles/assign', data),
  getAssignmentRequests: (params) => api.get('/roles/assignment-requests', { params }),
  decideAssignmentRequest: (id, data) => api.post(`/roles/assignment-requests/${id}/decide`, data),
  getUserPermissions: (userId) => api.get(`/roles/user-permissions/${userId}`),
  updateUserPermissions: (userId, data) => api.put(`/roles/user-permissions/${userId}`, data),
};

export const workspaceAPI = {
  getSkills: (params) => api.get('/workspace/skills', { params }),
  createSkill: (data) => api.post('/workspace/skills', data),
  deleteSkill: (id) => api.delete(`/workspace/skills/${id}`),
  getEmployeeSkills: (params) => api.get('/workspace/employee-skills', { params }),
  assignEmployeeSkill: (data) => api.post('/workspace/employee-skills', data),
  verifyEmployeeSkill: (id) => api.post(`/workspace/employee-skills/${id}/verify`),
  removeEmployeeSkill: (id) => api.delete(`/workspace/employee-skills/${id}`),
  getCertifications: (params) => api.get('/workspace/certifications', { params }),
  createCertification: (data) => api.post('/workspace/certifications', data),
  verifyCertification: (id) => api.post(`/workspace/certifications/${id}/verify`),
  deleteCertification: (id) => api.delete(`/workspace/certifications/${id}`),
  getTeams: () => api.get('/workspace/teams'),
  createTeam: (data) => api.post('/workspace/teams', data),
  updateTeam: (id, data) => api.put(`/workspace/teams/${id}`, data),
  archiveTeam: (id) => api.delete(`/workspace/teams/${id}`),
  addTeamMember: (teamId, data) => api.post(`/workspace/teams/${teamId}/members`, data),
  removeTeamMember: (teamId, empId) => api.delete(`/workspace/teams/${teamId}/members/${empId}`),
  getAssignments: (params) => api.get('/workspace/assignments', { params }),
  createAssignment: (data) => api.post('/workspace/assignments', data),
  updateAssignment: (id, data) => api.put(`/workspace/assignments/${id}`, data),
  deleteAssignment: (id) => api.delete(`/workspace/assignments/${id}`),
  getWorkload: () => api.get('/workspace/workload'),
};

export const attendanceAPI = {
  getShifts: () => api.get('/attendance/shifts'),
  createShift: (data) => api.post('/attendance/shifts', data),
  deleteShift: (id) => api.delete(`/attendance/shifts/${id}`),
  getShiftAllocations: () => api.get('/attendance/shift-allocations'),
  createShiftAllocation: (data) => api.post('/attendance/shift-allocations', data),
  deleteShiftAllocation: (id) => api.delete(`/attendance/shift-allocations/${id}`),
  getRecords: (params) => api.get('/attendance/records', { params }),
  logRecord: (data) => api.post('/attendance/records', data),
  checkIn: (data) => api.post('/attendance/check-in', data || {}),
  checkOut: () => api.post('/attendance/check-out'),
  getHolidays: () => api.get('/attendance/holidays'),
  createHoliday: (data) => api.post('/attendance/holidays', data),
  getLeaveTypes: () => api.get('/attendance/leave-types'),
  getLeaveBalances: (params) => api.get('/attendance/leave-balances', { params }),
  getLeaveRequests: () => api.get('/attendance/leave-requests'),
  submitLeaveRequest: (data) => api.post('/attendance/leave-requests', data),
  reviewLeaveRequest: (id, data) => api.post(`/attendance/leave-requests/${id}/review`, data),
};

export const geoAPI = {
  getStates: (country) => api.get('/geo/states', { params: { country } }),
  getDistricts: (country, state) => api.get('/geo/districts', { params: { country, state } }),
  getCities: (country, state, district) => api.get('/geo/cities', { params: { country, state, district } }),
  validatePincode: (params) => api.get('/geo/validate-pincode', { params }),
};

export default api;
