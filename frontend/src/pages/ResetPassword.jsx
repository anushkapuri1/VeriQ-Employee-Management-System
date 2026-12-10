import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, CheckCircle2, XCircle, AlertCircle, ArrowRight, ShieldCheck, KeyRound } from 'lucide-react';
import api from '../services/api';
import Button from '../components/ui/Button';
import { validatePassword } from '../utils/validators';

export default function ResetPassword() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const token = paramToken || searchParams.get('token') || '';
  const navigate = useNavigate();

  const [verifying, setVerifying] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [tokenError, setTokenError] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Real-time policy requirements
  const hasMinLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumberOrSymbol = /[0-9!@#$%^&*(),.?":{}|<>_\-]/.test(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;

  // Validate token on mount
  useEffect(() => {
    let isMounted = true;
    async function validateToken() {
      if (!token) {
        if (isMounted) {
          setVerifying(false);
          setTokenValid(false);
          setTokenError('No password reset token was provided in the link.');
        }
        return;
      }

      try {
        const resp = await api.get(`/auth/reset-password/validate/${token}`);
        if (isMounted) {
          setTokenValid(true);
          setMaskedEmail(resp.data?.email || '');
          setVerifying(false);
        }
      } catch (err) {
        if (isMounted) {
          setTokenValid(false);
          setTokenError(
            err.response?.data?.error || 'This password reset link is invalid, has expired, or has already been used.'
          );
          setVerifying(false);
        }
      }
    }

    validateToken();
    return () => {
      isMounted = false;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      setError(passCheck.message);
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      await api.post('/auth/reset-password', {
        token,
        password,
        new_password: password,
        confirm_password: confirmPassword,
      });
      setSuccess(true);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password. Please try again or request a new link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
      <div className="absolute bottom-0 left-0 w-96 h-96 bg-lime/10 rounded-full blur-3xl pointer-events-none -ml-20 -mb-20" />

      <div className="relative w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-plum-900 border-2 border-lime/40 text-lime font-display font-extrabold text-xl shadow-lime-glow mb-1 hover:scale-105 transition-transform"
          >
            V
          </Link>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ivory tracking-tight">
            Veri<span className="text-lime">Q</span> Security
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-light">
            Set New Password
          </p>
        </div>

        {/* Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          {verifying ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-10 h-10 border-2 border-lime border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-muted-light font-mono">Verifying cryptographic token...</p>
            </div>
          ) : !tokenValid ? (
            <div className="space-y-4 text-center py-2 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-coral/15 border border-coral/30 text-coral flex items-center justify-center mx-auto mb-2">
                <AlertCircle className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-lg text-ivory">Link Invalid or Expired</h2>
              <p className="text-xs text-muted-light leading-relaxed">
                {tokenError}
              </p>
              <div className="pt-4 flex flex-col gap-2">
                <Link
                  to="/forgot-password"
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-lime hover:bg-lime-400 text-plum-950 text-xs font-bold transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Request New Reset Link
                </Link>
                <Link
                  to="/login"
                  className="text-xs text-muted-light hover:text-ivory pt-2 transition-colors"
                >
                  Return to Sign In
                </Link>
              </div>
            </div>
          ) : success ? (
            <div className="space-y-4 text-center py-2 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-lime/10 border border-lime/30 text-lime flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-lg text-ivory">Password Reset Complete</h2>
              <p className="text-xs text-muted-light leading-relaxed">
                Your password has been securely updated. You can now sign in to your VeriQ account using your new credentials.
              </p>
              <div className="pt-4">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate('/login')}
                  className="w-full font-display font-bold tracking-wide"
                >
                  Sign In with New Password
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-plum-800 pb-4">
                <h2 className="font-display font-bold text-base text-ivory">Create New Password</h2>
                <p className="text-xs text-muted-light mt-0.5">
                  Resetting credentials for account:{' '}
                  <span className="font-mono text-lime font-medium">{maskedEmail || 'Verified User'}</span>
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-coral/15 border border-coral/30 text-coral text-xs font-semibold animate-fade-in flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-coral" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* New Password */}
                <div className="space-y-1">
                  <label
                    htmlFor="new-password"
                    className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                    <input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="••••••••••••"
                      aria-required="true"
                      disabled={loading}
                      className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30 transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors focus:outline-none"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div className="space-y-1">
                  <label
                    htmlFor="confirm-password"
                    className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                    <input
                      id="confirm-password"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="••••••••••••"
                      aria-required="true"
                      disabled={loading}
                      className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-10 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30 transition-all font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3.5 top-3 text-muted-light hover:text-ivory transition-colors focus:outline-none"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Password Policy Checklist */}
                <div className="bg-plum-950/80 rounded-xl p-3 border border-plum-800 space-y-1.5 text-2xs">
                  <p className="font-semibold text-ivory-200 uppercase tracking-wider mb-1">
                    Security Requirements
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className={`flex items-center gap-1.5 ${hasMinLength ? 'text-lime' : 'text-muted-light'}`}>
                      {hasMinLength ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                      <span>8+ characters</span>
                    </div>
                    <div className={`flex items-center gap-1.5 ${hasUpper ? 'text-lime' : 'text-muted-light'}`}>
                      {hasUpper ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                      <span>Uppercase letter</span>
                    </div>
                    <div className={`flex items-center gap-1.5 ${hasLower ? 'text-lime' : 'text-muted-light'}`}>
                      {hasLower ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                      <span>Lowercase letter</span>
                    </div>
                    <div className={`flex items-center gap-1.5 ${hasNumberOrSymbol ? 'text-lime' : 'text-muted-light'}`}>
                      {hasNumberOrSymbol ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0 opacity-40" />}
                      <span>Number or symbol</span>
                    </div>
                  </div>
                  {confirmPassword.length > 0 && (
                    <div className={`flex items-center gap-1.5 pt-1 border-t border-plum-800 ${passwordsMatch ? 'text-lime' : 'text-coral'}`}>
                      {passwordsMatch ? <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" /> : <XCircle className="w-3.5 h-3.5 flex-shrink-0" />}
                      <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
                    </div>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  disabled={loading || !hasMinLength || !hasUpper || !hasLower || !hasNumberOrSymbol || !passwordsMatch}
                  className="w-full font-display font-bold tracking-wide mt-2"
                >
                  Confirm New Password
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
