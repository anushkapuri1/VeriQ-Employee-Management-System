import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, User, ArrowRight, CheckCircle2, XCircle, AlertCircle, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';

export default function Register() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  // Password policy validation indicators
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) {
      newErrors.full_name = 'Full name is required';
    } else if (trimmedName.length < 2) {
      newErrors.full_name = 'Full name must be at least 2 characters';
    }

    if (!trimmedEmail) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (!hasMinLength || !hasUpper || !hasLower || !hasNumberOrSymbol) {
      newErrors.password = 'Password does not meet enterprise security requirements';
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
        full_name: trimmedName,
        email: trimmedEmail,
        password,
        confirm_password: confirmPassword,
      });
      toast.success('Account created successfully. Welcome to VeriQ!');
      navigate('/');
    } catch (err) {
      const respErrors = err.response?.data?.errors;
      const respErrorMsg = err.response?.data?.error || err.formattedMessage || 'Registration failed';

      if (respErrors && typeof respErrors === 'object') {
        setErrors(respErrors);
      } else {
        setErrors({ general: respErrorMsg });
      }
      toast.error(respErrorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Geometric Ambient Highlights */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-lime/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

      {/* Main Container */}
      <div className="relative w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-plum-900 border-2 border-lime/40 text-lime font-display font-extrabold text-2xl shadow-lime-glow mb-2">
            V
          </div>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-ivory tracking-tight">
            Veri<span className="text-lime">Q</span>
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-light">
            User Registration
          </p>
          <p className="text-xs text-lavender/80 max-w-xs mx-auto pt-1 font-medium">
            Create an authorized account to access verified employee metrics
          </p>
        </div>

        {/* Registration Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-5">
          <div className="border-b border-plum-800 pb-3.5">
            <h2 className="font-display font-bold text-lg text-ivory">Register Account</h2>
            <p className="text-xs text-muted-light mt-0.5">
              Submit your verified professional details to initialize access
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

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Full Name */}
            <div className="space-y-1">
              <label
                htmlFor="reg-fullname"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="reg-fullname"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: null }));
                  }}
                  placeholder="Elena Rostova"
                  aria-required="true"
                  aria-invalid={!!errors.full_name}
                  disabled={loading}
                  className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                    errors.full_name
                      ? 'border-coral focus:border-coral focus:ring-coral/30'
                      : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                  }`}
                />
              </div>
              {errors.full_name && (
                <p className="text-xs text-coral font-medium mt-1 animate-fade-in">{errors.full_name}</p>
              )}
            </div>

            {/* Email Address */}
            <div className="space-y-1">
              <label
                htmlFor="reg-email"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Work Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
                  }}
                  placeholder="elena.rostova@organization.com"
                  aria-required="true"
                  aria-invalid={!!errors.email}
                  disabled={loading}
                  className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all ${
                    errors.email
                      ? 'border-coral focus:border-coral focus:ring-coral/30'
                      : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                  }`}
                />
              </div>
              {errors.email && (
                <p className="text-xs text-coral font-medium mt-1 animate-fade-in">{errors.email}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label
                htmlFor="reg-password"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Password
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
                  aria-required="true"
                  aria-invalid={!!errors.password}
                  disabled={loading}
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
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={0}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-coral font-medium mt-1 animate-fade-in">{errors.password}</p>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-1">
              <label
                htmlFor="reg-confirm-password"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="reg-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirm_password) setErrors((prev) => ({ ...prev, confirm_password: null }));
                  }}
                  placeholder="••••••••••••"
                  aria-required="true"
                  aria-invalid={!!errors.confirm_password}
                  disabled={loading}
                  className={`w-full bg-plum-950/80 border rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:ring-2 transition-all font-mono ${
                    errors.confirm_password
                      ? 'border-coral focus:border-coral focus:ring-coral/30'
                      : 'border-plum-700 focus:border-lime focus:ring-lime/30'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors focus:outline-none"
                  aria-label={showConfirmPassword ? 'Hide confirmed password' : 'Show confirmed password'}
                  tabIndex={0}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.confirm_password && (
                <p className="text-xs text-coral font-medium mt-1 animate-fade-in">{errors.confirm_password}</p>
              )}
            </div>

            {/* Password Policy Checklist */}
            <div className="p-3 rounded-xl bg-plum-950/60 border border-plum-800 text-2xs font-mono space-y-1.5">
              <span className="text-muted-light uppercase tracking-wider font-bold block mb-1">
                Password Security Requirements:
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-lime' : 'text-muted-light'}`}>
                  {hasMinLength ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-plum-700 mx-1" />}
                  <span>8+ characters</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasUpper ? 'text-lime' : 'text-muted-light'}`}>
                  {hasUpper ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-plum-700 mx-1" />}
                  <span>Uppercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasLower ? 'text-lime' : 'text-muted-light'}`}>
                  {hasLower ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-plum-700 mx-1" />}
                  <span>Lowercase letter</span>
                </div>
                <div className={`flex items-center gap-1.5 ${hasNumberOrSymbol ? 'text-lime' : 'text-muted-light'}`}>
                  {hasNumberOrSymbol ? <CheckCircle2 className="w-3.5 h-3.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-plum-700 mx-1" />}
                  <span>Number or symbol</span>
                </div>
              </div>
              {password.length > 0 && confirmPassword.length > 0 && (
                <div className={`pt-1 border-t border-plum-800/60 flex items-center gap-1.5 ${passwordsMatch ? 'text-lime font-bold' : 'text-coral'}`}>
                  {passwordsMatch ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                  <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                </div>
              )}
            </div>

            {/* Role Notice */}
            <div className="p-3 rounded-xl bg-plum-950/40 border border-plum-800/80 flex items-start gap-2.5 text-2xs text-lavender/75 leading-relaxed">
              <ShieldAlert className="w-4 h-4 flex-shrink-0 text-lime mt-0.5" />
              <span>
                Standard registration provisions a <strong className="text-ivory">Viewer</strong> account. Administrative and Quality Manager permissions require authorization by an existing administrator.
              </span>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={loading}
              className="w-full mt-2 font-display font-bold tracking-wide"
            >
              Create VeriQ Account
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Login Navigation Link */}
          <div className="pt-3.5 border-t border-plum-800/80 flex items-center justify-between text-xs">
            <span className="text-muted-light">Already have an account?</span>
            <Link
              to="/login"
              className="text-lime hover:underline font-semibold transition-colors"
            >
              Sign In to VeriQ
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-2xs font-mono text-muted-light space-y-1">
          <p>VeriQ TQM Employee Management Platform · v1.0.0</p>
          <p>Cryptographic Hashing: Werkzeug Scrypt/PBKDF2 · SQLite Persistence</p>
        </div>
      </div>
    </div>
  );
}
