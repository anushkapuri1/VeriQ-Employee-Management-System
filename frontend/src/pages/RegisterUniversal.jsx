import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck, User, Mail, Phone, Lock, Eye, EyeOff, ArrowRight, ArrowLeft,
  CheckCircle2, AlertCircle, Building2, Briefcase, KeyRound, Globe, Sparkles,
  Check, Layers, Sun, Moon
} from 'lucide-react';
import { authAPI, invitationsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import CountrySelect from '../components/ui/CountrySelect';
import { getCountryByName } from '../utils/countries';
import { validateFullName, validateEmail, validatePassword, validatePhone } from '../utils/validators';

const DEFAULT_ROLES = [
  { key: 'company_owner', label: 'Company Owner' },
  { key: 'company_admin', label: 'Company Admin' },
  { key: 'hr_manager', label: 'HR Manager' },
  { key: 'department_head', label: 'Department Head' },
  { key: 'team_leader', label: 'Team Leader / Supervisor' },
  { key: 'finance_manager', label: 'Finance / Payroll Manager' },
  { key: 'it_admin', label: 'IT Administrator' },
  { key: 'recruitment_manager', label: 'Recruitment Manager' },
  { key: 'auditor', label: 'Auditor / Compliance Officer' },
  { key: 'employee', label: 'Employee' },
  { key: 'other_custom', label: 'Other / Custom Role' },
];

const DEFAULT_INDUSTRIES = [
  {
    key: 'it_software',
    label: 'IT & Software',
    suggested_designations: [
      { title: 'Project Manager' }, { title: 'Software Developer' }, { title: 'QA Engineer' },
      { title: 'UI/UX Designer' }, { title: 'DevOps Engineer' }, { title: 'Technical Lead' }
    ]
  },
  {
    key: 'retail',
    label: 'Shopping Mall / Retail',
    suggested_designations: [
      { title: 'Mall Manager' }, { title: 'Store Manager' }, { title: 'Cashier' },
      { title: 'Sales Executive' }, { title: 'Security Supervisor' }
    ]
  },
  {
    key: 'healthcare',
    label: 'Healthcare / Hospital',
    suggested_designations: [
      { title: 'Hospital Administrator' }, { title: 'Medical Superintendent' }, { title: 'Doctor' },
      { title: 'Nurse' }, { title: 'Nursing Supervisor' }, { title: 'Lab Technician' }
    ]
  },
  {
    key: 'hospitality',
    label: 'Hotel / Hospitality',
    suggested_designations: [
      { title: 'General Manager' }, { title: 'Front Office Manager' }, { title: 'Housekeeping Manager' },
      { title: 'Chef' }, { title: 'Restaurant Manager' }
    ]
  },
  {
    key: 'manufacturing',
    label: 'Manufacturing / Factory',
    suggested_designations: [
      { title: 'Plant Manager' }, { title: 'Production Manager' }, { title: 'Machine Operator' },
      { title: 'Safety Officer' }, { title: 'Quality Control Manager' }
    ]
  },
  {
    key: 'education',
    label: 'Education',
    suggested_designations: [
      { title: 'Principal' }, { title: 'HOD' }, { title: 'Teacher' },
      { title: 'Professor' }, { title: 'Academic Coordinator' }, { title: 'Librarian' }
    ]
  },
  {
    key: 'banking',
    label: 'Banking / Finance',
    suggested_designations: [
      { title: 'Branch Manager' }, { title: 'Relationship Manager' }, { title: 'Compliance Officer' }, { title: 'Credit Analyst' }
    ]
  },
  {
    key: 'logistics',
    label: 'Logistics / Warehouse',
    suggested_designations: [
      { title: 'Warehouse Manager' }, { title: 'Fleet Supervisor' }, { title: 'Dispatch Coordinator' }, { title: 'Delivery Executive' }
    ]
  },
  {
    key: 'construction',
    label: 'Construction',
    suggested_designations: [
      { title: 'Site Engineer' }, { title: 'Site Supervisor' }, { title: 'Safety Engineer' }, { title: 'Project Director' }
    ]
  },
  {
    key: 'other',
    label: 'Other',
    suggested_designations: [
      { title: 'Operations Manager' }, { title: 'Department Lead' }, { title: 'Coordinator' }
    ]
  },
];

const COMPANY_SIZES = ['1-25', '26-100', '101-500', '501-2000', '2000+'];

const STEPS = [
  { id: 1, title: 'Personal Info' },
  { id: 2, title: 'Role & Designation' },
  { id: 3, title: 'Industry' },
  { id: 4, title: 'Organization' },
];

function extractToken(raw) {
  const s = (raw || '').trim();
  if (!s) return '';
  try {
    if (s.includes('http://') || s.includes('https://') || s.includes('?token=')) {
      const url = new URL(s.startsWith('http') ? s : `https://veriq.local${s.startsWith('/') ? '' : '/'}${s}`);
      return (url.searchParams.get('token') || url.searchParams.get('t') || s.split('/invitation/').pop() || '').trim();
    }
    if (s.includes('/invitation/')) {
      return s.split('/invitation/').pop().split('?')[0].trim();
    }
  } catch {
    // Fallback to raw string
  }
  return s;
}

export default function RegisterUniversal({ initialMode }) {
  const navigate = useNavigate();
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const { registerUniversal } = useAuth();
  const toast = useToast();
  const { theme, toggleTheme } = useTheme();

  const urlToken = paramToken || searchParams.get('token') || '';
  const urlMode = initialMode || searchParams.get('mode') || (urlToken ? 'join_company' : '');

  const [step, setStep] = useState(1);
  const [catalogRoles, setCatalogRoles] = useState(DEFAULT_ROLES);
  const [catalogIndustries, setCatalogIndustries] = useState(DEFAULT_INDUSTRIES);

  // Step 1 — Personal Information
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneCountryName, setPhoneCountryName] = useState('India');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Step 2 — Role Selection
  const [selectedRoleKey, setSelectedRoleKey] = useState('company_owner');
  const [userDesignation, setUserDesignation] = useState('');

  // Step 3 — Industry Selection
  const [industryKey, setIndustryKey] = useState('it_software');
  const [customIndustryName, setCustomIndustryName] = useState('');

  // Step 4 — Organization Information
  const [registrationType, setRegistrationType] = useState(urlMode === 'join_company' ? 'join_company' : 'new_company');
  // 4A — Register New Company
  const [companyName, setCompanyName] = useState('');
  const [companySize, setCompanySize] = useState('26-100');
  const [companyCountry, setCompanyCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [website, setWebsite] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [repTitle, setRepTitle] = useState('');

  // 4B — Join Existing Company
  const [inviteInput, setInviteInput] = useState(urlToken);
  const [verifyingInvite, setVerifyingInvite] = useState(false);
  const [verifiedInvite, setVerifiedInvite] = useState(null);
  const [inviteError, setInviteError] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedOutcome, setSubmittedOutcome] = useState(null);

  useEffect(() => {
    authAPI.getRegistrationCatalog()
      .then((res) => {
        if (Array.isArray(res.data?.roles) && res.data.roles.length) {
          setCatalogRoles(res.data.roles);
        }
        if (Array.isArray(res.data?.industries) && res.data.industries.length) {
          setCatalogIndustries(res.data.industries);
        }
      })
      .catch(() => {
        // Silent fallback to built-in catalog
      });
  }, []);

  const verifyInvitationCode = async (rawTokenValue) => {
    const cleanToken = extractToken(rawTokenValue);
    if (!cleanToken) {
      setInviteError('Please paste an invitation code or secure invitation link.');
      setVerifiedInvite(null);
      return null;
    }
    try {
      setVerifyingInvite(true);
      setInviteError('');
      const res = await invitationsAPI.validate(cleanToken);
      const data = res.data;
      setVerifiedInvite({ ...data, token: cleanToken });
      setRegistrationType('join_company');
      if (data.email && !email) setEmail(data.email);
      if (data.employee_name && !fullName) setFullName(data.employee_name);
      if (data.company_industry) setIndustryKey(data.company_industry);
      if (data.designation && !userDesignation) setUserDesignation(data.designation);
      if (data.department_id) setDepartmentId(String(data.department_id));
      if (data.role === 'hr_manager' && selectedRoleKey === 'company_owner') setSelectedRoleKey('hr_manager');
      else if (data.role === 'employee' && selectedRoleKey === 'company_owner') setSelectedRoleKey('employee');
      return data;
    } catch (err) {
      setVerifiedInvite(null);
      const msg = err.formattedMessage || 'Invalid or expired invitation code.';
      setInviteError(msg);
      return null;
    } finally {
      setVerifyingInvite(false);
    }
  };

  useEffect(() => {
    if (urlToken) {
      setInviteInput(urlToken);
      verifyInvitationCode(urlToken);
    }
  }, [urlToken]);

  const phoneCountryObj = getCountryByName(phoneCountryName) || { dial: '+91', code: 'IN' };
  const selectedIndustryObj = useMemo(
    () => catalogIndustries.find((ind) => ind.key === industryKey) || DEFAULT_INDUSTRIES[0],
    [catalogIndustries, industryKey]
  );

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumOrSym = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const pwMatches = password.length > 0 && password === confirmPassword;

  const validateStep = (targetStep) => {
    const nextErrors = {};
    if (targetStep === 1) {
      const nameChk = validateFullName(fullName);
      if (!nameChk.valid) nextErrors.fullName = nameChk.message;

      const emailChk = validateEmail(email);
      if (!emailChk.valid) nextErrors.email = emailChk.message;

      const phoneChk = validatePhone(phone, phoneCountryObj.dial);
      if (!phoneChk.valid) nextErrors.phone = phoneChk.message;

      const pwChk = validatePassword(password);
      if (!pwChk.valid) nextErrors.password = pwChk.message;

      if (!confirmPassword) nextErrors.confirmPassword = 'Please confirm your password';
      else if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match';
    }

    if (targetStep === 2) {
      if (!selectedRoleKey) nextErrors.selectedRoleKey = 'Please choose your role in the organization';
      if (selectedRoleKey === 'other_custom' && !userDesignation.trim()) {
        nextErrors.userDesignation = 'Please enter your custom designation';
      }
    }

    if (targetStep === 3) {
      if (!industryKey) nextErrors.industryKey = 'Please select an industry';
      if (industryKey === 'other' && !customIndustryName.trim()) {
        nextErrors.customIndustryName = 'Please enter your organization industry name';
      }
    }

    if (targetStep === 4) {
      if (registrationType === 'new_company') {
        if (!companyName.trim() || companyName.trim().length < 2) {
          nextErrors.companyName = 'Company name must be at least 2 characters';
        }
        const compEmail = officialEmail.trim() || email.trim();
        const emailChk = validateEmail(compEmail);
        if (!emailChk.valid) nextErrors.officialEmail = 'Valid official company email is required';
        if (!(ownerName.trim() || fullName.trim())) {
          nextErrors.ownerName = 'Owner / Authorized representative name is required';
        }
      } else {
        if (!verifiedInvite) {
          nextErrors.inviteInput = inviteError || 'You must verify a valid company invitation code or link before joining.';
        } else if (verifiedInvite.email && email.trim().toLowerCase() !== verifiedInvite.email.toLowerCase()) {
          nextErrors.email = `Work email (${email.trim()}) must match invitation email (${verifiedInvite.email}).`;
        }
      }

      if (!termsAccepted) {
        nextErrors.termsAccepted = 'You must accept the VeriQ Terms of Service and Privacy Policy.';
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      if (step === 2 && (selectedRoleKey === 'employee' || selectedRoleKey === 'hr_manager' || selectedRoleKey === 'other_custom') && !urlToken && verifiedInvite) {
        setRegistrationType('join_company');
      }
      setStep((s) => Math.min(4, s + 1));
    }
  };

  const handleBack = () => {
    setErrors({});
    setStep((s) => Math.max(1, s - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(4)) return;

    try {
      setSubmitting(true);
      const formattedPhone = phone.trim().startsWith('+')
        ? phone.trim()
        : `${phoneCountryObj.dial}${phone.trim().replace(/^0+/, '')}`;

      const payload = {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: formattedPhone,
        phone_country: phoneCountryObj.code || 'IN',
        password,
        confirm_password: confirmPassword,
        selected_role_key: selectedRoleKey,
        user_designation: userDesignation.trim() || undefined,
        industry_key: industryKey,
        custom_industry_name: industryKey === 'other' ? customIndustryName.trim() : undefined,
        registration_type: registrationType,
        terms_accepted: termsAccepted,
      };

      if (registrationType === 'new_company') {
        payload.company_name = companyName.trim();
        payload.company_size = companySize;
        payload.country = companyCountry;
        payload.state = stateName.trim() || undefined;
        payload.city = city.trim() || undefined;
        payload.address = address.trim() || undefined;
        payload.official_email = (officialEmail.trim() || email.trim()).toLowerCase();
        payload.contact_number = (contactNumber.trim() || formattedPhone);
        payload.website = website.trim() || undefined;
        payload.owner_name = (ownerName.trim() || fullName.trim());
        payload.owner_email = (ownerEmail.trim() || email.trim()).toLowerCase();
        payload.authorized_rep_title = repTitle.trim() || userDesignation.trim() || undefined;
      } else {
        payload.invitation_token = verifiedInvite?.token || extractToken(inviteInput);
        if (departmentId) payload.department_id = Number(departmentId);
      }

      const result = await registerUniversal(payload);
      toast.success(result.message || 'Account created successfully.');

      if (result.registration_type === 'join_company') {
        navigate('/');
      } else {
        setSubmittedOutcome(result);
      }
    } catch (err) {
      const msg = err.formattedMessage || 'Registration failed. Please check your details.';
      setErrors({ submit: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedOutcome) {
    return (
      <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-lg w-full bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#1E2E4A] rounded-3xl p-8 shadow-xl space-y-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#138A83]/15 text-[#138A83] dark:text-[#55C7BA] flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl font-extrabold text-[#172554] dark:text-white">
              Registration Submitted
            </h1>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Your company registration request for <strong className="text-[#172554] dark:text-white">{submittedOutcome.company?.name}</strong> has been created under the <strong className="text-[#356AE6]">{selectedIndustryObj.label}</strong> workspace template.
            </p>
          </div>

          <div className="bg-[#EAF3FF] dark:bg-[#171F30] rounded-2xl p-4 text-left space-y-2.5 text-xs">
            <div className="font-heading font-bold uppercase tracking-wider text-[#356AE6] dark:text-[#7AA2FF]">
              Activation Checklist
            </div>
            <div className="flex items-center gap-2 text-[#172554] dark:text-slate-200">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center font-bold">1</span>
              <span><strong>Email Verification Pending:</strong> Check <code>{submittedOutcome.user?.email}</code> for your verification link.</span>
            </div>
            <div className="flex items-center gap-2 text-[#172554] dark:text-slate-200">
              <span className="w-5 h-5 rounded-full bg-blue-500/20 text-[#356AE6] dark:text-[#7AA2FF] flex items-center justify-center font-bold">2</span>
              <span><strong>Company Approval Pending:</strong> VeriQ Super Admin reviews verified company details before full workspace activation.</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Link
              to="/verify-email"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-[#DCE5F2] dark:border-[#1E2E4A] text-sm font-bold text-[#172554] dark:text-white hover:bg-[#EAF3FF] dark:hover:bg-[#1C273A] transition"
            >
              <Mail className="w-4 h-4 text-[#356AE6]" />
              Verify Email
            </Link>
            <Link
              to="/login"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#356AE6] hover:bg-[#2A58C8] text-white text-sm font-bold shadow-md transition"
            >
              Go to Sign In
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] text-[#172554] dark:text-[#F5F8FF] flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 transition-colors">
      {/* Top Bar */}
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between mb-6">
        <Link to="/login" className="inline-flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-[#356AE6] text-white flex items-center justify-center shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="font-heading font-extrabold text-xl tracking-tight text-[#172554] dark:text-white">
              Veri<span className="text-[#138A83] dark:text-[#55C7BA]">Q</span>
            </span>
            <p className="text-[11px] font-medium text-[#52627A] dark:text-slate-400">
              Multi-Industry Workforce Platform
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl bg-white dark:bg-[#1C273A] border border-[#DCE5F2] dark:border-[#2A3B58] text-[#52627A] dark:text-slate-300 hover:border-[#356AE6] transition"
            title="Toggle Light / Dark theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl bg-white dark:bg-[#1C273A] border border-[#DCE5F2] dark:border-[#2A3B58] text-xs font-bold text-[#356AE6] dark:text-[#7AA2FF] hover:bg-[#EAF3FF] dark:hover:bg-[#23314A] transition"
          >
            Sign In
          </Link>
        </div>
      </div>

      {/* Main Split Card */}
      <div className="max-w-5xl w-full mx-auto bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#1E2E4A] rounded-3xl shadow-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Branded Sidebar */}
        <aside className="lg:col-span-4 bg-[#EAF3FF] dark:bg-[#171F30] p-6 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#DCE5F2] dark:border-[#1E2E4A]">
          <div className="space-y-6">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#356AE6]/15 text-[#356AE6] dark:text-[#7AA2FF] mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                Universal Account Onboarding
              </span>
              <h1 className="font-heading text-2xl font-extrabold text-[#172554] dark:text-white leading-snug">
                Create Your VeriQ Account
              </h1>
              <p className="text-xs text-[#475569] dark:text-slate-300 mt-2 leading-relaxed">
                One entry point for every organization, department lead, HR manager, specialist, and employee across 10+ industries.
              </p>
            </div>

            {/* Vertical Progress Indicator */}
            <nav className="space-y-3" aria-label="Registration Steps">
              {STEPS.map((s) => {
                const isDone = step > s.id;
                const isActive = step === s.id;
                return (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 p-2.5 rounded-xl transition ${
                      isActive
                        ? 'bg-white dark:bg-[#1C273A] shadow-sm border border-[#356AE6]/30'
                        : 'opacity-80'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        isDone
                          ? 'bg-[#138A83] text-white'
                          : isActive
                          ? 'bg-[#356AE6] text-white'
                          : 'bg-[#DCE5F2] dark:bg-[#26354E] text-[#52627A] dark:text-slate-400'
                      }`}
                    >
                      {isDone ? <Check className="w-4 h-4" /> : s.id}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-[#172554] dark:text-white">{s.title}</div>
                      <div className="text-[11px] text-[#52627A] dark:text-slate-400">
                        {isDone ? 'Completed' : isActive ? 'In Progress' : 'Upcoming'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </nav>

            {verifiedInvite && (
              <div className="p-3.5 rounded-2xl bg-[#138A83]/15 border border-[#138A83]/30 text-xs space-y-1">
                <div className="font-bold text-[#138A83] dark:text-[#55C7BA] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" /> Verified Organization Invite
                </div>
                <div className="font-semibold text-[#172554] dark:text-white">{verifiedInvite.company_name}</div>
                <div className="text-[11px] text-[#475569] dark:text-slate-300">
                  Industry: {verifiedInvite.company_industry_label || verifiedInvite.company_industry}
                </div>
              </div>
            )}
          </div>

          <div className="pt-6 mt-6 border-t border-[#DCE5F2] dark:border-[#26354E] text-[11px] text-[#52627A] dark:text-slate-400 leading-relaxed">
            Privileged system roles cannot be self-granted during registration. Invitations and Super Admin / Company Admin reviews enforce least-privilege isolation.
          </div>
        </aside>

        {/* Right Form Panel */}
        <form onSubmit={handleSubmit} noValidate className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            {errors.submit && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errors.submit}</span>
              </div>
            )}

            {/* STEP 1 — PERSONAL INFORMATION */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 1 — Personal Information
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Provide your verified work contact details and secure account credentials.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs font-semibold">Full Name <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Anushka Sharma"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>
                    {errors.fullName && <p className="text-xs text-rose-500">{errors.fullName}</p>}
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-xs font-semibold">Work Email <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>
                    {errors.email && <p className="text-xs text-rose-500">{errors.email}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Country Code <span className="text-rose-500">*</span></label>
                    <CountrySelect
                      value={phoneCountryName}
                      onChange={(c) => setPhoneCountryName(c.name)}
                      showDialCode={true}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Phone Number <span className="text-rose-500">*</span></label>
                    <div className="relative flex">
                      <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-[#DCE5F2] dark:border-[#2A3B58] bg-[#EAF3FF] dark:bg-[#1C273A] text-xs font-mono font-bold">
                        {phoneCountryObj.dial}
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210"
                        className="w-full px-3.5 py-2.5 rounded-r-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                    </div>
                    {errors.phone && <p className="text-xs text-rose-500">{errors.phone}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Password <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3 text-slate-400">
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && <p className="text-xs text-rose-500">{errors.password}</p>}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Confirm Password <span className="text-rose-500">*</span></label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type={showConfirm ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                      />
                      <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-3 text-slate-400">
                        {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.confirmPassword && <p className="text-xs text-rose-500">{errors.confirmPassword}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  {[
                    ['8+ chars', hasMinLen],
                    ['Uppercase', hasUpper],
                    ['Lowercase', hasLower],
                    ['Number/Sym', hasNumOrSym],
                    ['Match', pwMatches],
                  ].map(([lbl, ok]) => (
                    <div key={lbl} className={`px-2.5 py-1.5 rounded-lg border text-center font-medium ${ok ? 'bg-[#138A83]/15 border-[#138A83]/40 text-[#138A83] dark:text-[#55C7BA]' : 'border-[#DCE5F2] dark:border-[#26354E] text-slate-400'}`}>
                      {lbl}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2 — ROLE SELECTION */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 2 — Role Selection
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    What best describes your role in the organization?
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">What best describes your role in the organization? <span className="text-rose-500">*</span></label>
                  <div className="relative">
                    <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <select
                      value={selectedRoleKey}
                      onChange={(e) => setSelectedRoleKey(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                    >
                      {catalogRoles.map((r) => (
                        <option key={r.key} value={r.key}>{r.label}</option>
                      ))}
                    </select>
                  </div>
                  {errors.selectedRoleKey && <p className="text-xs text-rose-500">{errors.selectedRoleKey}</p>}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">
                    {selectedRoleKey === 'other_custom' ? (
                      <>Enter Your Designation <span className="text-rose-500">*</span></>
                    ) : (
                      'Specific Designation (Optional — or refine after choosing Industry)'
                    )}
                  </label>
                  <input
                    type="text"
                    value={userDesignation}
                    onChange={(e) => setUserDesignation(e.target.value)}
                    placeholder="e.g. Nursing Supervisor, Store Manager, Project Manager, Warehouse Manager"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                  />
                  {errors.userDesignation && <p className="text-xs text-rose-500">{errors.userDesignation}</p>}
                </div>

                <div className="p-3.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#356AE6]/25 text-xs text-[#172554] dark:text-slate-200 leading-relaxed">
                  <strong>Security & RBAC Notice:</strong> Selecting a custom designation or management role describes your job function. Actual system permissions are assigned only through verified new-company ownership or authorized Company Admin invitation & role mapping.
                </div>
              </div>
            )}

            {/* STEP 3 — INDUSTRY SELECTION */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 3 — Industry Selection
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Which industry does your organization belong to?
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {catalogIndustries.map((ind) => {
                    const active = industryKey === ind.key;
                    return (
                      <button
                        type="button"
                        key={ind.key}
                        onClick={() => setIndustryKey(ind.key)}
                        className={`text-left p-3 rounded-xl border transition flex items-center justify-between ${
                          active
                            ? 'bg-[#356AE6]/10 border-[#356AE6] text-[#172554] dark:text-white ring-1 ring-[#356AE6]'
                            : 'bg-white dark:bg-[#171F30] border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Layers className={`w-4 h-4 ${active ? 'text-[#356AE6]' : 'text-slate-400'}`} />
                          <span className="text-xs font-bold">{ind.label}</span>
                        </div>
                        {active && <CheckCircle2 className="w-4 h-4 text-[#138A83]" />}
                      </button>
                    );
                  })}
                </div>

                {industryKey === 'other' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold">Enter Industry Name <span className="text-rose-500">*</span></label>
                    <input
                      type="text"
                      value={customIndustryName}
                      onChange={(e) => setCustomIndustryName(e.target.value)}
                      placeholder="e.g. Telecommunications, Media & Publishing, Renewable Energy"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm"
                    />
                    {errors.customIndustryName && <p className="text-xs text-rose-500">{errors.customIndustryName}</p>}
                  </div>
                )}

                {/* Dynamic Industry Designation Suggestions */}
                <div className="p-3.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E] space-y-2">
                  <div className="text-xs font-bold text-[#172554] dark:text-white">
                    Suggested Designations for {selectedIndustryObj.label} (optional quick fill)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedIndustryObj.suggested_designations || []).map((d) => {
                      const chosen = userDesignation === d.title;
                      return (
                        <button
                          type="button"
                          key={d.title}
                          onClick={() => setUserDesignation(d.title)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                            chosen
                              ? 'bg-[#138A83] text-white border-[#138A83]'
                              : 'bg-white dark:bg-[#1C273A] text-[#172554] dark:text-slate-200 border-[#DCE5F2] dark:border-[#2A3B58] hover:border-[#356AE6]'
                          }`}
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4 — ORGANIZATION INFORMATION */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#172554] dark:text-white">
                    Step 4 — Organization Information
                  </h2>
                  <p className="text-xs text-[#52627A] dark:text-slate-400">
                    Are you registering a new company or joining an existing organization?
                  </p>
                </div>

                {/* Mode Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRegistrationType('new_company')}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      registrationType === 'new_company'
                        ? 'bg-[#356AE6]/10 border-[#356AE6] ring-1 ring-[#356AE6]'
                        : 'bg-white dark:bg-[#171F30] border-[#DCE5F2] dark:border-[#2A3B58]'
                    }`}
                  >
                    <div className="font-heading font-bold text-xs flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#356AE6]" />
                      A. Register a New Company
                    </div>
                    <p className="text-[11px] text-[#52627A] dark:text-slate-400 mt-1">
                      Submit a new organization for email verification and Super Admin approval.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRegistrationType('join_company')}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      registrationType === 'join_company'
                        ? 'bg-[#138A83]/10 border-[#138A83] ring-1 ring-[#138A83]'
                        : 'bg-white dark:bg-[#171F30] border-[#DCE5F2] dark:border-[#2A3B58]'
                    }`}
                  >
                    <div className="font-heading font-bold text-xs flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#138A83]" />
                      B. Join an Existing Company
                    </div>
                    <p className="text-[11px] text-[#52627A] dark:text-slate-400 mt-1">
                      Requires a valid Company Invitation Code or secure invitation link.
                    </p>
                  </button>
                </div>

                {registrationType === 'new_company' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-semibold">Company Name <span className="text-rose-500">*</span></label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g. ABC Technologies Pvt. Ltd."
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm"
                      />
                      {errors.companyName && <p className="text-xs text-rose-500">{errors.companyName}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Industry</label>
                      <input
                        type="text"
                        readOnly
                        value={industryKey === 'other' && customIndustryName ? customIndustryName : selectedIndustryObj.label}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-[#F5F9FF] dark:bg-[#0B132B] text-xs font-semibold"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Company Size</label>
                      <select
                        value={companySize}
                        onChange={(e) => setCompanySize(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm"
                      >
                        {COMPANY_SIZES.map((sz) => <option key={sz} value={sz}>{sz} employees</option>)}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Country <span className="text-rose-500">*</span></label>
                      <CountrySelect value={companyCountry} onChange={(c) => setCompanyCountry(c.name)} showDialCode={false} />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold">State</label>
                        <input type="text" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="w-full px-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-semibold">City</label>
                        <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full px-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                      </div>
                    </div>

                    <div className="sm:col-span-2 space-y-1">
                      <label className="block text-xs font-semibold">Company Address</label>
                      <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street / Business Park / Floor" className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Official Company Email <span className="text-rose-500">*</span></label>
                      <input type="email" value={officialEmail} onChange={(e) => setOfficialEmail(e.target.value)} placeholder={email || 'info@company.com'} className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                      {errors.officialEmail && <p className="text-xs text-rose-500">{errors.officialEmail}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Company Contact Number</label>
                      <input type="tel" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder={phone || '+919876543210'} className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Website (optional)</label>
                      <div className="relative">
                        <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
                        <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://company.com" className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Owner / Authorized Representative <span className="text-rose-500">*</span></label>
                      <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder={fullName || 'Authorized Representative Name'} className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                      {errors.ownerName && <p className="text-xs text-rose-500">{errors.ownerName}</p>}
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Owner / Representative Email</label>
                      <input type="email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder={email || 'owner@company.com'} className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Representative Title</label>
                      <input type="text" value={repTitle} onChange={(e) => setRepTitle(e.target.value)} placeholder={userDesignation || 'Founder / Director'} className="w-full px-3.5 py-2 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm" />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold">Company Invitation Code or Secure Invitation Link <span className="text-rose-500">*</span></label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={inviteInput}
                          onChange={(e) => setInviteInput(e.target.value)}
                          placeholder="Paste invitation token or full https://.../accept-invitation?token=... link"
                          className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => verifyInvitationCode(inviteInput)}
                          disabled={verifyingInvite}
                          className="px-4 py-2.5 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-xs font-bold shrink-0 disabled:opacity-60"
                        >
                          {verifyingInvite ? 'Verifying...' : 'Verify Invite'}
                        </button>
                      </div>
                      {(inviteError || errors.inviteInput) && (
                        <p className="text-xs text-rose-500 font-medium">{inviteError || errors.inviteInput}</p>
                      )}
                    </div>

                    {verifiedInvite ? (
                      <div className="p-4 rounded-2xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#138A83]/40 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-heading font-bold text-[#138A83] dark:text-[#55C7BA] flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4" /> Company Membership Confirmed
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#356AE6]/15 text-[#356AE6] dark:text-[#7AA2FF] font-mono text-[10px] font-bold uppercase">
                            Invited Role: {verifiedInvite.role}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Company Name</div>
                            <div className="font-bold text-sm">{verifiedInvite.company_name}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Organization Email (Must Match)</div>
                            <div className="font-mono font-bold">{verifiedInvite.email}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Selected Designation</div>
                            <input
                              type="text"
                              value={userDesignation}
                              onChange={(e) => setUserDesignation(e.target.value)}
                              placeholder={verifiedInvite.designation || 'Your role designation'}
                              className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs"
                            />
                          </div>
                          <div>
                            <div className="text-[11px] text-[#52627A] dark:text-slate-400">Department</div>
                            {Array.isArray(verifiedInvite.departments) && verifiedInvite.departments.length > 0 ? (
                              <select
                                value={departmentId}
                                onChange={(e) => setDepartmentId(e.target.value)}
                                className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#111D33] text-xs"
                              >
                                <option value="">{verifiedInvite.department_name || 'Select department (if applicable)'}</option>
                                {verifiedInvite.departments.map((d) => (
                                  <option key={d.id} value={d.id}>{d.name}</option>
                                ))}
                              </select>
                            ) : (
                              <div className="mt-1 font-semibold">{verifiedInvite.department_name || 'Assigned upon onboarding'}</div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-300">
                        Security policy: Employees and managers cannot join an organization by typing its name alone. Request an invitation link or code from your Company Admin or HR Manager.
                      </div>
                    )}
                  </div>
                )}

                {/* Terms & Privacy Policy */}
                <label className="flex items-start gap-2.5 pt-2 cursor-pointer text-xs">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-[#DCE5F2] text-[#356AE6] focus:ring-[#356AE6]"
                  />
                  <span className="text-[#475569] dark:text-slate-300 leading-relaxed">
                    I agree to the VeriQ <strong>Terms of Service</strong> and <strong>Privacy Policy</strong>, and acknowledge that privileged permissions require authorized verification and approval.
                  </span>
                </label>
                {errors.termsAccepted && <p className="text-xs text-rose-500">{errors.termsAccepted}</p>}
              </div>
            )}
          </div>

          {/* Step Footer Navigation */}
          <div className="pt-4 border-t border-[#DCE5F2] dark:border-[#1E2E4A] flex items-center justify-between gap-3">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] text-xs font-bold hover:bg-[#EAF3FF] dark:hover:bg-[#171F30] transition"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52627A] dark:text-slate-400 hover:text-[#356AE6]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </Link>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#356AE6] hover:bg-[#2A58C8] text-white text-xs font-bold shadow-md transition"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-xs font-bold shadow-md disabled:opacity-60 transition"
              >
                {submitting ? 'Creating Account...' : 'Create VeriQ Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
