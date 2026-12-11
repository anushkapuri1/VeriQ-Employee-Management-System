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
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Briefcase,
  MapPin,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import CountrySelect from '../components/ui/CountrySelect';
import { validateFullName, validateEmail, validatePassword, validatePhone } from '../utils/validators';
import { getCountryByName } from '../utils/countries';

const INDUSTRY_OPTIONS = [
  { key: 'it_software', label: 'IT & Software' },
  { key: 'retail', label: 'Shopping Mall / Retail' },
  { key: 'healthcare', label: 'Healthcare / Hospital' },
  { key: 'hospitality', label: 'Hotel / Hospitality' },
  { key: 'manufacturing', label: 'Manufacturing / Factory' },
  { key: 'education', label: 'Education / School / College' },
  { key: 'banking', label: 'Banking / Finance' },
  { key: 'logistics', label: 'Logistics / Warehouse' },
  { key: 'construction', label: 'Construction' },
  { key: 'other', label: 'Other / General Enterprise' },
];

const COMPANY_SIZE_OPTIONS = ['1-25', '26-100', '101-500', '501-2000', '2000+'];

export default function RegisterCompany() {
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('it_software');
  const [companySize, setCompanySize] = useState('26-100');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [selectedCountry, setSelectedCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [description, setDescription] = useState('');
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

  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const currentCountryObj = getCountryByName(selectedCountry);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    const cleanCompany = companyName.trim();
    if (!cleanCompany || cleanCompany.length < 2) {
      newErrors.company_name = 'Company name must be at least 2 characters';
    }

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) newErrors.full_name = nameCheck.message;

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) newErrors.email = emailCheck.message;

    const phoneCheck = validatePhone(phone, currentCountryObj.dial);
    if (!phoneCheck.valid) newErrors.phone = phoneCheck.message;

    const passCheck = validatePassword(password);
    if (!passCheck.valid) newErrors.password = passCheck.message;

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
      await register({
        company_name: cleanCompany,
        industry,
        company_size: companySize,
        full_name: nameCheck.normalized,
        email: emailCheck.normalized,
        owner_name: ownerName.trim() || nameCheck.normalized,
        owner_email: ownerEmail.trim() || emailCheck.normalized,
        official_email: officialEmail.trim() || emailCheck.normalized,
        country: selectedCountry,
        state: stateName.trim() || undefined,
        city: city.trim() || undefined,
        address: address.trim() || undefined,
        phone: phone.trim(),
        contact_number: phone.trim(),
        company_website: companyWebsite.trim() || undefined,
        logo_url: logoUrl.trim() || undefined,
        description: description.trim() || undefined,
        password,
        confirm_password: confirmPassword,
        endpoint: '/auth/register-company',
      });

      const indLabel = INDUSTRY_OPTIONS.find((o) => o.key === industry)?.label || industry;
      toast.success(`Workspace '${cleanCompany}' created for ${indLabel}! Pending Super Admin approval.`);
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
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-32 -mt-32" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-lime/10 rounded-full blur-3xl pointer-events-none -ml-32 -mb-32" />

      <div className="relative w-full max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/register"
            className="inline-flex items-center gap-1.5 text-xs text-muted-light hover:text-ivory transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Change Registration Type</span>
          </Link>
          <span className="text-2xs font-mono uppercase tracking-widest text-lime bg-lime/10 border border-lime/30 px-2.5 py-1 rounded-full font-semibold">
            Multi-Industry Company Workspace
          </span>
        </div>

        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          <div className="border-b border-plum-800 pb-4">
            <h1 className="font-display font-black text-2xl text-ivory tracking-tight">
              Register Multi-Industry Organization
            </h1>
            <p className="text-xs text-muted-light mt-1">
              Select your industry to provision a tailored workspace, modules, terminology, and isolated tenant database
            </p>
          </div>

          {errors.general && (
            <div role="alert" className="p-3.5 rounded-xl bg-coral/15 border border-coral/30 text-coral text-xs font-semibold flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errors.general}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Row 1: Company Name, Industry Type, Company Size */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-5 space-y-1">
                <label htmlFor="company-name" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Company Name <span className="text-coral">*</span>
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
                    placeholder="e.g. ABC Technologies"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 ${
                      errors.company_name ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.company_name && <p className="text-xs text-coral font-medium">{errors.company_name}</p>}
              </div>

              <div className="sm:col-span-4 space-y-1">
                <label htmlFor="industry-select" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Industry Type <span className="text-coral">*</span>
                </label>
                <div className="relative">
                  <Briefcase className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <select
                    id="industry-select"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30"
                  >
                    {INDUSTRY_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-3 space-y-1">
                <label htmlFor="company-size" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Company Size
                </label>
                <div className="relative">
                  <Users className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <select
                    id="company-size"
                    value={companySize}
                    onChange={(e) => setCompanySize(e.target.value)}
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory focus:outline-none focus:border-lime"
                  >
                    {COMPANY_SIZE_OPTIONS.map((sz) => (
                      <option key={sz} value={sz}>{sz} staff</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Row 2: Admin Full Name & Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="admin-name" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Admin Full Name <span className="text-coral">*</span>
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
                    placeholder="e.g. Sarah Connor"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 ${
                      errors.full_name ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.full_name && <p className="text-xs text-coral font-medium">{errors.full_name}</p>}
              </div>

              <div className="space-y-1">
                <label htmlFor="admin-email" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Admin / Official Email <span className="text-coral">*</span>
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
                    placeholder="admin@company.com"
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 ${
                      errors.email ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.email && <p className="text-xs text-coral font-medium">{errors.email}</p>}
              </div>
            </div>

            {/* Row 3: Country, State, City, Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CountrySelect
                id="company-country-select"
                label="Country of Operation *"
                value={selectedCountry}
                onChange={(c) => setSelectedCountry(c.name)}
              />

              <div className="space-y-1">
                <label htmlFor="admin-phone" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  Contact Number <span className="text-coral">*</span>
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
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 font-mono ${
                      errors.phone ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                </div>
                {errors.phone && <p className="text-xs text-coral font-medium">{errors.phone}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="company-state" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  State / Province
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                  <input
                    id="company-state"
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Maharashtra, California"
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label htmlFor="company-city" className="block text-xs font-semibold tracking-wide uppercase text-ivory-200">
                  City
                </label>
                <input
                  id="company-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Bengaluru, Mumbai"
                  className="w-full bg-plum-950/80 border border-plum-700 rounded-xl px-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                />
              </div>
            </div>

            {/* Expandable Organization Profile & Owner Details */}
            <div className="border border-plum-800 rounded-xl overflow-hidden bg-plum-950/40">
              <button
                type="button"
                onClick={() => setShowOptional(!showOptional)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-lavender/90 font-medium hover:text-ivory transition-colors"
              >
                <span>Organization Profile, Owner Details &amp; Logo (Optional)</span>
                {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showOptional && (
                <div className="p-4 pt-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5 border-t border-plum-800/60 animate-fade-in">
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Company Owner Name"
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <input
                    type="email"
                    value={ownerEmail}
                    onChange={(e) => setOwnerEmail(e.target.value)}
                    placeholder="Owner Email (optional)"
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <input
                    type="email"
                    value={officialEmail}
                    onChange={(e) => setOfficialEmail(e.target.value)}
                    placeholder="Official Support Email"
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <input
                    type="url"
                    value={companyWebsite}
                    onChange={(e) => setCompanyWebsite(e.target.value)}
                    placeholder="Company Website (https://...)"
                    className="w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="Company Logo URL (https://...)"
                    className="sm:col-span-2 w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Registered Street Address"
                    className="sm:col-span-2 w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Brief company description..."
                    className="sm:col-span-2 w-full bg-plum-950/80 border border-plum-700 rounded-lg px-3 py-2 text-xs text-ivory placeholder-muted-light focus:outline-none focus:border-lime"
                  />
                </div>
              )}
            </div>

            {/* Password & Confirm Password */}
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
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 font-mono ${
                      errors.password ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-3 text-muted-light hover:text-ivory"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-coral font-medium">{errors.password}</p>}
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
                    className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 font-mono ${
                      errors.confirm_password ? 'border-coral focus:ring-coral/30' : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3.5 top-3 text-muted-light hover:text-ivory"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.confirm_password && <p className="text-xs text-coral font-medium">{errors.confirm_password}</p>}
              </div>
            </div>

            <div className="bg-plum-950/80 rounded-xl p-3 border border-plum-800 space-y-1.5 text-2xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-lime' : 'text-muted-light'}`}>
                  {hasMinLength ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 opacity-40" />}
                  <span>8+ chars</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasUpper ? 'text-lime' : 'text-muted-light'}`}>
                  {hasUpper ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 opacity-40" />}
                  <span>Uppercase</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasLower ? 'text-lime' : 'text-muted-light'}`}>
                  {hasLower ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 opacity-40" />}
                  <span>Lowercase</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasNumberOrSymbol ? 'text-lime' : 'text-muted-light'}`}>
                  {hasNumberOrSymbol ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 opacity-40" />}
                  <span>Number/symbol</span>
                </div>
              </div>
              {confirmPassword.length > 0 && (
                <div className={`flex items-center gap-1.5 pt-1 border-t border-plum-800 ${passwordsMatch ? 'text-lime' : 'text-coral'}`}>
                  {passwordsMatch ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                </div>
              )}
            </div>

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
                  I accept the VeriQ Multi-Tenant Data Integrity Terms and submit this organization for verification &amp; Super Admin approval.
                </span>
              </label>
              {errors.terms && <p className="text-xs text-coral font-medium">{errors.terms}</p>}
            </div>

            <Button type="submit" variant="primary" size="lg" loading={loading} disabled={loading} className="w-full font-display font-bold tracking-wide mt-2">
              Register Industry Workspace
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="pt-4 border-t border-plum-800/80 flex items-center justify-between text-xs">
            <span className="text-muted-light">Already have a company workspace?</span>
            <Link to="/login" className="text-lime hover:underline font-semibold">Sign In</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
