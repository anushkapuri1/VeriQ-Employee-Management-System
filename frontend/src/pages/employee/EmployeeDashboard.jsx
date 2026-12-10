import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Send,
  Building2,
  Calendar,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { employeesAPI, correctionsAPI } from '../../services/api';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [employee, setEmployee] = useState(null);
  const [quality, setQuality] = useState(null);
  const [recentRequests, setRecentRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const [empRes, qualRes, corrRes] = await Promise.all([
        employeesAPI.getMyProfile(),
        employeesAPI.getMyQuality(),
        correctionsAPI.getAll(),
      ]);
      setEmployee(empRes.data.employee);
      setQuality(qualRes.data);
      setRecentRequests(corrRes.data.corrections || []);
    } catch (err) {
      console.error('Failed to load employee portal data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading) {
    return <LoadingState message="Loading your Self-Service Workspace..." />;
  }

  const pendingRequests = recentRequests.filter((r) => r.status === 'Pending');
  const issuesCount = quality?.issues?.length || 0;
  const completeness = quality?.completeness_score || 100;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-plum-950 via-[#1C1726] to-plum-900 border border-[#2B2338] text-white shadow-xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime/10 border border-lime/30 text-lime font-mono text-xs font-bold tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>EMPLOYEE SELF-SERVICE PORTAL</span>
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight text-white">
              Welcome back, {employee?.full_name || user?.full_name}!
            </h1>
            <p className="text-sm font-sans text-[#A19BAA] max-w-xl leading-relaxed">
              Maintain your official workforce record, monitor data accuracy compliance, and submit verified profile corrections directly to HR.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              onClick={() => navigate('/my-requests')}
              className="flex items-center gap-2 bg-[#D7FF64] hover:bg-[#cbf550] text-[#0A0A0C] font-bold shadow-lime-glow"
            >
              <Send className="w-4 h-4" />
              <span>Request Correction</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate('/my-profile')}
              className="flex items-center gap-2 border-white/20 text-white hover:bg-white/10"
            >
              <User className="w-4 h-4" />
              <span>View Full Profile</span>
            </Button>
          </div>
        </div>

        {/* Subtle background glow */}
        <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-lime/10 blur-3xl pointer-events-none" />
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Profile Completeness */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-muted">Data Completeness</span>
            <span className="w-8 h-8 rounded-xl bg-teal/10 text-teal flex items-center justify-center font-bold">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-3xl text-charcoal-900 dark:text-ivory">
                {completeness}%
              </span>
              <span className="text-xs font-mono text-muted">Field coverage</span>
            </div>
            <div className="w-full h-2 rounded-full bg-ivory-200 dark:bg-charcoal-700 mt-3 overflow-hidden">
              <div
                className="h-full bg-teal transition-all duration-500 rounded-full"
                style={{ width: `${completeness}%` }}
              />
            </div>
          </div>
        </Card>

        {/* Quality Defect Status */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-muted">Quality Health</span>
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                issuesCount === 0 ? 'bg-lime/20 text-lime-dark dark:text-lime' : 'bg-coral/20 text-coral'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-3xl text-charcoal-900 dark:text-ivory">
                {issuesCount === 0 ? 'Verified' : `${issuesCount} Issue${issuesCount > 1 ? 's' : ''}`}
              </span>
            </div>
            <p className="text-xs text-muted mt-2">
              {issuesCount === 0
                ? 'Your record meets 100% of TQM quality criteria'
                : 'Attention needed: formatting or missing fields detected'}
            </p>
          </div>
        </Card>

        {/* Pending HR Reviews */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-muted">Pending HR Reviews</span>
            <span className="w-8 h-8 rounded-xl bg-lavender/20 text-lavender flex items-center justify-center font-bold">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-3xl text-charcoal-900 dark:text-ivory">
                {pendingRequests.length}
              </span>
              <span className="text-xs font-mono text-muted">In review</span>
            </div>
            <p className="text-xs text-muted mt-2">
              {pendingRequests.length === 0 ? 'No open correction requests' : 'HR administration is assessing updates'}
            </p>
          </div>
        </Card>

        {/* Employee ID & Work Identifier */}
        <Card className="p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase tracking-wider text-muted">Employee Identifier</span>
            <span className="w-8 h-8 rounded-xl bg-plum-900/10 dark:bg-plum-900/40 text-plum-900 dark:text-lime flex items-center justify-center font-bold">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-4">
            <span className="font-mono font-bold text-xl text-charcoal-900 dark:text-ivory tracking-wide block">
              {employee?.employee_id || 'N/A'}
            </span>
            <p className="text-xs text-muted mt-2 truncate">
              {employee?.department_name || 'Department Unassigned'}
            </p>
          </div>
        </Card>
      </div>

      {/* Two Column Layout: Quick Profile Overview & Recent Correction Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Official Profile Snapshot (1 Col) */}
        <Card className="p-6 space-y-5 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
              <User className="w-4 h-4 text-lime" />
              <span>Official Snapshot</span>
            </h2>
            <Badge variant="success" size="sm">
              {employee?.status || 'Active'}
            </Badge>
          </div>

          <div className="space-y-3.5 text-xs font-sans">
            <div>
              <span className="text-muted block text-2xs uppercase tracking-wider font-mono">Full Legal Name</span>
              <span className="font-bold text-sm text-charcoal-900 dark:text-ivory mt-0.5 block">
                {employee?.full_name}
              </span>
            </div>

            <div>
              <span className="text-muted block text-2xs uppercase tracking-wider font-mono">Registered Email</span>
              <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                <span className="truncate">{employee?.email}</span>
              </span>
            </div>

            <div>
              <span className="text-muted block text-2xs uppercase tracking-wider font-mono">Contact Phone</span>
              <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                <span>{employee?.phone}</span>
              </span>
            </div>

            <div>
              <span className="text-muted block text-2xs uppercase tracking-wider font-mono">Designation & Role</span>
              <span className="font-medium text-charcoal-900 dark:text-ivory mt-0.5 block">
                {employee?.designation}
              </span>
            </div>

            <div>
              <span className="text-muted block text-2xs uppercase tracking-wider font-mono">Assigned Workplace</span>
              <span className="font-mono text-charcoal-800 dark:text-ivory mt-0.5 block flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-muted flex-shrink-0" />
                <span>{employee?.country || 'India'}</span>
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700">
            <button
              onClick={() => navigate('/my-profile')}
              className="w-full flex items-center justify-center gap-2 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 text-xs font-mono font-bold text-charcoal dark:text-ivory hover:border-lime transition-colors"
            >
              <span>Review Complete Profile</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </Card>

        {/* Right Column: Correction Requests Timeline (2 Cols) */}
        <Card className="p-6 space-y-5 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <div>
              <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
                <ClipboardCheck className="w-4 h-4 text-lime" />
                <span>Recent Correction Requests</span>
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Track status updates and HR review feedback for your data change submissions
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/my-requests')}
              className="text-xs font-mono"
            >
              All Requests
            </Button>
          </div>

          {recentRequests.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-ivory-200 dark:bg-charcoal-800 text-muted mx-auto flex items-center justify-center">
                <ClipboardCheck className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                No Correction Requests Submitted
              </h3>
              <p className="text-xs text-muted max-w-sm mx-auto">
                If your contact information, legal name, or residence country changes, submit a correction request for HR review.
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('/my-requests')}
                className="mt-2 bg-lime text-charcoal-900 font-bold"
              >
                Submit First Request
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentRequests.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-canvas-border dark:border-charcoal-700/80 bg-ivory-50/50 dark:bg-charcoal-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-lime/40 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-2xs uppercase tracking-wider text-muted">
                        Request #{req.id}
                      </span>
                      <span className="text-muted">•</span>
                      <span className="font-bold text-xs text-charcoal-900 dark:text-ivory capitalize">
                        {req.field_name.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="text-xs text-charcoal-800 dark:text-ivory-200 flex items-center gap-2">
                      <span className="line-through text-muted">{req.current_value || '(Empty)'}</span>
                      <span className="text-muted">→</span>
                      <span className="font-bold text-lime-dark dark:text-lime">{req.proposed_value}</span>
                    </div>
                    {req.reviewer_comment && (
                      <p className="text-2xs text-muted italic mt-1">
                        HR Note: "{req.reviewer_comment}"
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <span
                      className={`text-[11px] font-mono font-bold px-2.5 py-1 rounded-full border ${
                        req.status === 'Approved'
                          ? 'bg-teal/10 text-teal border-teal/30'
                          : req.status === 'Rejected'
                          ? 'bg-coral/10 text-coral border-coral/30'
                          : req.status === 'Cancelled'
                          ? 'bg-muted/10 text-muted border-muted/30'
                          : 'bg-lavender/10 text-lavender border-lavender/30 animate-pulse'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
