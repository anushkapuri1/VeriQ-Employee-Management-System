import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Building2,
  Lock,
  User,
  ArrowRight,
  Sparkles,
  KeyRound
} from 'lucide-react';
import { invitationsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import LoadingState from '../components/ui/LoadingState';
import { validateFullName, validatePassword } from '../utils/validators';

export default function AcceptInvitation() {
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const initialToken = paramToken || searchParams.get('token') || '';
  const navigate = useNavigate();
  const { checkAuth } = useAuth();
  const toast = useToast();

  const [token, setToken] = useState(initialToken);
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(Boolean(initialToken));
  const [error, setError] = useState('');

  // Form
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const validateToken = async (tokenToVerify) => {
    const clean = (tokenToVerify || '').trim();
    if (!clean) return;
    try {
      setLoading(true);
      setError('');
      const res = await invitationsAPI.validate(clean);
      const invData = res.data.invitation || res.data;
      setInvitation({
        ...invData,
        company_name: res.data.company_name || invData.company_name || 'VeriQ Workspace',
        role: (res.data.role || invData.role || 'employee').toLowerCase(),
      });
      setToken(clean);
      if (invData.employee_name) {
        setFullName(invData.employee_name);
      }
    } catch (err) {
      setInvitation(null);
      setError(err.formattedMessage || 'Invalid or expired 32-character invitation token.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialToken) {
      validateToken(initialToken);
    } else {
      setLoading(false);
    }
  }, [initialToken]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const nameCheck = validateFullName(fullName);
    if (!nameCheck.valid) {
      setFormError(nameCheck.message);
      return;
    }

    const passCheck = validatePassword(password);
    if (!passCheck.valid) {
      setFormError(passCheck.message);
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match');
      return;
    }

    try {
      setSubmitting(true);
      await invitationsAPI.accept({
        token: token.trim(),
        full_name: fullName.trim(),
        password,
        confirm_password: confirmPassword,
      });
      await checkAuth();
      toast.success('Account created successfully! Welcome to VeriQ.');
      navigate('/');
    } catch (err) {
      setFormError(err.formattedMessage || 'Failed to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0C0A10] flex items-center justify-center p-4">
        <LoadingState message="Verifying secure invitation token..." />
      </div>
    );
  }

  if (!invitation) {
    return (
      <div className="min-h-screen bg-[#0C0A10] text-white flex items-center justify-center p-4 selection:bg-lime selection:text-black">
        <div className="max-w-md w-full space-y-6">
          <div className="flex items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-lime text-[#0A0A0C] flex items-center justify-center shadow-lime-glow font-display font-black text-lg">
              <ShieldCheck className="w-5 h-5 text-[#0A0A0C] stroke-[2.5]" />
            </div>
            <div>
              <span className="font-display font-black text-xl text-white tracking-wide block">
                VeriQ
              </span>
              <span className="text-[11px] font-mono text-lime tracking-tight block">
                Workspace Activation
              </span>
            </div>
          </div>

          <div className="p-8 rounded-3xl bg-[#15131C] border border-[#2B2738] shadow-2xl space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-[#241F2D] border border-lime/30 flex items-center justify-center mx-auto text-lime">
                <KeyRound className="w-6 h-6" />
              </div>
              <h1 className="font-display font-extrabold text-xl text-white">
                Enter Invitation Token
              </h1>
              <p className="text-xs text-[#8A8594] leading-relaxed">
                Paste your single-use 32-character invitation token to join your company workspace.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-coral/15 border border-coral/30 text-xs text-coral flex items-start gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                validateToken(token);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-2xs font-mono uppercase tracking-wider text-[#8A8594] mb-1.5">
                  32-Character Invitation Token
                </label>
                <input
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value.trim())}
                  placeholder="Paste 32-character token (e.g. f79dbea6...)"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2738] bg-[#0C0A10] text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-lime"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full bg-lime text-[#0A0A0C] font-bold text-xs py-2.5 rounded-xl shadow-lime-glow flex items-center justify-center gap-1.5"
              >
                <span>Verify Token &amp; Continue</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className="pt-3 border-t border-[#2B2738] text-center">
              <Link to="/register" className="text-2xs text-[#8A8594] hover:text-white transition-colors">
                &larr; Back to Role Selection
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0C0A10] text-white flex items-center justify-center p-4 selection:bg-lime selection:text-black">
      <div className="max-w-md w-full space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-lime text-[#0A0A0C] flex items-center justify-center shadow-lime-glow font-display font-black text-lg">
            <ShieldCheck className="w-5 h-5 text-[#0A0A0C] stroke-[2.5]" />
          </div>
          <div>
            <span className="font-display font-black text-xl text-white tracking-wide block">
              VeriQ
            </span>
            <span className="text-[11px] font-mono text-lime tracking-tight block">
              The Science of Data Accuracy
            </span>
          </div>
        </div>

        {/* Card */}
        <div className="p-8 rounded-3xl bg-[#15131C] border border-[#2B2738] shadow-2xl space-y-6">
          <div className="space-y-2 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal/10 border border-teal/30 text-teal font-mono text-xs font-bold tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>TEAM INVITATION</span>
            </div>
            <h2 className="font-display font-extrabold text-xl text-white">
              Join {invitation.company_name}
            </h2>
            <p className="text-xs text-[#8A8594]">
              You have been invited as{' '}
              <strong className="text-white capitalize font-mono">
                {invitation.role.replace('_', ' ')}
              </strong>
            </p>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 text-xs text-coral flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-[#8A8594] mb-1.5">
                Invited Work Email
              </label>
              <input
                type="email"
                value={invitation.email}
                disabled
                className="w-full px-3 py-2.5 rounded-xl border border-[#2B2738] bg-[#0C0A10] text-[#A19BAA] font-mono text-xs cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-[#8A8594] mb-1.5">
                Your Full Name *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Johnathan Doe"
                required
                className="w-full px-3 py-2.5 rounded-xl border border-[#2B2738] bg-[#0C0A10] text-white focus:outline-none focus:ring-2 focus:ring-lime text-xs"
              />
            </div>

            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-[#8A8594] mb-1.5">
                Set Strong Password *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 8 chars, 1 uppercase, 1 symbol"
                required
                className="w-full px-3 py-2.5 rounded-xl border border-[#2B2738] bg-[#0C0A10] text-white focus:outline-none focus:ring-2 focus:ring-lime text-xs"
              />
            </div>

            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-[#8A8594] mb-1.5">
                Confirm Password *
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                required
                className="w-full px-3 py-2.5 rounded-xl border border-[#2B2738] bg-[#0C0A10] text-white focus:outline-none focus:ring-2 focus:ring-lime text-xs"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="w-full bg-lime hover:bg-[#cbf550] text-[#0A0A0C] font-bold py-3 shadow-lime-glow flex items-center justify-center gap-2 mt-2"
            >
              <span>{submitting ? 'Setting up workspace...' : 'Accept Invitation & Enter'}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
