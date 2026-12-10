import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import CountrySelect from '../components/ui/CountrySelect';
import { validateFullName, validateEmail, validatePassword, validatePhone } from '../utils/validators';
import { getCountryByName } from '../utils/countries';
import api from '../services/api';

export default function RegisterAnalyst() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('India');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [tokenVerified, setTokenVerified] = useState(false);
  const [companyInfo, setCompanyInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const currentCountryObj = getCountryByName(selectedCountry);

  // Validate token automatically when entered or present in URL
  useEffect(() => {
    async function checkToken() {
      const cleanToken = token.trim();
      if (!cleanToken) {
        setTokenVerified(false);
        setCompanyInfo(null);
        return;
      }
      try {
        const resp = await api.get(`/auth/invitations/validate/${encodeURIComponent(cleanToken)}`);
        if (resp.data?.valid) {
          const inv = resp.data.invitation || resp.data;
          const invRole = (resp.data.role || inv.role || '').toLowerCase();
          if (invRole && !['quality_manager', 'quality_analyst', 'hr_manager', 'analyst'].includes(invRole)) {
            setErrors((prev) => ({
              ...prev,
              token: `This invitation token was issued for role "${invRole.replace('_', ' ').toUpperCase()}", not Data Quality Analyst.`,
            }));
            setTokenVerified(false);
          } else {
            setTokenVerified(true);
            const compName = resp.data.company_name || inv.company_name || 'VeriQ Workspace';
            setCompanyInfo({
              ...inv,
              company_name: compName,
            });
            if (resp.data.email || inv.email) setEmail(resp.data.email || inv.email);
            setErrors((prev) => ({ ...prev, token: null, general: null }));
          }
        }
      } catch (err) {
        setTokenVerified(false);
        setCompanyInfo(null);
        setErrors((prev) => ({
          ...prev,
          token: err.response?.data?.error || 'Invalid or expired invitation token.',
        }));
      }
    }

    if (token) {
      checkToken();
    }
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    if (!token.trim()) {
      newErrors.token = 'Authorized invitation token is required';
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      newErrors.full_name = nameCheck.message;
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      newErrors.email = emailCheck.message;
    }

    const phoneCheck = validatePhone(phone, currentCountryObj.dial);
    if (!phoneCheck.valid) {
      newErrors.phone = phoneCheck.message;
    }

    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      newErrors.password = passCheck.message;
    }

    if (!confirmPassword) {
      newErrors.confirm_password = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirm_password = 'Passwords do not match';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      await register({
        token: token.trim(),
        invitation_token: token.trim(),
        full_name: nameCheck.normalized,
        email: emailCheck.normalized,
        country: selectedCountry,
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
        endpoint: '/auth/accept-invitation',
      });

      toast.success(`Welcome to VeriQ, ${nameCheck.normalized}! Quality Analyst account activated.`);
      navigate('/');
    } catch (err) {
      const respErrors = err.response?.data?.errors;
      const respMsg = err.response?.data?.error || err.formattedMessage || 'Registration failed';
      if (respErrors && typeof respErrors === 'object') {
        setErrors(respErrors);
      } else {
        setErrors({ general: respMsg });
      }
      toast.error(respMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Ambient background */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-32 -mt-32" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-teal/10 rounded-full blur-3xl pointer-events-none -ml-32 -mb-32" />

      <div className="relative w-full max-w-2xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-xs text-muted-light hover:text-ivory transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Change Registration Type</span>
          </Link>
          <span className="text-2xs font-mono uppercase tracking-widest text-teal bg-teal/10 border border-teal/30 px-2.5 py-1 rounded-full font-semibold">
            Data Quality Analyst
          </span>
        </div>

        {/* Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          <div className="border-b border-plum-800 pb-4">
            <h1 className="font-display font-black text-2xl text-ivory tracking-tight">
              Join as Data Quality Analyst
            </h1>
            <p className="text-xs text-muted-light mt-1">
              Enroll in your company workspace with TQM Continuous Improvement and data validation lab access
            </p>
          </div>

          {errors.general && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-coral/15 border border-coral/30 text-coral text-xs font-semibold animate-fade-in flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-coral" />
              <span className="leading-relaxed">{errors.general}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Invitation Token Section */}
            <div className="space-y-1">
              <label htmlFor="qa-invitation-token" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                Authorized Invitation Token <span className="text-coral">*</span>
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="qa-invitation-token"
                  type="text"
                  value={token}
                  onChange={(e) => {
                    setToken(e.target.value);
                    if (errors.token) setErrors((prev) => ({ ...prev, token: null }));
                  }}
                  placeholder="Paste your 32-character invitation token"
                  className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all font-mono ${
                    errors.token
                      ? 'border-coral focus:border-coral focus:ring-coral/30'
                      : tokenVerified
                      ? 'border-lime focus:border-lime focus:ring-lime/30'
                      : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                  }`}
                />
                {tokenVerified && (
                  <CheckCircle2 className="w-4 h-4 text-lime absolute right-3.5 top-3" />
                )}
              </div>
              {errors.token && (
                <p className="text-xs text-coral font-medium mt-1">{errors.token}</p>
              )}
              {tokenVerified && companyInfo && (
                <p className="text-2xs text-lime font-mono mt-1 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Authorized for company workspace (ID #{companyInfo.company_id})</span>
                </p>
              )}
            </div>

            {/* Row 2: Full Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="qa-name" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Full Name <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="qa-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: null }));
                    }}
                    placeholder="e.g. Rahul Mehta"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                      errors.full_name
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                    }`}
                  />
                </div>
                {errors.full_name && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.full_name}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="qa-email" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Work Email (Matches Invitation) <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="qa-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
                    }}
                    placeholder="name@company.com"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                      errors.email
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.email}</p>
                )}
              </div>
            </div>

            {/* Row 3: Country & Mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <CountrySelect
                  id="qa-country-select"
                  label="Country *"
                  value={selectedCountry}
                  onChange={(c) => setSelectedCountry(c.name)}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="qa-phone" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Mobile Number <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="qa-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: null }));
                    }}
                    placeholder={`${currentCountryObj.dial} 9876543210`}
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all font-mono ${
                      errors.phone
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                    }`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.phone}</p>
                )}
              </div>
            </div>

            {/* Row 4: Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="qa-password" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Password <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="qa-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password) setErrors((prev) => ({ ...prev, password: null }));
                    }}
                    placeholder="••••••••••••"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all font-mono ${
                      errors.password
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors focus:outline-none"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.password}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="qa-confirm" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Confirm Password <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="qa-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (errors.confirm_password) setErrors((prev) => ({ ...prev, confirm_password: null }));
                    }}
                    placeholder="••••••••••••"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all font-mono ${
                      errors.confirm_password
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-teal focus:ring-teal/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors focus:outline-none"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.confirm_password && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.confirm_password}</p>
                )}
              </div>
            </div>

            {/* Password Policy Indicators */}
            <div className="bg-plum-950/80 rounded-xl p-3 border border-plum-800 space-y-1.5 text-2xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-lime' : 'text-muted-light'}`}>
                  {hasMinLength ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                  <span>8+ chars</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasUpper ? 'text-lime' : 'text-muted-light'}`}>
                  {hasUpper ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                  <span>Uppercase</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasLower ? 'text-lime' : 'text-muted-light'}`}>
                  {hasLower ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                  <span>Lowercase</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasNumberOrSymbol ? 'text-lime' : 'text-muted-light'}`}>
                  {hasNumberOrSymbol ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                  <span>Number/symbol</span>
                </div>
              </div>
              {confirmPassword.length > 0 && (
                <div className={`flex items-center gap-1.5 pt-1 border-t border-plum-800 ${passwordsMatch ? 'text-lime' : 'text-coral'}`}>
                  {passwordsMatch ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0" />}
                  <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                </div>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={loading}
              className="w-full font-display font-bold tracking-wide mt-2 bg-teal text-plum-950 hover:bg-teal-300"
            >
              Complete Analyst Registration
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-plum-800/80 flex items-center justify-between text-xs">
            <span className="text-muted-light">Already have an account?</span>
            <Link to="/login" className="text-teal hover:underline font-semibold">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
