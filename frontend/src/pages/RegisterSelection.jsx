import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  User,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Clock,
  Sparkles,
  KeyRound,
  Check,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';

export default function RegisterSelection() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();

  const [showSuperAdminModal, setShowSuperAdminModal] = useState(false);
  const [signingInSuperAdmin, setSigningInSuperAdmin] = useState(false);

  const handleSuperAdminFastLogin = async () => {
    try {
      setSigningInSuperAdmin(true);
      await login('superadmin@veriq.platform', 'PlatformAdmin#2026!');
      toast.success('Authenticated as Platform Super Admin. Welcome to Platform Console.');
      navigate('/super-admin');
    } catch (err) {
      toast.error(err.formattedMessage || 'Super Admin login failed');
    } finally {
      setSigningInSuperAdmin(false);
    }
  };

  const options = [
    {
      id: 'super_admin',
      title: 'Platform Administrator',
      role: 'Website Owner & Master Admin',
      badge: 'Website Master Admin',
      badgeColor: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40',
      description:
        'Website administrator console to govern all customer companies registered on VeriQ. Monitors company registration date & exact time, approves onboarding, and manages platform health.',
      features: [
        'Track all company registrations with exact date & time',
        'Review, approve, or reject company onboarding requests',
        'Multi-tenant workspace suspension & lifecycle control',
        'Platform telemetry & tenant privacy isolation',
      ],
      icon: ShieldCheck,
      accent: 'border-cyan-500/40 hover:border-cyan-400 ring-1 ring-cyan-500/20 shadow-cyan-500/10',
      buttonVariant: 'bg-cyan-400 text-plum-950 hover:bg-cyan-300 font-bold',
      buttonText: 'Access Console',
      onClick: () => setShowSuperAdminModal(true),
    },
    {
      id: 'company',
      title: 'Company Account',
      role: 'Company Administrator',
      badge: 'New Workspace',
      badgeColor: 'bg-lime/20 text-lime border-lime/30',
      description:
        'Register your company organization, initialize a multi-department workspace, and establish executive administration.',
      features: [
        'Isolated company database tenancy',
        'Multi-department employee directory',
        'Executive TQM & payroll analytics',
        'Approval Center for HR change control',
      ],
      path: '/register/company',
      icon: Building2,
      accent: 'border-lime/30 hover:border-lime group-hover:shadow-lime-glow',
      buttonVariant: 'bg-lime text-plum-950 hover:bg-lime-400 font-bold',
      buttonText: 'Continue',
      onClick: () => navigate('/register/company'),
    },
    {
      id: 'hr',
      title: 'HR Manager Account',
      role: 'People Operations',
      badge: 'Invitation Required',
      badgeColor: 'bg-lavender/20 text-lavender border-lavender/30',
      description:
        'Join your company’s HR workspace using a 32-character invitation token to manage workforce provisioning and payroll.',
      features: [
        'Workforce provisioning & record management',
        'Submit change requests for executive review',
        'Review and approve employee corrections',
        'Issue secure team & self-service invites',
      ],
      path: '/register/hr-manager',
      icon: Users,
      accent: 'border-lavender/30 hover:border-lavender',
      buttonVariant: 'bg-lavender text-plum-950 hover:bg-lavender-300 font-bold',
      buttonText: 'Continue',
      onClick: () => navigate('/register/hr-manager'),
    },
    {
      id: 'employee',
      title: 'Employee Account',
      role: 'Employee Self-Service & Workspace',
      badge: 'Invitation Required',
      badgeColor: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
      description:
        'Access your complete employee self-service portal: view personal profile, monthly pay slips, track quality score, and submit corrections.',
      features: [
        'Personal employee dashboard & profile',
        'Monthly pay slips & salary compensation',
        'Real-time data quality score & trust index',
        'Submit & track profile correction requests',
      ],
      path: '/register/employee',
      icon: User,
      accent: 'border-emerald-500/40 hover:border-emerald-400 ring-1 ring-emerald-500/20 shadow-emerald-500/10',
      buttonVariant: 'bg-emerald-400 text-plum-950 hover:bg-emerald-300 font-bold',
      buttonText: 'Continue',
      onClick: () => navigate('/register/employee'),
    },
  ];

  return (
    <div className="min-h-screen bg-plum-950 flex flex-col justify-center items-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-plum-800/30 rounded-full blur-3xl pointer-events-none -mr-32 -mt-32" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -ml-32 -mb-32" />

      <div className="relative w-full max-w-7xl space-y-8">
        {/* Header */}
        <div className="text-center space-y-3">
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-plum-900 border-2 border-lime/40 text-lime font-display font-extrabold text-2xl shadow-lime-glow mb-2 hover:scale-105 transition-transform"
          >
            V
          </Link>
          <h1 className="font-display font-black text-3xl sm:text-4xl text-ivory tracking-tight">
            Create Your <span className="text-lime">VeriQ</span> Account
          </h1>
          <p className="text-sm text-lavender/90 max-w-2xl mx-auto font-medium">
            Select your account registration category to access verified employee records, self-service portals, or website administration
          </p>
        </div>

        {/* 4 Category Cards (Platform Admin is FIRST) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {options.map((opt) => {
            const Icon = opt.icon;
            return (
              <div
                key={opt.id}
                onClick={opt.onClick}
                className={`group bg-plum-900/80 border rounded-3xl p-5 sm:p-6 shadow-2xl backdrop-blur-md flex flex-col justify-between transition-all duration-300 cursor-pointer hover:-translate-y-1.5 ${opt.accent}`}
              >
                <div className="space-y-4">
                  {/* Top Bar with Icon and Badge */}
                  <div className="flex items-start justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-plum-950/80 border border-plum-700/80 flex items-center justify-center text-ivory group-hover:scale-110 transition-transform">
                      <Icon className="w-5 h-5 text-ivory group-hover:text-cyan-400 transition-colors" />
                    </div>
                    <span
                      className={`text-[10px] font-mono font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full border ${opt.badgeColor}`}
                    >
                      {opt.badge}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div className="space-y-1">
                    <h2 className="font-display font-bold text-lg text-ivory group-hover:text-cyan-300 transition-colors">
                      {opt.title}
                    </h2>
                    <p className="text-[11px] font-mono text-muted-light uppercase tracking-wider">
                      {opt.role}
                    </p>
                    <p className="text-xs text-muted-light leading-relaxed pt-1 line-clamp-3">
                      {opt.description}
                    </p>
                  </div>

                  {/* Feature Checklist */}
                  <div className="space-y-1.5 pt-2 border-t border-plum-800/80">
                    {opt.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-1.5 text-2xs text-lavender/90">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0 mt-0.5" />
                        <span className="leading-snug">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Action Button */}
                <div className="pt-4 mt-3">
                  <button
                    type="button"
                    className={`w-full py-2.5 px-3 rounded-xl font-display font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md ${opt.buttonVariant}`}
                  >
                    <span>{opt.buttonText}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Security Note and Sign-In link */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between text-xs text-muted-light border-t border-plum-800/60 gap-4">
          <p className="text-2xs font-mono text-muted-light text-center sm:text-left">
            Have a 32-character invitation token? Select your designated role (Employee or HR Manager) to activate your account.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-lime hover:underline font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Already registered? Sign in</span>
          </Link>
        </div>
      </div>

      {/* ── PLATFORM ADMINISTRATOR ACCESS GATEWAY MODAL ──────────── */}
      {showSuperAdminModal && (
        <Modal
          isOpen={true}
          onClose={() => setShowSuperAdminModal(false)}
          title="VeriQ Platform Administrator Portal"
        >
          <div className="space-y-4 text-xs font-sans">
            <div className="p-4 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-800 dark:text-cyan-200">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="p-1.5 rounded-lg bg-cyan-500/20 text-cyan-400">
                  <ShieldCheck className="w-4 h-4" />
                </span>
                <span className="font-heading font-bold text-sm text-charcoal-900 dark:text-ivory">
                  Website Owner &amp; Platform Super Admin
                </span>
              </div>
              <p className="text-2xs leading-relaxed text-charcoal-800 dark:text-ivory-200">
                The Platform Administrator handles the entire VeriQ website and monitors all customer companies that register on the platform. You can see when each company registered (exact date &amp; time), their registration status, approve or reject applications, and monitor platform activities.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-2 text-2xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-muted">Platform Admin Account:</span>
                <span className="font-bold text-teal">superadmin@veriq.platform</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Permission Scope:</span>
                <span className="font-bold text-charcoal-800 dark:text-ivory">Global Platform Governance (RBAC)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Data Isolation:</span>
                <span className="font-bold text-emerald-500">Tenant Privacy Shield Active</span>
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
              <Button
                variant="primary"
                onClick={handleSuperAdminFastLogin}
                disabled={signingInSuperAdmin}
                className="w-full py-2.5 bg-teal text-white font-mono font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {signingInSuperAdmin
                    ? 'Authenticating Platform Admin...'
                    : '1-Click Sign In as Platform Super Admin'}
                </span>
              </Button>

              <Button
                variant="outline"
                onClick={() => navigate('/login?role=super_admin')}
                className="w-full py-2 font-mono text-xs flex items-center justify-center gap-1.5"
              >
                <span>Manual Login Screen</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}