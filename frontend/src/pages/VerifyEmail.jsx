import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CheckCircle2, AlertCircle, Mail, ArrowRight, RefreshCw, ShieldCheck, KeyRound, Sun, Moon
} from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import LoadingState from '../components/ui/LoadingState';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const urlToken = (searchParams.get('token') || '').trim();
  const urlEmail = (searchParams.get('email') || '').trim();

  const navigate = useNavigate();
  const { user, checkAuth } = useAuth();
  const toast = useToast();
  const { theme, toggleTheme } = useTheme();

  const [loading, setLoading] = useState(Boolean(urlToken));
  const [success, setSuccess] = useState(false);
  const [verifiedData, setVerifiedData] = useState(null);
  const [error, setError] = useState('');

  const [manualToken, setManualToken] = useState('');
  const [verifyingManual, setVerifyingManual] = useState(false);

  const [resendEmail, setResendEmail] = useState(urlEmail || user?.email || '');
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [resendStatus, setResendStatus] = useState(null);

  useEffect(() => {
    if (user?.email && !resendEmail) {
      setResendEmail(user.email);
    }
  }, [user, resendEmail]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submitTokenVerification = async (tok) => {
    const cleanTok = (tok || '').trim();
    if (!cleanTok) {
      setError('Please enter your verification token.');
      return;
    }
    try {
      setError('');
      const res = await authAPI.confirmEmailVerification({ token: cleanTok });
      setVerifiedData(res.data);
      setSuccess(true);
      await checkAuth();
      toast.success(res.data?.message || 'Your email address has been verified!');
    } catch (err) {
      setSuccess(false);
      setError(err.formattedMessage || 'Verification token is invalid, expired, or already used.');
    }
  };

  useEffect(() => {
    if (!urlToken) return undefined;
    let mounted = true;
    const run = async () => {
      setLoading(true);
      try {
        await submitTokenVerification(urlToken);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [urlToken]);

  const handleManualVerify = async (e) => {
    e.preventDefault();
    try {
      setVerifyingManual(true);
      await submitTokenVerification(manualToken);
    } finally {
      setVerifyingManual(false);
    }
  };

  const handleResend = async (e) => {
    if (e) e.preventDefault();
    const targetEmail = (resendEmail || user?.email || '').trim().toLowerCase();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResendStatus({ ok: false, message: 'Please enter a valid registered work email address.' });
      return;
    }
    if (cooldown > 0 || resending) return;

    try {
      setResending(true);
      setResendStatus(null);
      const res = await authAPI.resendVerification(targetEmail);
      const waitSec = Number(res.data?.cooldown_seconds) || 60;
      setCooldown(waitSec);
      setResendStatus({
        ok: true,
        message: res.data?.message || `Verification email sent to ${targetEmail}.`,
      });
      toast.success(res.data?.message || 'Verification email sent.');
    } catch (err) {
      const retry = Number(err.response?.data?.retry_after_seconds);
      if (err.response?.status === 429 && retry > 0) {
        setCooldown(retry);
      }
      const msg = err.formattedMessage || 'Failed to deliver verification email.';
      setResendStatus({ ok: false, message: msg });
      toast.error(msg);
    } finally {
      setResending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] flex items-center justify-center p-4">
        <LoadingState message="Verifying email address..." />
      </div>
    );
  }

  const statuses = verifiedData?.statuses || {
    email: success ? 'Verified' : 'Pending',
    company: verifiedData?.company_status || 'Pending Review',
    workspace: verifiedData?.workspace_status || 'Inactive',
  };

  return (
    <div className="min-h-screen bg-[#F5F9FF] dark:bg-[#0B132B] text-[#172554] dark:text-[#F5F8FF] flex flex-col justify-center items-center p-4 sm:p-6 transition-colors">
      <div className="w-full max-w-md mb-4 flex items-center justify-between">
        <Link to="/login" className="inline-flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-[#356AE6] text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span className="font-heading font-extrabold text-lg">
            Veri<span className="text-[#138A83] dark:text-[#55C7BA]">Q</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl bg-white dark:bg-[#1C273A] border border-[#DCE5F2] dark:border-[#2A3B58] text-[#52627A] dark:text-slate-300"
          title="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="w-full max-w-md bg-white dark:bg-[#111D33] border border-[#DCE5F2] dark:border-[#1E2E4A] rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#356AE6]/25 flex items-center justify-center text-[#356AE6] dark:text-[#7AA2FF] mx-auto">
            <Mail className="w-7 h-7" />
          </div>
          <h1 className="font-heading text-2xl font-extrabold text-[#172554] dark:text-white">
            Email Verification
          </h1>
        </div>

        {success ? (
          <div className="space-y-4 text-center">
            <div className="inline-flex p-3 rounded-full bg-[#138A83]/15 text-[#138A83] dark:text-[#55C7BA]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-sm text-[#475569] dark:text-slate-300 leading-relaxed">
              Your email address has been verified successfully.
            </p>

            {/* Separated Status Cards */}
            <div className="grid grid-cols-3 gap-2 text-left text-[11px]">
              <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
                <div className="text-[#52627A] dark:text-slate-400">Email</div>
                <div className="font-bold text-[#138A83] dark:text-[#55C7BA] mt-0.5">{statuses.email}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
                <div className="text-[#52627A] dark:text-slate-400">Company</div>
                <div className="font-bold text-[#356AE6] dark:text-[#7AA2FF] mt-0.5">{statuses.company}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#EAF3FF] dark:bg-[#171F30] border border-[#DCE5F2] dark:border-[#26354E]">
                <div className="text-[#52627A] dark:text-slate-400">Workspace</div>
                <div className="font-bold text-[#172554] dark:text-slate-200 mt-0.5">{statuses.workspace}</div>
              </div>
            </div>

            {statuses.workspace !== 'Active' && (
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/25 text-xs text-[#172554] dark:text-slate-200 text-left">
                Your email is verified. Company registration is now <strong>Pending Review</strong> by the VeriQ Super Admin before workspace activation.
              </div>
            )}

            <button
              type="button"
              onClick={() => navigate(user ? '/' : '/login')}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#356AE6] hover:bg-[#2A58C8] text-white text-sm font-bold shadow-md transition"
            >
              <span>{user ? 'Continue to Workspace' : 'Proceed to Sign In'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            {error && (
              <div role="alert" className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-semibold flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!urlToken && (
              <form onSubmit={handleManualVerify} className="space-y-3">
                <p className="text-xs text-[#52627A] dark:text-slate-400 text-center">
                  Click the <strong>Verify Email Address</strong> button sent to your email, or paste your verification token below.
                </p>
                <div className="space-y-1.5">
                  <label htmlFor="manual-verify-token" className="block text-xs font-semibold">
                    Verification Token
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                    <input
                      id="manual-verify-token"
                      type="text"
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      placeholder="Paste verification token from email"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={verifyingManual}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#138A83] hover:bg-[#0F716B] text-white text-sm font-bold shadow-sm disabled:opacity-60 transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {verifyingManual ? 'Verifying...' : 'Verify Email'}
                </button>
              </form>
            )}

            {/* Resend Verification Section (works both logged-in and logged-out) */}
            <form onSubmit={handleResend} className="pt-4 border-t border-[#DCE5F2] dark:border-[#26354E] space-y-3">
              <div className="text-xs font-bold text-[#172554] dark:text-white">
                Didn&apos;t receive the verification email or link expired?
              </div>
              <input
                id="resend-email-input"
                type="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="Enter your registered work email"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-white dark:bg-[#171F30] text-sm focus:outline-none focus:ring-2 focus:ring-[#356AE6]"
              />
              <button
                type="submit"
                id="verify-page-resend-btn"
                disabled={resending || cooldown > 0}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#DCE5F2] dark:border-[#2A3B58] bg-[#EAF3FF] dark:bg-[#171F30] hover:bg-[#DCEBFE] dark:hover:bg-[#1C273A] text-xs font-bold text-[#356AE6] dark:text-[#7AA2FF] disabled:opacity-60 disabled:cursor-not-allowed transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                {resending
                  ? 'Sending Verification Email...'
                  : cooldown > 0
                  ? `Resend Verification Email (${cooldown}s)`
                  : 'Resend Verification Email'}
              </button>
            </form>

            {resendStatus && (
              <div
                role="status"
                className={`p-3 rounded-xl border text-xs font-medium ${
                  resendStatus.ok
                    ? 'bg-[#138A83]/10 border-[#138A83]/30 text-[#138A83] dark:text-[#55C7BA]'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300'
                }`}
              >
                {resendStatus.message}
              </div>
            )}

            <div className="pt-2 text-center">
              <Link to="/login" className="text-xs font-semibold text-[#52627A] dark:text-slate-400 hover:text-[#356AE6]">
                Back to Sign In
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
