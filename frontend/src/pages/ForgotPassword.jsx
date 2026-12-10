import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, ArrowRight, CheckCircle2, AlertCircle, KeyRound, Copy, Check, ExternalLink } from 'lucide-react';
import api from '../services/api';
import Button from '../components/ui/Button';
import { validateEmail } from '../utils/validators';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [confirmationMessage, setConfirmationMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) {
      setError(emailCheck.message);
      return;
    }

    setLoading(true);

    try {
      const resp = await api.post('/auth/forgot-password', {
        email: emailCheck.normalized,
      });
      setConfirmationMessage(
        resp.data?.message || `A password reset link has been dispatched to ${emailCheck.normalized}. Please check your inbox.`
      );
      setSubmitted(true);
    } catch (err) {
      if (err.response?.status === 429) {
        setError('Too many requests. Please wait 15 minutes before requesting another reset link.');
      } else {
        const errorMsg = err.response?.data?.error || err.response?.data?.message || 'Unable to process reset request.';
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden">
      {/* Ambient Glow */}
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
            Account Recovery
          </h1>
          <p className="text-xs font-mono uppercase tracking-widest text-muted-light">
            VeriQ Security Services
          </p>
        </div>

        {/* Card */}
        <div className="bg-plum-900/90 border border-plum-700/80 rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-6">
          {submitted ? (
            <div className="space-y-4 text-center py-2 animate-fade-in">
              <div className="w-14 h-14 rounded-2xl bg-lime/10 border border-lime/30 text-lime flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="font-display font-bold text-lg text-ivory">Check Your Email Inbox</h2>
              <p className="text-xs text-muted-light leading-relaxed">
                {confirmationMessage}
              </p>

              <div className="bg-plum-950/80 rounded-xl p-3.5 border border-plum-800 text-2xs text-lavender/90 font-mono text-left space-y-1.5">
                <p>• A secure password reset link has been sent to your email.</p>
                <p>• Please check your primary inbox as well as your Spam / Junk folder.</p>
                <p>• The reset link is valid for single use only and expires in 1 hour.</p>
              </div>

              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-plum-800 hover:bg-plum-700 text-ivory text-xs font-semibold transition-colors border border-plum-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Return to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-plum-800 pb-4">
                <div className="flex items-center gap-2 mb-1">
                  <KeyRound className="w-4 h-4 text-lime" />
                  <h2 className="font-display font-bold text-base text-ivory">Reset Your Password</h2>
                </div>
                <p className="text-xs text-muted-light mt-0.5 leading-relaxed">
                  Enter your registered work email. We'll send you an encrypted single-use link to choose a new password.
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
                <div className="space-y-1">
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold tracking-wide uppercase text-ivory-200"
                  >
                    Registered Work Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3.5 top-3 w-4 h-4 text-muted-light pointer-events-none" />
                    <input
                      id="reset-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="name@company.com"
                      aria-required="true"
                      disabled={loading}
                      className="w-full bg-plum-950/80 border border-plum-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-ivory placeholder-muted-light focus:outline-none focus:border-lime focus:ring-2 focus:ring-lime/30 transition-all"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  disabled={loading}
                  className="w-full font-display font-bold tracking-wide mt-2"
                >
                  Send Reset Link
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </form>

              <div className="pt-4 border-t border-plum-800/80 flex items-center justify-center text-xs">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-muted-light hover:text-ivory font-medium transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="text-center text-2xs font-mono text-muted-light">
          VeriQ Enterprise Security · SHA-256 Hashed Tokens · Anti-Enumeration
        </div>
      </div>
    </div>
  );
}
