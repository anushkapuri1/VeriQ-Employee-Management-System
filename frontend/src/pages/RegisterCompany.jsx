import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Building2,
  User,
  Mail,
  Phone,
  Lock,
  Eye,
  EyeOff,
  Globe,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import CountrySelect from '../components/ui/CountrySelect';
import { validateFullName, validateEmail, validatePassword, validatePhone } from '../utils/validators';
import { getCountryByName } from '../utils/countries';

export default function RegisterCompany() {
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('India');
  const [phone, setPhone] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [companyContactEmail, setCompanyContactEmail] = useState('');
  const [showOptional, setShowOptional] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Password policy indicators
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const currentCountryObj = getCountryByName(selectedCountry);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    // Validate Company Name
    const cleanCompany = companyName.trim();
    if (!cleanCompany) {
      newErrors.company_name = 'Company name is required';
    } else if (cleanCompany.length < 2) {
      newErrors.company_name = 'Company name must be at least 2 characters';
    }

    // Validate Full Name
    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      newErrors.full_name = nameCheck.message;
    }

    // Validate Email
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      newErrors.email = emailCheck.message;
    }

    // Validate Mobile Number
    const phoneCheck = validatePhone(phone, currentCountryObj.dial);
    if (!phoneCheck.valid) {
      newErrors.phone = phoneCheck.message;
    }

    // Validate Password
    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      newErrors.password = passCheck.message;
    }

    if (!confirmPassword) {
      newErrors.confirm_password = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      newErrors.confirm_password = 'Passwords do not match';
    }

    if (!termsAccepted) {
      newErrors.terms = 'You must accept the terms of service to continue';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      // Use dedicated /register/company endpoint via api call in AuthContext
      await register({
        company_name: cleanCompany,
        full_name: nameCheck.normalized,
        email: emailCheck.normalized,
        country: selectedCountry,
        phone: phone.trim(),
        company_website: companyWebsite.trim() || undefined,
        company_contact_email: companyContactEmail.trim() || undefined,
        password,
        confirm_password: confirmPassword,
        endpoint: '/auth/register/company',
      });

      toast.success(`Welcome to VeriQ! Workspace '${cleanCompany}' has been established.`);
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
      {/* Background Ambience */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-32 -mt-32" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-lime/10 rounded-full blur-3xl pointer-events-none -ml-32 -mb-32" />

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
          <span className="text-2xs font-mono uppercase tracking-widest text-lime bg-lime/10 border border-lime/30 px-2.5 py-1 rounded-full font-semibold">
            Company Workspace
          </span>
        </div>

        {/* Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          <div className="border-b border-plum-800 pb-4">
            <h1 className="font-display font-black text-2xl text-ivory tracking-tight">
              Register Company Workspace
            </h1>
            <p className="text-xs text-muted-light mt-1">
              Initialize your corporate domain, workforce database, and initial Company Admin account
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
            {/* Row 1: Company Name */}
            <div className="space-y-1">
              <label htmlFor="company-name" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                Company Legal / Operating Name <span className="text-coral">*</span>
              </label>
              <div className="relative">
                <Building2 className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="company-name"
                  type="text"
                  value={companyName}
                  onChange={(e) => {
                    setCompanyName(e.target.value);
                    if (errors.company_name) setErrors((prev) => ({ ...prev, company_name: null }));
                  }}
                  placeholder="e.g. Acme Corporation, TechMatrix Ltd"
                  className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                    errors.company_name
                      ? 'border-coral focus:border-coral focus:ring-coral/30'
                      : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                  }`}
                />
              </div>
              {errors.company_name && (
                <p className="text-xs text-coral font-medium mt-1">{errors.company_name}</p>
              )}
            </div>

            {/* Row 2: Admin Full Name & Work Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="admin-name" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Full Name (Admin) <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="admin-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: null }));
                    }}
                    placeholder="e.g. José García, Sarah Connor"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                      errors.full_name
                        ? 'border-coral focus:border-coral focus:ring-coral/30'
                        : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.full_name && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.full_name}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-email" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Work Email Address <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="admin-email"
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
                        : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.email}</p>
                )}
              </div>
            </div>

            {/* Row 3: Searchable Country Selector & Mobile Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <CountrySelect
                  id="company-country-select"
                  label="Country of Operation *"
                  value={selectedCountry}
                  onChange={(c) => setSelectedCountry(c.name)}
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-phone" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Mobile Number <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="admin-phone"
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
                        : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs text-coral font-medium mt-1">{errors.phone}</p>
                )}
              </div>
            </div>

            {/* Optional Company Details Accordion */}
            <div className="border border-plum-800 rounded-xl overflow-hidden bg-plum-950/40">
              <button
                type="button"
                onClick={() => setShowOptional(!showOptional)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-lavender/90 font-medium hover:text-ivory transition-colors"
              >
                <span>Optional Company Details (Website, Contact Email)</span>
                {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showOptional && (
                <div className="p-4 pt-1 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-plum-800/60 animate-fade-in">
                  <div className="space-y-1">
                    <label htmlFor="company-website" className="block text-2xs uppercase text-muted-light font-semibold">
                      Company Website
                    </label>
                    <input
                      id="company-website"
                      type="url"
                      value={companyWebsite}
                      onChange={(e) => setCompanyWebsite(e.target.value)}
                      placeholder="https://company.com"
                      className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="contact-email" className="block text-2xs uppercase text-muted-light font-semibold">
                      Company Support Email
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      value={companyContactEmail}
                      onChange={(e) => setCompanyContactEmail(e.target.value)}
                      placeholder="support@company.com"
                      className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Row 4: Password & Confirm Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="reg-password" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Password <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="reg-password"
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
                        : 'border-plum-700 focus:border-lime focus:ring-lime/30'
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
                <label htmlFor="reg-confirm" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Confirm Password <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="reg-confirm"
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
                        : 'border-plum-700 focus:border-lime focus:ring-lime/30'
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

            {/* Terms of Service Checkbox */}
            <div className="space-y-1">
              <label className="flex items-start gap-2.5 text-xs text-lavender/90 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    if (errors.terms) setErrors((prev) => ({ ...prev, terms: null }));
                  }}
                  className="mt-0.5 rounded border-plum-700 text-lime focus:ring-lime/30 bg-plum-950"
                />
                <span>
                  I accept the VeriQ Data Integrity Terms and authorize initialization of this corporate workspace.
                </span>
              </label>
              {errors.terms && (
                <p className="text-xs text-coral font-medium mt-1">{errors.terms}</p>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={loading}
              className="w-full font-display font-bold tracking-wide mt-2"
            >
              Initialize Workspace &amp; Sign In
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Footer Navigation */}
          <div className="pt-4 border-t border-plum-800/80 flex items-center justify-between text-xs">
            <span className="text-muted-light">Already have a company workspace?</span>
            <Link to="/login" className="text-lime hover:underline font-semibold">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
