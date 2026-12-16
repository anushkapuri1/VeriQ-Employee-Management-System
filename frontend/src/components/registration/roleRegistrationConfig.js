// Declarative Role-Based Dynamic Registration Configuration Engine

export const EMPLOYMENT_TYPE_OPTIONS = [
  { value: 'full_time', label: 'Full-Time' },
  { value: 'part_time', label: 'Part-Time' },
  { value: 'contract', label: 'Contract' },
  { value: 'intern', label: 'Intern' },
];

export const AUDIT_SCOPE_SUGGESTIONS = [
  'HR & Attendance Compliance',
  'Data Quality & TQM Audits',
  'Payroll & Financial Controls',
  'Full Workspace Compliance Audit',
];

export const ROLE_REGISTRATION_CONFIGS = {
  company_owner: {
    key: 'company_owner',
    label: 'Company Owner',
    flowType: 'new_company',
    stepTitle: 'Organization Setup',
    stepDescription: 'Register your organization profile, company size, location hierarchy, and ownership contact details.',
    suggestedDesignations: [
      'Founder & CEO',
      'Managing Director',
      'Business Owner',
      'Co-Founder',
      'Director',
    ],
    fields: {
      isCompanySetup: true,
    },
    securityNotice: 'Company registration undergoes email ownership verification and VeriQ Super Admin approval before workspace activation.',
  },

  company_admin: {
    key: 'company_admin',
    label: 'Company Admin',
    flowType: 'join_company',
    stepTitle: 'Company Admin Onboarding',
    stepDescription: 'Join an existing organization through an authorized Company Owner or Administrator invitation.',
    departmentLabel: 'Department (Optional)',
    suggestedDesignations: [
      'Company Administrator',
      'Workspace Administrator',
      'Operations Admin',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'Company Admin permissions must be authorized by the Company Owner or an existing authorized Company Administrator according to company policy.',
  },

  hr_manager: {
    key: 'hr_manager',
    label: 'HR Manager',
    flowType: 'join_company',
    stepTitle: 'HR Manager Onboarding',
    stepDescription: 'Verify your company invitation to join HR Operations with your HR department and designation.',
    departmentLabel: 'HR Department',
    suggestedDesignations: [
      'HR Manager',
      'HR Executive',
      'HR Generalist',
      'HR Business Partner',
      'HR Coordinator',
      'Senior HR Manager',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showEmploymentType: true,
    },
    securityNotice: 'HR Manager accounts manage workforce and data quality operations while sensitive salary and banking data remain restricted by financial access policy.',
  },

  accountant: {
    key: 'accountant',
    label: 'Accountant',
    flowType: 'join_company',
    stepTitle: 'Accountant Onboarding',
    stepDescription: 'Join an existing organization through an authorized invitation for Finance, Accounting, and Payroll.',
    departmentLabel: 'Finance & Accounts Department',
    branchLabel: 'Branch (Optional)',
    employeeIdLabel: 'Employee ID (Optional / If Assigned)',
    suggestedDesignations: [
      'Accountant',
      'Senior Accountant',
      'Finance Executive',
      'Payroll Accountant',
      'Payroll Manager',
      'Finance Controller',
      'Accounts Executive',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showEmployeeId: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'The Accountant must join an existing company through an authorized invitation. Authorized financial permissions are granted after verification and approval.',
  },

  finance_manager: {
    key: 'finance_manager',
    label: 'Finance / Payroll Manager',
    flowType: 'join_company',
    stepTitle: 'Finance Manager Onboarding',
    stepDescription: 'Join an existing organization through an authorized invitation for Finance and Payroll management.',
    departmentLabel: 'Finance & Accounts Department',
    branchLabel: 'Branch (Optional)',
    employeeIdLabel: 'Employee ID (Optional / If Assigned)',
    suggestedDesignations: [
      'Payroll Manager',
      'Finance Controller',
      'Accountant',
      'Senior Accountant',
      'Finance Executive',
      'Payroll Accountant',
      'Accounts Executive',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showEmployeeId: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'Authorized financial and payroll permissions apply strictly after invitation verification and Company Owner / Admin policy approval.',
  },

  department_head: {
    key: 'department_head',
    label: 'Department Head',
    flowType: 'join_company',
    stepTitle: 'Department Head Onboarding',
    stepDescription: 'Verify your invitation and select the company department and branch you oversee.',
    departmentLabel: 'Department Selection',
    branchLabel: 'Branch / Location (Optional)',
    suggestedDesignations: [
      'Department Head',
      'Head of Engineering',
      'Academic HOD',
      'Clinical Head',
      'Operations Head',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showRoleAuthStatus: true,
      showIndustrySuggestions: true,
    },
    securityNotice: 'Department options load dynamically from your invited company. Department-level access is confirmed by company administrators.',
  },

  team_leader: {
    key: 'team_leader',
    label: 'Team Leader / Supervisor',
    flowType: 'join_company',
    stepTitle: 'Team Leader Onboarding',
    stepDescription: 'Connect with your invited organization and specify your team/unit and reporting manager.',
    departmentLabel: 'Department',
    suggestedDesignations: [
      'Team Leader',
      'Shift Supervisor',
      'Floor Supervisor',
      'Production Supervisor',
      'Technical Lead',
    ],
    fields: {
      showDepartment: true,
      showTeamUnit: true,
      showDesignation: true,
      showReportingManager: true,
      showIndustrySuggestions: true,
    },
    securityNotice: 'Supervisory access is scoped to your assigned department and team upon Company Admin verification.',
  },

  it_admin: {
    key: 'it_admin',
    label: 'IT Administrator',
    flowType: 'join_company',
    stepTitle: 'IT Administrator Onboarding',
    stepDescription: 'Join your invited organization’s IT team and confirm your assigned branch or office location.',
    departmentLabel: 'IT Department',
    branchLabel: 'Assigned Branch or Location',
    suggestedDesignations: [
      'IT Administrator',
      'Systems Administrator',
      'Network & Security Admin',
      'Desktop Support Lead',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'IT Administrator privileges apply strictly inside your invited company workspace; platform Super Admin privileges cannot be granted through company registration.',
  },

  recruitment_manager: {
    key: 'recruitment_manager',
    label: 'Recruitment Manager',
    flowType: 'join_company',
    stepTitle: 'Recruitment Onboarding',
    stepDescription: 'Join your invited company’s Recruitment / HR team using your official invitation.',
    departmentLabel: 'Recruitment / HR Department',
    branchLabel: 'Assigned Branch (Optional)',
    suggestedDesignations: [
      'Recruitment Manager',
      'Talent Acquisition Lead',
      'Technical Recruiter',
      'HR Staffing Specialist',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'Recruitment accounts require an authorized company invitation and operate within company-scoped HR permissions.',
  },

  auditor: {
    key: 'auditor',
    label: 'Auditor / Compliance Officer',
    flowType: 'join_company',
    stepTitle: 'Auditor Onboarding',
    stepDescription: 'Join an organization via invitation and confirm your Compliance / Audit Department and audit scope.',
    departmentLabel: 'Compliance / Audit Department',
    suggestedDesignations: [
      'Internal Auditor',
      'Compliance Officer',
      'Data Quality Auditor',
      'Payroll Compliance Officer',
    ],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showAuditScope: true,
      showRoleAuthStatus: true,
    },
    securityNotice: 'Auditor / Compliance Officer access is strictly restricted to authorized compliance records within your invited company.',
  },

  employee: {
    key: 'employee',
    label: 'Employee',
    flowType: 'join_company',
    stepTitle: 'Employee Onboarding',
    stepDescription: 'Enter your company invitation code or link to activate your self-service employee workspace.',
    departmentLabel: 'Department',
    branchLabel: 'Branch / Location (Optional)',
    employeeIdLabel: 'Employee ID (If Assigned)',
    suggestedDesignations: [
      'Software Developer',
      'Store Associate',
      'Sales Executive',
      'Staff Nurse',
      'Operations Associate',
    ],
    fields: {
      showEmployeeId: true,
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showEmploymentType: true,
      showIndustrySuggestions: true,
    },
    securityNotice: 'Employees can access only their own personal profile, attendance, correction requests, and payslips.',
  },

  other_custom: {
    key: 'other_custom',
    label: 'Other / Custom Role',
    flowType: 'join_company',
    stepTitle: 'Custom Role Onboarding',
    stepDescription: 'Join an existing organization through your company invitation while submitting your custom designation for admin mapping.',
    departmentLabel: 'Department',
    branchLabel: 'Branch / Location (Optional)',
    suggestedDesignations: [],
    fields: {
      showDepartment: true,
      showDesignation: true,
      showBranch: true,
      showRoleAuthStatus: true,
      showIndustrySuggestions: true,
      isCustomNotice: true,
    },
    securityNotice: 'Your custom designation does not automatically grant system permissions. Your organization administrator must assign the appropriate access.',
  },
};

export function getRoleRegistrationConfig(roleKey) {
  return ROLE_REGISTRATION_CONFIGS[roleKey] || ROLE_REGISTRATION_CONFIGS.other_custom;
}

export function isNewCompanyRole(roleKey) {
  return getRoleRegistrationConfig(roleKey).flowType === 'new_company';
}

export const INDIAN_STATES_AND_UTS_FALLBACK = [
  // 28 States
  { name: 'Andhra Pradesh', type: 'State' },
  { name: 'Arunachal Pradesh', type: 'State' },
  { name: 'Assam', type: 'State' },
  { name: 'Bihar', type: 'State' },
  { name: 'Chhattisgarh', type: 'State' },
  { name: 'Goa', type: 'State' },
  { name: 'Gujarat', type: 'State' },
  { name: 'Haryana', type: 'State' },
  { name: 'Himachal Pradesh', type: 'State' },
  { name: 'Jharkhand', type: 'State' },
  { name: 'Karnataka', type: 'State' },
  { name: 'Kerala', type: 'State' },
  { name: 'Madhya Pradesh', type: 'State' },
  { name: 'Maharashtra', type: 'State' },
  { name: 'Manipur', type: 'State' },
  { name: 'Meghalaya', type: 'State' },
  { name: 'Mizoram', type: 'State' },
  { name: 'Nagaland', type: 'State' },
  { name: 'Odisha', type: 'State' },
  { name: 'Punjab', type: 'State' },
  { name: 'Rajasthan', type: 'State' },
  { name: 'Sikkim', type: 'State' },
  { name: 'Tamil Nadu', type: 'State' },
  { name: 'Telangana', type: 'State' },
  { name: 'Tripura', type: 'State' },
  { name: 'Uttar Pradesh', type: 'State' },
  { name: 'Uttarakhand', type: 'State' },
  { name: 'West Bengal', type: 'State' },
  // 8 Union Territories
  { name: 'Andaman and Nicobar Islands', type: 'Union Territory' },
  { name: 'Chandigarh', type: 'Union Territory' },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'Union Territory' },
  { name: 'Delhi', type: 'Union Territory' },
  { name: 'Jammu and Kashmir', type: 'Union Territory' },
  { name: 'Ladakh', type: 'Union Territory' },
  { name: 'Lakshadweep', type: 'Union Territory' },
  { name: 'Puducherry', type: 'Union Territory' },
];
