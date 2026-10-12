import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Eye, EyeOff, Lock, Mail, ArrowRight, UserPlus, AlertCircle } from 'lucide-react';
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
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Editorial Geometric Background Elements */}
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
            The Science of Data Accuracy
          </p>
          <p className="text-xs text-lavender/80 max-w-xs mx-auto pt-1 font-medium">
            Total Quality Management &amp; Employee Information System
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          <div className="border-b border-plum-800 pb-4">
            <h2 className="font-display font-bold text-lg text-ivory">Sign In</h2>
            <p className="text-xs text-muted-light mt-0.5">
              Enter your credentials to access the verified employee platform
            </p>
          </div>

          {errors.auth && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-coral/15 border border-coral/30 text-coral text-xs font-semibold animate-fade-in flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-coral" />
              <span className="leading-relaxed">{errors.auth}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {/* Email Address */}
            <div className="space-y-1">
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: null }));
                  }}
                  placeholder="name@company.com"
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
                htmlFor="login-password"
                className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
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

            {/* Submit Button */}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={loading}
              className="w-full mt-2 font-display font-bold tracking-wide"
            >
              Sign In to VeriQ
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Registration Navigation Link */}
          <div className="pt-4 border-t border-plum-800/80 flex items-center justify-between text-xs">
            <span className="text-muted-light">Need an account?</span>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 text-lime hover:underline font-semibold transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Create an account</span>
            </Link>
          </div>
        </div>

        {/* Footer info */}
        <div className="text-center text-2xs font-mono text-muted-light space-y-1">
          <p>VeriQ TQM Employee Management Platform · Production Auth</p>
          <p>Database Verification: SQLite · Session Managed · Werkzeug Cryptography</p>
        </div>
      </div>
    </div>
  );
}
