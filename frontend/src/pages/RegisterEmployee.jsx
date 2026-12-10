import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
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
  FileText,
  ShieldCheck,
  Briefcase
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import CountrySelect from '../components/ui/CountrySelect';
import { validateFullName, validateEmail, validatePassword, validatePhone } from '../utils/validators';
import { getCountryByName } from '../utils/countries';
import api from '../services/api';

export default function RegisterEmployee() {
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
          if (invRole && invRole !== 'employee') {
            setErrors((prev) => ({
              ...prev,
              token: `This invitation token was issued for role "${invRole.replace('_', ' ').toUpperCase()}", not Employee.`,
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
            if ((resp.data.employee_name || inv.employee_name) && !fullName) {
              setFullName(resp.data.employee_name || inv.employee_name);
            }
            setErrors((prev) => ({ ...prev, token: null, general: null }));
          }
        }
      } catch (err) {
        setTokenVerified(false);
        setCompanyInfo(null);
        setErrors((prev) => ({
          ...prev,
          token: err.response?.data?.error || err.formattedMessage || 'Invalid or expired 32-character invitation token.',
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
      newErrors.token = '32-character invitation token is required';
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      newErrors.full_name = nameCheck.message;
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      newErrors.email = emailCheck.message;
    }

    let normPhone = null;
    if (phone.trim()) {
      const phoneCheck = validatePhone(phone, currentCountryObj.dial);
      if (!phoneCheck.valid) {
        newErrors.phone = phoneCheck.message;
      } else {
        normPhone = phoneCheck.normalized;
      }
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
        phone: normPhone || phone.trim(),
        password,
        confirm_password: confirmPassword,
        endpoint: '/auth/accept-invitation',
      });

      toast.success(`Welcome to VeriQ, ${nameCheck.normalized}! Your Employee Workspace is ready.`);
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
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -ml-32 -mb-32" />

      <div className="relative w-full max-w-2xl space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-xs text-muted-light hover:text-ivory transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Category Selection</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-2xs font-mono font-bold text-emerald-400 uppercase tracking-wider">
              Employee Workspace Activation
            </span>
          </div>
        </div>

        {/* Card */}
        <div className="bg-plum-900/80 border border-emerald-500/30 rounded-3xl p-6 sm:p-10 shadow-2xl backdrop-blur-md space-y-6">
          {/* Header */}
          <div className="space-y-2 border-b border-plum-800/80 pb-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-plum-950 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <User className="w-6 h-6" />
              </div>
              <div>
                <h1 className="font-display font-extrabold text-2xl text-ivory tracking-tight">
                  Activate Employee Workspace
                </h1>
                <p className="text-xs text-muted-light mt-0.5">
                  Complete Employee Self-Service: view pay slips, track quality score, and submit corrections
                </p>
              </div>
            </div>
          </div>

          {errors.general && (
            <div className="p-3.5 rounded-xl bg-coral/15 border border-coral/30 text-xs text-coral flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errors.general}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* 32-Character Invitation Token Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-2xs font-mono font-bold uppercase tracking-wider text-muted-light flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>32-Character Invitation Token *</span>
                </label>
                {tokenVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Verified ({companyInfo?.company_name || 'Organization'})
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value.trim())}
                  placeholder="Paste your 32-character invitation token (e.g. f79dbea6...)"
                  required
                  className={`w-full px-4 py-3 rounded-xl border bg-plum-950/80 text-ivory font-mono text-xs focus:outline-none focus:ring-2 transition-all ${
                    tokenVerified
                      ? 'border-emerald-500 focus:ring-emerald-400'
                      : errors.token
                      ? 'border-coral focus:ring-coral'
                      : 'border-plum-700 focus:ring-emerald-400'
                  }`}
                />
              </div>
              {errors.token && (
                <p className="text-2xs text-coral flex items-center gap-1 mt-1 font-mono">
                  <XCircle className="w-3 h-3 flex-shrink-0" />
                  <span>{errors.token}</span>
                </p>
              )}
            </div>

            {/* Verified Workspace Card Banner */}
            {tokenVerified && companyInfo && (
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-ivory space-y-1">
                <div className="flex items-center gap-2 font-bold text-emerald-400 text-sm">
                  <Building2 className="w-4 h-4" />
                  <span>{companyInfo.company_name}</span>
                </div>
                <div className="text-2xs text-muted-light flex flex-wrap gap-x-4 gap-y-1 font-mono pt-1">
                  <span>Role: Employee Self-Service</span>
                  {companyInfo.employee_code && <span>Employee ID: {companyInfo.employee_code}</span>}
                  {companyInfo.employee_name && <span>Record Name: {companyInfo.employee_name}</span>}
                </div>
              </div>
            )}

            {/* Company / Organization Workspace Field */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Company / Organization Workspace
                </label>
                {tokenVerified ? (
                  <span className="text-2xs font-mono font-bold text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Auto-linked from Token
                  </span>
                ) : (
                  <span className="text-2xs font-mono text-muted-light">
                    Auto-detected from Token
                  </span>
                )}
              </div>
              <div className="relative">
                <Building2 className={`w-4 h-4 absolute left-3.5 top-3.5 pointer-events-none ${tokenVerified ? 'text-emerald-400' : 'text-muted-light'}`} />
                <input
                  type="text"
                  readOnly
                  disabled
                  value={companyInfo?.company_name || (tokenVerified ? 'VeriQ Workspace' : 'Waiting for valid invitation token...')}
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border bg-plum-950/60 text-xs cursor-default font-medium transition-colors ${
                    tokenVerified
                      ? 'border-emerald-500/50 text-ivory font-bold'
                      : 'border-plum-800 text-muted-light'
                  }`}
                />
              </div>
            </div>

            {/* Full Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Your Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-light pointer-events-none" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your official name"
                    required
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border bg-plum-950/80 text-ivory text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all ${
                      errors.full_name ? 'border-coral' : 'border-plum-700'
                    }`}
                  />
                </div>
                {errors.full_name && (
                  <p className="text-2xs text-coral mt-1">{errors.full_name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Work Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-light pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@company.com"
                    required
                    readOnly={Boolean(companyInfo?.email)}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border bg-plum-950/80 text-ivory text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all ${
                      companyInfo?.email ? 'opacity-80 cursor-not-allowed border-plum-800' : 'border-plum-700'
                    } ${errors.email ? 'border-coral' : ''}`}
                  />
                </div>
                {errors.email && (
                  <p className="text-2xs text-coral mt-1">{errors.email}</p>
                )}
              </div>
            </div>

            {/* Country & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Country
                </label>
                <CountrySelect
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="bg-plum-950/80 border-plum-700 text-ivory text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Mobile Number (Optional)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-light pointer-events-none" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={`${currentCountryObj.dial} 9876543210`}
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border bg-plum-950/80 text-ivory text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all ${
                      errors.phone ? 'border-coral' : 'border-plum-700'
                    }`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-2xs text-coral mt-1">{errors.phone}</p>
                )}
              </div>
            </div>

            {/* Password & Confirm */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Set Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-light pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    required
                    className={`w-full pl-10 pr-10 py-2.5 rounded-xl border bg-plum-950/80 text-ivory text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all ${
                      errors.password ? 'border-coral' : 'border-plum-700'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3.5 text-muted-light hover:text-ivory"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-2xs text-coral mt-1">{errors.password}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-2xs font-mono uppercase tracking-wider text-muted-light block">
                  Confirm Password *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-muted-light pointer-events-none" />
                  <input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    required
                    className={`w-full pl-10 pr-10 py-2.5 rounded-xl border bg-plum-950/80 text-ivory text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400 transition-all ${
                      errors.confirm_password ? 'border-coral' : 'border-plum-700'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3.5 top-3.5 text-muted-light hover:text-ivory"
                  >
                    {showConfirm ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
                {errors.confirm_password && (
                  <p className="text-2xs text-coral mt-1">{errors.confirm_password}</p>
                )}
              </div>
            </div>

            {/* Password Criteria checklist */}
            <div className="p-3 rounded-xl bg-plum-950/60 border border-plum-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
              <span className={`flex items-center gap-1 ${hasMinLength ? 'text-emerald-400' : 'text-muted-light'}`}>
                {hasMinLength ? '✓' : '•'} 8+ chars
              </span>
              <span className={`flex items-center gap-1 ${hasUpper ? 'text-emerald-400' : 'text-muted-light'}`}>
                {hasUpper ? '✓' : '•'} Uppercase
              </span>
              <span className={`flex items-center gap-1 ${hasNumberOrSymbol ? 'text-emerald-400' : 'text-muted-light'}`}>
                {hasNumberOrSymbol ? '✓' : '•'} Number/Symbol
              </span>
              <span className={`flex items-center gap-1 ${passwordsMatch ? 'text-emerald-400' : 'text-muted-light'}`}>
                {passwordsMatch ? '✓' : '•'} Passwords match
              </span>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={loading}
                className="w-full bg-emerald-400 hover:bg-emerald-300 text-plum-950 font-bold font-display text-sm py-3 rounded-xl shadow-lg flex items-center justify-center gap-2"
              >
                <span>{loading ? 'Activating Workspace...' : 'Activate Employee Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </form>

          {/* Sign In Redirect */}
          <div className="pt-3 border-t border-plum-800 text-center">
            <span className="text-xs text-muted-light">Already activated your account? </span>
            <Link to="/login" className="text-xs text-emerald-400 font-bold hover:underline">
              Sign In to Your Workspace
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
