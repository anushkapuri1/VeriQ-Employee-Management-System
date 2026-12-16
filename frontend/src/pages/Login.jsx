import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Eye, EyeOff, Lock, Mail, ArrowRight, UserPlus, AlertCircle, KeyRound, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const isSuperAdminMode = searchParams.get('role') === 'super_admin';
  const emailParam = searchParams.get('email');

  useEffect(() => {
    if (emailParam) {
      setEmail(emailParam);
    }
  }, [emailParam]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      await login(trimmedEmail, password);
      toast.success('Authentication successful. Welcome to VeriQ.');
      navigate('/');
    } catch (err) {
      const errorMsg = err.formattedMessage || err.response?.data?.error || 'Invalid email or password.';
      setErrors({ auth: errorMsg });
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EDF7F6] dark:bg-[#0B132B] flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden transition-colors">
      {/* Decorative Mint & Petrol Glow Circles */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#C8F2EC]/60 dark:bg-[#0F3D48]/30 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#56CDC1]/30 dark:bg-[#22D3EE]/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

      {/* Main Container */}
      <div className="relative w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#0F3D48] border border-[#22D3EE]/40 text-[#22D3EE] font-heading font-black text-2xl shadow-md mb-1">
            <ShieldCheck className="w-8 h-8 text-[#22D3EE]" />
          </div>
          <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F2D37] dark:text-white tracking-tight">
            Veri<span className="text-brand-primary dark:text-[#22D3EE]">Q</span>
          </h1>
          <p className="text-xs uppercase tracking-widest text-brand-text-secondary dark:text-brandDark-text-secondary font-bold">
            Intelligent Workforce Administration
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white dark:bg-[#111D33] border border-brand-border dark:border-[#1E2E4A] rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <div className="border-b border-brand-border/60 dark:border-[#1E2E4A]/80 pb-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-lg text-brand-text dark:text-white">Sign In</h2>
              {isSuperAdminMode && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-2xs font-mono font-bold bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Platform Super Admin</span>
                </span>
              )}
            </div>
            <p className="text-xs text-brand-text-secondary dark:text-brandDark-text-secondary mt-0.5">
              {isSuperAdminMode
                ? 'Sign in with VeriQ Platform Administrator credentials to manage companies and telemetry'
                : 'Enter your credentials to access your VeriQ workspace'}
            </p>
          </div>

          {isSuperAdminMode && (
            <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/25 text-xs text-cyan-800 dark:text-cyan-200 flex items-start gap-2.5">
              <KeyRound className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Website Master Administration</p>
                <p className="text-2xs text-cyan-700 dark:text-cyan-300 mt-0.5 leading-relaxed">
                  Controls all client companies registering on VeriQ, tracks real-time enrollment timestamps (date &amp; time), approves workspaces, and monitors platform activity.
                </p>
              </div>
            </div>
          )}

          {errors.auth && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-status-error/15 border border-status-error/30 text-status-error text-xs font-semibold animate-fade-in flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-status-error" />
              <span className="leading-relaxed">{errors.auth}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Email Address */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-brand-text dark:text-brandDark-text">
                Work Email <span className="text-status-error">*</span>
              </label>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-brand-text-secondary">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@veriq.com"
                  autoComplete="email"
                  disabled={loading}
                  className={`form-input pl-10 text-xs sm:text-sm ${errors.email ? 'form-input-error' : ''}`}
                />
              </div>
              {errors.email && (
                <p className="text-xs font-medium text-status-error flex items-center gap-1">
                  {errors.email}
                </p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-brand-text dark:text-brandDark-text">
                  Password <span className="text-status-error">*</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-primary dark:text-[#38BDF8] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative rounded-xl">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-brand-text-secondary">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  autoComplete="current-password"
                  disabled={loading}
                  className={`form-input pl-10 pr-10 text-xs sm:text-sm ${errors.password ? 'form-input-error' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-brand-text-secondary hover:text-brand-text"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs font-medium text-status-error flex items-center gap-1">
                  {errors.password}
                </p>
              )}
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              className="w-full justify-center shadow-md font-bold mt-2"
              icon={ArrowRight}
            >
              Sign In to Workspace
            </Button>
          </form>

          {/* Single Universal Registration Link */}
          <div className="pt-3 border-t border-brand-border/60 dark:border-[#1E2E4A]/80 text-center text-xs text-brand-text-secondary space-y-2">
            <div>
              New to VeriQ?{' '}
              <Link
                to="/register"
                className="font-bold text-brand-primary dark:text-[#38BDF8] hover:underline inline-flex items-center gap-1 ml-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Your VeriQ Account</span>
              </Link>
            </div>
            <div>
              {isSuperAdminMode ? (
                <Link
                  to="/login"
                  className="text-[11px] font-semibold text-brand-text-secondary hover:text-brand-primary dark:hover:text-[#38BDF8] inline-flex items-center gap-1"
                >
                  <span>Back to Company / Employee Sign In</span>
                </Link>
              ) : (
                <Link
                  to="/login?role=super_admin"
                  className="text-[11px] font-semibold text-brand-text-secondary hover:text-cyan-600 dark:hover:text-cyan-400 inline-flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>VeriQ Platform Admin? Sign In</span>
                </Link>
              )}
            </div>
          </div>
        </div>


      </div>
    </div>
  );
}
