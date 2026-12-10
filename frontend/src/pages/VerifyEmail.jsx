import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Mail, ArrowRight, RefreshCw } from 'lucide-react';
import { authAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import LoadingState from '../components/ui/LoadingState';

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();
  const { user, checkAuth } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(Boolean(token));
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [resending, setResending] = useState(false);
  const [resendStatus, setResendStatus] = useState(null);

  useEffect(() => {
    if (!token) return;

    let mounted = true;
    const confirm = async () => {
      try {
        setLoading(true);
        setError('');
        await authAPI.confirmEmailVerification({ token });
        if (mounted) {
          setSuccess(true);
          await checkAuth();
          toast.success('Your email address has been verified successfully!');
        }
      } catch (err) {
        if (mounted) {
          setError(err.formattedMessage || 'Verification token is invalid, expired, or already used.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    confirm();
    return () => {
      mounted = false;
    };
  }, [token]);

  const handleResend = async () => {
    try {
      setResending(true);
      setResendStatus(null);
      const res = await authAPI.requestEmailVerification();
      setResendStatus({
        ok: true,
        message: res.data.message || 'Verification link requested.',
        devToken: res.data.dev_token
      });
      toast.info('Verification link generated.');
    } catch (err) {
      setResendStatus({
        ok: false,
        message: err.formattedMessage || 'Failed to dispatch verification email.'
      });
    } finally {
      setResending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-plum-950 flex items-center justify-center p-4">
        <LoadingState message="Verifying email address..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-plum-950 text-sand flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-plum-900 border border-plum-700/60 rounded-2xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center justify-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-plum-800 border border-lime/30 flex items-center justify-center text-lime shadow-inner">
            <Mail className="w-7 h-7" />
          </div>
        </div>

        <h1 className="text-2xl font-bold text-center text-sand mb-2">
          Email Verification
        </h1>

        {success ? (
          <div className="text-center space-y-4">
            <div className="inline-flex p-3 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-2">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-sand-muted text-sm leading-relaxed">
              Your email address has been successfully verified. You now have full verified access to your VeriQ workspace.
            </p>
            <div className="pt-4">
              <Button
                variant="primary"
                onClick={() => navigate('/')}
                className="w-full flex items-center justify-center gap-2 py-3"
              >
                Continue to Dashboard
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : error ? (
          <div className="text-center space-y-4">
            <div className="inline-flex p-3 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 mb-2">
              <AlertCircle className="w-8 h-8" />
            </div>
            <p className="text-rose-300 text-sm leading-relaxed font-medium">
              {error}
            </p>
            {user && (
              <div className="pt-2">
                <Button
                  variant="outline"
                  onClick={handleResend}
                  disabled={resending}
                  className="w-full flex items-center justify-center gap-2 py-2.5 text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} />
                  Request New Verification Link
                </Button>
              </div>
            )}
            <div className="pt-2">
              <Link to="/" className="text-xs text-sand-muted hover:text-lime transition-colors">
                Return to VeriQ Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="text-center space-y-4">
            <p className="text-sand-muted text-sm leading-relaxed">
              Verify your email address to ensure accurate notifications, credential security, and audit compliance.
            </p>
            {user ? (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-sand-muted font-mono bg-plum-950/60 p-2.5 rounded-lg border border-plum-800">
                  Current Account: {user.email}
                </p>
                <Button
                  variant="primary"
                  onClick={handleResend}
                  disabled={resending}
                  className="w-full flex items-center justify-center gap-2 py-3"
                >
                  <RefreshCw className={`w-4 h-4 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'Generating...' : 'Send Verification Link'}
                </Button>
              </div>
            ) : (
              <div className="pt-4">
                <Link to="/login">
                  <Button variant="primary" className="w-full py-3">
                    Sign In to Verify Email
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}

        {resendStatus && (
          <div className={`mt-4 p-3 rounded-lg text-xs ${resendStatus.ok ? 'bg-emerald-950/60 border border-emerald-700/60 text-emerald-300' : 'bg-rose-950/60 border border-rose-700/60 text-rose-300'}`}>
            <p>{resendStatus.message}</p>
            {resendStatus.devToken && (
              <div className="mt-2 pt-2 border-t border-plum-700/60">
                <span className="text-sand-muted">Dev Link: </span>
                <a
                  href={`/verify-email?token=${resendStatus.devToken}`}
                  className="text-lime underline font-mono break-all"
                >
                  Click to verify directly (Dev mode)
                </a>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
