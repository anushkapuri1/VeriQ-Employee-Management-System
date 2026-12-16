import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  ShieldAlert,
  ShieldCheck,
  Activity,
  History,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Unlock,
  RefreshCw,
  Search,
  ExternalLink,
  Server,
  X,
  Clock,
  XCircle,
  FileText,
  Calendar,
  Filter,
  ArrowRight,
  TrendingUp,
  RotateCcw,
  Eye,
  Info,
  ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import { superAdminAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

const STATUS_COLORS = {
  active: '#0D9488',
  pending_review: '#F59E0B',
  rejected: '#EF4444',
  suspended: '#6B7280',
  verified: '#3B82F6',
};

const formatDateTime = (dateString) => {
  if (!dateString) return { date: '—', time: '—', full: '—' };
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return { date: '—', time: '—', full: '—' };

  const dateFormatted = d.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  return {
    date: dateFormatted,
    time: timeFormatted,
    full: `${dateFormatted} at ${timeFormatted}`,
  };
};

const getRelativeTime = (dateString) => {
  if (!dateString) return '';
  const now = new Date();
  const d = new Date(dateString);
  if (isNaN(d.getTime())) return '';
  const diffSec = Math.floor((now - d) / 1000);
  if (diffSec < 0) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return '';
};

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [activityEvents, setActivityEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  // Active Tab
  const [activeTab, setActiveTab] = useState('companies'); // 'companies' | 'pending' | 'activity'

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortField, setSortField] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  // Company Timeline & Details Modal
  const [selectedCompanyId, setSelectedCompanyId] = useState(null);
  const [companyDetails, setCompanyDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Action Modals
  const [actionCompany, setActionCompany] = useState(null);
  const [actionType, setActionType] = useState(null); // 'approve' | 'reject' | 'suspend' | 'activate'
  const [actionNotes, setActionNotes] = useState('');
  const [actionProcessing, setActionProcessing] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (location.pathname.includes('/pending')) {
      setActiveTab('pending');
      setStatusFilter('pending_review');
    } else if (location.pathname.includes('/activity') || location.pathname.includes('/audit')) {
      setActiveTab('activity');
      setStatusFilter('');
    } else {
      setActiveTab('companies');
      setStatusFilter('');
    }
  }, [location.pathname]);

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {
        search: searchQuery,
        sort_by: sortField,
        sort_dir: sortDir,
      };
      if (activeTab === 'pending') {
        params.status = 'pending_review';
      } else if (statusFilter) {
        params.status = statusFilter;
      }

      const [statsRes, compRes, actRes] = await Promise.all([
        superAdminAPI.getStats(),
        superAdminAPI.getCompanies(params),
        superAdminAPI.getActivity({ per_page: 30 }).catch(() => ({ data: { events: [] } })),
      ]);

      setStats(statsRes.data || null);
      setCompanies(compRes.data.companies || []);
      setActivityEvents(actRes.data.events || []);
    } catch (err) {
      console.error('Failed to load Super Admin data:', err);
      toast.error('Failed to load platform data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, statusFilter, sortField, sortDir]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleOpenCompanyTimeline = async (companyId) => {
    setSelectedCompanyId(companyId);
    setDetailsLoading(true);
    try {
      const res = await superAdminAPI.getCompany(companyId);
      setCompanyDetails(res.data);
    } catch (err) {
      toast.error('Failed to load company details and timeline');
      setSelectedCompanyId(null);
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleOpenAction = (company, type) => {
    setActionCompany(company);
    setActionType(type);
    setActionNotes(
      type === 'approve'
        ? 'Verified organizational identity and credentials. Approved for SaaS onboarding.'
        : ''
    );
  };

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionCompany || !actionType) return;

    if (actionType === 'reject' && !actionNotes.trim()) {
      toast.error('Rejection reason is mandatory.');
      return;
    }

    try {
      setActionProcessing(true);
      if (actionType === 'approve') {
        await superAdminAPI.approveCompany(actionCompany.id, { notes: actionNotes });
        toast.success(`Company '${actionCompany.name}' approved successfully!`);
      } else if (actionType === 'reject') {
        await superAdminAPI.rejectCompany(actionCompany.id, { notes: actionNotes });
        toast.success(`Company '${actionCompany.name}' has been rejected.`);
      } else if (actionType === 'suspend') {
        await superAdminAPI.updateCompanyStatus(actionCompany.id, {
          status: 'suspended',
          reason: actionNotes.trim() || 'Super Admin suspension',
        });
        toast.success(`Company '${actionCompany.name}' has been suspended.`);
      } else if (actionType === 'activate') {
        await superAdminAPI.updateCompanyStatus(actionCompany.id, {
          status: 'active',
          reason: actionNotes.trim() || 'Super Admin re-activation',
        });
        toast.success(`Company '${actionCompany.name}' reactivated successfully!`);
      }

      setActionCompany(null);
      setActionType(null);
      setActionNotes('');
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Action failed');
    } finally {
      setActionProcessing(false);
    }
  };

  // Trajectory Chart Data
  const monthlyData = stats?.charts?.trend
    ? stats.charts.trend.map((t) => ({ month: t.month, count: t.companies }))
    : (stats?.monthly_registrations || [
        { month: 'Jun 2026', count: 1 },
        { month: 'Jul 2026', count: 2 },
        { month: 'Aug 2026', count: 3 },
        { month: 'Sep 2026', count: 2 },
        { month: 'Oct 2026', count: 4 },
        { month: 'Nov 2026', count: stats?.companies?.total || 5 },
      ]);

  // Status Distribution Chart Data
  const distributionData = [
    { name: 'Active', value: stats?.companies?.active || 0, color: '#0D9488' },
    { name: 'Pending', value: stats?.companies?.pending_approval || 0, color: '#F59E0B' },
    { name: 'Rejected', value: stats?.companies?.rejected || 0, color: '#EF4444' },
    { name: 'Suspended', value: stats?.companies?.suspended || 0, color: '#6B7280' },
  ];

  if (loading && !stats) {
    return <LoadingState message="Loading Platform Administration Console..." />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in text-charcoal-900 dark:text-ivory pb-12">
      {/* ── HEADER BANNER ────────────────────────────────────────── */}
      <div className="p-6 rounded-3xl bg-[#0C0A10] text-white border border-[#2B2738] shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-coral/20 border border-coral/30 text-coral font-mono text-xs font-bold tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>PLATFORM SUPER ADMIN CONSOLE</span>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal/20 border border-teal/40 text-teal font-mono text-2xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>TENANT PRIVACY SHIELD: ACTIVE (NO INSIDE DETAILS LEAKED)</span>
            </div>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl tracking-tight text-white">
            Multi-Tenant Platform Governance
          </h1>
          <p className="text-xs text-[#8A8594] max-w-xl mt-1">
            Global monitoring, tenant workspace lifecycle management, platform enrollment reviews, and platform activity telemetry. Super Admin does not access tenant employee personal files or salary details.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          className="flex items-center gap-1.5 self-start md:self-center font-mono text-xs border-white/20 text-white hover:bg-white/10"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Telemetry</span>
        </Button>
      </div>

      {/* ── 6 OVERVIEW METRIC CARDS ──────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Total Companies */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-teal">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            Total Companies
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-charcoal-900 dark:text-ivory mt-1">
            {stats?.companies?.total || 0}
          </span>
          <span className="text-2xs font-mono text-muted mt-1">registered</span>
        </Card>

        {/* Active Companies */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-[#0D9488]">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            Active
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-teal mt-1">
            {stats?.companies?.active || 0}
          </span>
          <span className="text-2xs font-mono text-teal font-bold mt-1">operational</span>
        </Card>

        {/* Pending Approvals */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-amber-500">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            Pending Review
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-amber-500 mt-1">
            {stats?.companies?.pending_approval || 0}
          </span>
          <span className="text-2xs font-mono text-amber-500 font-bold mt-1">needs review</span>
        </Card>

        {/* Rejected Companies */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-coral">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            Rejected
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-coral mt-1">
            {stats?.companies?.rejected || 0}
          </span>
          <span className="text-2xs font-mono text-muted mt-1">declined</span>
        </Card>

        {/* Suspended Companies */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-gray-400">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            Suspended
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-charcoal-700 dark:text-ivory-300 mt-1">
            {stats?.companies?.suspended || 0}
          </span>
          <span className="text-2xs font-mono text-muted mt-1">deactivated</span>
        </Card>

        {/* New 30d Registrations */}
        <Card className="p-4 flex flex-col justify-between border-l-4 border-l-indigo-500">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted">
            New (30 Days)
          </span>
          <span className="font-heading font-black text-2xl sm:text-3xl text-indigo-500 mt-1">
            +{stats?.companies?.new_last_30_days || 0}
          </span>
          <span className="text-2xs font-mono text-muted mt-1">velocity</span>
        </Card>
      </div>

      {/* ── VISUAL ANALYTICS: CHARTS ROW ─────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Monthly Registration Trajectory (Col 7) */}
        <Card className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory">
                Platform Enrollment Trajectory
              </h3>
              <p className="text-2xs font-mono text-muted">
                New company workspaces registered over monthly cycle
              </p>
            </div>
            <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-teal/10 text-teal border border-teal/20">
              +{stats?.companies?.new_last_30_days || 0} this month
            </span>
          </div>

          <div className="h-52 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0D9488" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0D9488" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.3} vertical={false} />
                <XAxis dataKey="month" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="p-2 rounded-lg bg-[#0C0A10] border border-[#2B2738] text-white text-xs">
                          <p className="font-bold text-teal">{payload[0].payload.month}</p>
                          <p className="font-mono mt-0.5">{payload[0].value} Companies Enrolled</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area type="monotone" dataKey="count" stroke="#0D9488" strokeWidth={2.5} fill="url(#regGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Right: Workspace Distribution & Health (Col 5) */}
        <Card className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory">
                Workspace Status Breakdown
              </h3>
              <p className="text-2xs font-mono text-muted">
                Current authorization standing of all enrolled workspaces
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-2xs font-mono text-teal font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>DB Active</span>
            </div>
          </div>

          <div className="h-52 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" opacity={0.3} vertical={false} />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} allowDecimals={false} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="p-2 rounded-lg bg-[#0C0A10] border border-[#2B2738] text-white text-xs">
                          <p className="font-bold">{payload[0].payload.name}</p>
                          <p className="font-mono mt-0.5">{payload[0].value} Workspaces</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={32}>
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ── TABS: COMPANIES DIRECTORY vs PENDING vs ACTIVITY ─────── */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-canvas-border dark:border-charcoal-700 pb-4">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 text-xs font-mono">
            <button
              onClick={() => {
                setActiveTab('companies');
                setStatusFilter('');
                navigate('/super-admin/companies');
              }}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'companies'
                  ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>All Companies ({companies.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('pending');
                setStatusFilter('pending_review');
                navigate('/super-admin/pending');
              }}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'pending'
                  ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Approvals ({stats?.companies?.pending_approval || 0})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('activity');
                navigate('/super-admin/activity');
              }}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'activity'
                  ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Platform Activity Events</span>
            </button>
          </div>

          {/* Search & Filters */}
          {activeTab !== 'activity' && (
            <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
              {activeTab === 'companies' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-sans text-charcoal dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime"
                >
                  <option value="">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              )}

              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search name, ID, email..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-sans text-charcoal dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      superAdminAPI
                        .getCompanies({ search: '', status: statusFilter })
                        .then((res) => setCompanies(res.data.companies || []));
                    }}
                    className="absolute right-2 top-2 text-muted hover:text-charcoal dark:hover:text-ivory"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <Button type="submit" variant="outline" size="xs">
                Search
              </Button>
            </form>
          )}
        </div>

        {/* ── TAB 1 & 2: COMPANIES TABLE ───────────────────────────── */}
        {activeTab !== 'activity' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 text-2xs font-mono uppercase tracking-wider text-muted">
                  <th className="py-3 px-3">Company Workspace</th>
                  <th className="py-3 px-3">Registration ID &amp; Region</th>
                  <th className="py-3 px-3">Primary Administrator</th>
                  <th className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal" />
                      <span>Registered Date &amp; Time</span>
                    </div>
                  </th>
                  <th className="py-3 px-3">Registration Status</th>
                  <th className="py-3 px-3">Verification</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                {companies.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="py-10 text-center text-muted">
                      No company records found matching current criteria.
                    </td>
                  </tr>
                ) : (
                  companies.map((c) => {
                    const statusKey = (c.status || 'pending_review').toLowerCase();
                    const isPending = [
                      'pending_review',
                      'pending_email_verification',
                      'verified',
                      'pending',
                      'pending_approval',
                    ].includes(statusKey);
                    const isEmailVerified = c.verification_status === 'verified';
                    const isActive = statusKey === 'active';
                    const isSuspended = statusKey === 'suspended';
                    const isRejected = statusKey === 'rejected';

                    return (
                      <tr
                        key={c.id}
                        className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40 transition-colors"
                      >
                        {/* Company Name & Metadata */}
                        <td className="py-3.5 px-3">
                          <div className="font-bold text-sm text-charcoal-900 dark:text-ivory">
                            {c.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#356AE6]/10 text-[#356AE6] dark:text-[#7AA2FF]">
                              {c.industry_label || c.industry || 'IT & Software'}
                            </span>
                            <span className="text-2xs font-mono text-muted">
                              {c.city ? `${c.city} • ` : ''}slug: {c.normalized_name}
                            </span>
                          </div>
                        </td>

                        {/* ID & Country */}
                        <td className="py-3.5 px-3 font-mono">
                          <div className="font-bold text-charcoal-800 dark:text-ivory-200">
                            #{c.id}
                          </div>
                          <div className="text-2xs text-muted">
                            {c.country || 'Global'}
                          </div>
                        </td>

                        {/* Primary Admin */}
                        <td className="py-3.5 px-3">
                          <div className="font-medium text-charcoal-900 dark:text-ivory">
                            {c.admin_name || 'Admin'}
                          </div>
                          <div className="text-2xs font-mono text-muted">
                            {c.admin_email}
                          </div>
                        </td>

                        {/* Registered Date & Time */}
                        <td className="py-3.5 px-3 font-mono text-2xs whitespace-nowrap">
                          {c.created_at ? (
                            (() => {
                              const dt = formatDateTime(c.created_at);
                              const rel = getRelativeTime(c.created_at);
                              return (
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-1.5 text-charcoal-900 dark:text-ivory font-bold">
                                    <Calendar className="w-3 h-3 text-teal shrink-0" />
                                    <span>{dt.date}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-muted">
                                    <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                                    <span>{dt.time}</span>
                                    {rel && (
                                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-ivory-200 dark:bg-charcoal-700 text-charcoal-700 dark:text-ivory-300 font-semibold">
                                        {rel}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>

                        {/* Registration Status */}
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                              isActive
                                ? 'bg-teal/10 text-teal border-teal/30'
                                : isPending
                                ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                                : isRejected
                                ? 'bg-coral/10 text-coral border-coral/30'
                                : 'bg-gray-500/10 text-gray-400 border-gray-500/30'
                            }`}
                          >
                            {statusKey.toUpperCase().replace('_', ' ')}
                          </span>
                        </td>

                        {/* Verification Status */}
                        <td className="py-3.5 px-3 font-mono text-2xs">
                          {c.verification_status === 'verified' ? (
                            <span className="text-teal font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Verified</span>
                            </span>
                          ) : (
                            <span className="text-amber-500 font-bold flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{c.verification_status || 'Unverified'}</span>
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Inspect Timeline Button */}
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleOpenCompanyTimeline(c.id)}
                              className="font-mono text-xs flex items-center gap-1"
                              title="Inspect Timeline & Review History"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Timeline</span>
                            </Button>

                            {/* Pending State Actions */}
                            {isPending && (
                              <>
                                <Button
                                  variant="primary"
                                  size="xs"
                                  onClick={() => handleOpenAction(c, 'approve')}
                                  disabled={!isEmailVerified && statusKey === 'pending_email_verification'}
                                  title={
                                    !isEmailVerified && statusKey === 'pending_email_verification'
                                      ? 'Owner must verify their email before approval'
                                      : 'Approve and activate company workspace'
                                  }
                                  className="bg-teal text-white font-mono disabled:opacity-50"
                                >
                                  <Unlock className="w-3 h-3 mr-1" />
                                  <span>{!isEmailVerified && statusKey === 'pending_email_verification' ? 'Needs Email Verification' : 'Approve'}</span>
                                </Button>
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => handleOpenAction(c, 'reject')}
                                  className="text-coral border-coral/30 hover:bg-coral/10 font-mono"
                                >
                                  <Lock className="w-3 h-3 mr-1" />
                                  <span>Reject</span>
                                </Button>
                              </>
                            )}

                            {/* Active State Actions */}
                            {isActive && (
                              <Button
                                variant="outline"
                                size="xs"
                                onClick={() => handleOpenAction(c, 'suspend')}
                                className="text-coral border-coral/30 hover:bg-coral/10 font-mono"
                              >
                                <Lock className="w-3 h-3 mr-1" />
                                <span>Suspend</span>
                              </Button>
                            )}

                            {/* Suspended or Rejected Actions */}
                            {(isSuspended || isRejected) && (
                              <Button
                                variant="primary"
                                size="xs"
                                onClick={() => handleOpenAction(c, 'activate')}
                                className="bg-teal text-white font-mono"
                              >
                                <Unlock className="w-3 h-3 mr-1" />
                                <span>Re-Activate</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ── TAB 3: PLATFORM ACTIVITY EVENTS ──────────────────────── */}
        {activeTab === 'activity' && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-teal/10 border border-teal/20 text-teal text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                <strong>Platform Audit Isolation:</strong> High-level system lifecycle events (workspace enrollments, approvals, suspensions, security configuration) are recorded here. Tenant operational defect logs and employee salaries are kept in private company scopes.
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-sans">
                <thead>
                  <tr className="border-b border-canvas-border dark:border-charcoal-700 text-2xs font-mono uppercase tracking-wider text-muted">
                    <th className="py-3 px-3">Timestamp</th>
                    <th className="py-3 px-3">Activity</th>
                    <th className="py-3 px-3">Company Workspace</th>
                    <th className="py-3 px-3">Actor</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                  {activityEvents.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-muted">
                        No platform activity events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    activityEvents.map((evt) => (
                      <tr
                        key={evt.id}
                        className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40 transition-colors"
                      >
                        <td className="py-3 px-3 font-mono text-2xs whitespace-nowrap">
                          {(() => {
                            const dt = formatDateTime(evt.created_at);
                            const rel = getRelativeTime(evt.created_at);
                            return (
                              <div className="space-y-0.5">
                                <div className="text-charcoal-900 dark:text-ivory font-medium flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-teal shrink-0" />
                                  <span>{dt.date}</span>
                                </div>
                                <div className="text-muted flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-amber-500 shrink-0" />
                                  <span>{dt.time}</span>
                                  {rel && (
                                    <span className="text-[10px] text-muted-light font-sans">({rel})</span>
                                  )}
                                </div>
                              </div>
                            );
                          })()}
                        </td>

                        <td className="py-3 px-3">
                          <span className="font-mono text-2xs font-bold px-2 py-0.5 rounded bg-ivory-200 dark:bg-charcoal-700 text-charcoal-800 dark:text-ivory">
                            {evt.activity_type}
                          </span>
                        </td>

                        <td className="py-3 px-3 font-medium text-charcoal-900 dark:text-ivory">
                          {evt.company_name || 'Platform (Global)'}
                        </td>

                        <td className="py-3 px-3 font-mono text-2xs text-charcoal-800 dark:text-ivory-200">
                          {evt.actor_name || 'System Service'}
                        </td>

                        <td className="py-3 px-3 font-mono text-2xs">
                          <span
                            className={`font-bold ${
                              evt.status === 'SUCCESS' ? 'text-teal' : 'text-coral'
                            }`}
                          >
                            {evt.status}
                          </span>
                        </td>

                        <td
                          className="py-3 px-3 text-muted max-w-md truncate"
                          title={evt.description}
                        >
                          {evt.description}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>

      {/* ── COMPANY TIMELINE & ENROLLMENT MODAL ───────────────────── */}
      {selectedCompanyId && (
        <Modal
          isOpen={true}
          onClose={() => {
            setSelectedCompanyId(null);
            setCompanyDetails(null);
          }}
          title={
            companyDetails
              ? `Workspace Enrollment Timeline: ${companyDetails.company.name}`
              : 'Loading Timeline...'
          }
        >
          {detailsLoading || !companyDetails ? (
            <LoadingState message="Fetching enrollment audit history..." />
          ) : (
            <div className="space-y-5 text-xs font-sans max-h-[75vh] overflow-y-auto pr-1">
              {/* Workspace Header Summary */}
              <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-heading font-black text-lg text-charcoal-900 dark:text-ivory">
                      {companyDetails.company.name}
                    </h3>
                    <p className="text-2xs font-mono text-muted">
                      ID: #{companyDetails.company.id} • Slug: {companyDetails.company.normalized_name} • {companyDetails.company.country}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-bold text-xs px-2.5 py-1 rounded-full border ${
                      companyDetails.company.status === 'active'
                        ? 'bg-teal/10 text-teal border-teal/30'
                        : companyDetails.company.status === 'pending_review'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/30'
                        : 'bg-coral/10 text-coral border-coral/30'
                    }`}
                  >
                    {companyDetails.company.status.toUpperCase()}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-canvas-border dark:border-charcoal-700 text-2xs font-mono">
                  <div>
                    <span className="text-muted block">Administrator:</span>
                    <span className="font-bold text-charcoal-800 dark:text-ivory-200">
                      {companyDetails.admin.name} ({companyDetails.admin.email})
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Current Provisioned Employees:</span>
                    <span className="font-bold text-charcoal-800 dark:text-ivory-200">
                      {companyDetails.stats.total_employees} staff members
                    </span>
                  </div>
                </div>
              </div>

              {/* Enrollment Timeline */}
              <div>
                <h4 className="text-2xs font-mono uppercase tracking-wider text-muted font-bold mb-3 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" />
                  <span>Enrollment &amp; Lifecycle Milestones</span>
                </h4>

                <div className="relative pl-6 space-y-4 border-l-2 border-canvas-border dark:border-charcoal-700 ml-3">
                  {/* Step 1: Registered */}
                  <div className="relative">
                    <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-teal border-2 border-white dark:border-charcoal-900" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-charcoal-900 dark:text-ivory">
                          Initial Registration
                        </span>
                        {(() => {
                          const dt = formatDateTime(companyDetails.company.created_at);
                          const rel = getRelativeTime(companyDetails.company.created_at);
                          return (
                            <div className="flex items-center gap-1.5 text-2xs font-mono">
                              <span className="px-2 py-0.5 rounded bg-teal/10 text-teal font-bold border border-teal/20 flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                {dt.date}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-ivory-200 dark:bg-charcoal-700 text-charcoal-800 dark:text-ivory flex items-center gap-1">
                                <Clock className="w-3 h-3 text-amber-500" />
                                {dt.time}
                              </span>
                              {rel && (
                                <span className="text-muted text-[10px]">
                                  ({rel})
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                      <p className="text-2xs text-muted mt-1">
                        Company registration submitted by {companyDetails.admin.name} ({companyDetails.admin.email}).
                      </p>
                    </div>
                  </div>

                  {/* Step 2: Email Verification */}
                  <div className="relative">
                    <div
                      className={`absolute -left-[31px] top-0 w-4 h-4 rounded-full border-2 border-white dark:border-charcoal-900 ${
                        companyDetails.company.verification_status === 'verified'
                          ? 'bg-teal'
                          : 'bg-amber-500'
                      }`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-charcoal-900 dark:text-ivory">
                          Email Verification
                        </span>
                        <span className="text-2xs font-mono text-teal font-bold">
                          {companyDetails.company.verification_status === 'verified'
                            ? 'Verified'
                            : 'Pending Email Confirmation'}
                        </span>
                      </div>
                      <p className="text-2xs text-muted mt-0.5">
                        Email ownership verification state.
                      </p>
                    </div>
                  </div>

                  {/* Step 3: Admin Review */}
                  <div className="relative">
                    <div
                      className={`absolute -left-[31px] top-0 w-4 h-4 rounded-full border-2 border-white dark:border-charcoal-900 ${
                        companyDetails.company.status === 'active'
                          ? 'bg-teal'
                          : companyDetails.company.status === 'pending_review'
                          ? 'bg-amber-500'
                          : 'bg-coral'
                      }`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-charcoal-900 dark:text-ivory">
                          Platform Admin Review
                        </span>
                        {companyDetails.company.reviewed_at ? (
                          <div className="flex items-center gap-1.5 text-2xs font-mono text-muted">
                            <Clock className="w-3 h-3 text-muted" />
                            <span>{formatDateTime(companyDetails.company.reviewed_at).full}</span>
                          </div>
                        ) : (
                          <span className="text-2xs font-mono text-amber-500 font-semibold">
                            Pending Action
                          </span>
                        )}
                      </div>
                      {companyDetails.company.review_notes ? (
                        <p className="text-2xs text-teal mt-0.5 italic">
                          Notes: "{companyDetails.company.review_notes}"
                        </p>
                      ) : (
                        <p className="text-2xs text-muted mt-0.5">
                          Awaiting Super Admin approval review.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Status History Events (if recorded) */}
                  {companyDetails.enrollment_history?.map((h) => (
                    <div key={h.id} className="relative">
                      <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-indigo-500 border-2 border-white dark:border-charcoal-900" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-charcoal-900 dark:text-ivory">
                            Status Transition: {h.status.toUpperCase()}
                          </span>
                          <span className="text-2xs font-mono text-muted flex items-center gap-1">
                            <Clock className="w-3 h-3 text-muted" />
                            {formatDateTime(h.changed_at).full}
                          </span>
                        </div>
                        <p className="text-2xs text-muted mt-0.5">
                          Actor: {h.changed_by_name || 'System Admin'} • Notes: "{h.notes || 'No notes'}"
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Close Footer */}
              <div className="flex justify-end pt-3 border-t border-canvas-border dark:border-charcoal-700">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedCompanyId(null);
                    setCompanyDetails(null);
                  }}
                >
                  Close Timeline
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* ── APPROVE / REJECT / SUSPEND ACTION MODAL ─────────────── */}
      {actionCompany && actionType && (
        <Modal
          isOpen={true}
          onClose={() => {
            setActionCompany(null);
            setActionType(null);
          }}
          title={
            actionType === 'approve'
              ? `Approve Workspace: ${actionCompany.name}`
              : actionType === 'reject'
              ? `Reject Workspace: ${actionCompany.name}`
              : actionType === 'suspend'
              ? `Suspend Workspace: ${actionCompany.name}`
              : `Re-Activate Workspace: ${actionCompany.name}`
          }
        >
          <form onSubmit={handleConfirmAction} className="space-y-4 text-xs font-sans">
            <div
              className={`p-4 rounded-xl border ${
                actionType === 'suspend' || actionType === 'reject'
                  ? 'bg-coral/10 border-coral/30 text-coral'
                  : 'bg-teal/10 border-teal/30 text-teal'
              }`}
            >
              <p className="font-bold">
                {actionType === 'approve'
                  ? 'Confirm Workspace Authorization'
                  : actionType === 'reject'
                  ? 'Decline Workspace Application'
                  : actionType === 'suspend'
                  ? 'Revoke Workspace Access'
                  : 'Restore Workspace Access'}
              </p>
              <p className="text-2xs mt-1 leading-relaxed text-charcoal-800 dark:text-ivory-200">
                {actionType === 'approve'
                  ? `Approving '${actionCompany.name}' will grant workspace access to its designated administrators and allow full platform operations.`
                  : actionType === 'reject'
                  ? `Rejecting '${actionCompany.name}' will decline workspace onboarding and record the mandatory justification in the platform audit log.`
                  : actionType === 'suspend'
                  ? `Suspending '${actionCompany.name}' will immediately revoke login sessions for all personnel belonging to this company.`
                  : `Re-activating '${actionCompany.name}' will restore access for its administrators and staff.`}
              </p>
            </div>

            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5 font-bold">
                {actionType === 'reject' ? 'Mandatory Rejection Reason' : 'Administrative Review Notes'}
              </label>
              <textarea
                rows={3}
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                placeholder="Log reason for platform compliance records..."
                required={actionType === 'reject'}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setActionCompany(null);
                  setActionType(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={actionProcessing}
                className={
                  actionType === 'suspend' || actionType === 'reject'
                    ? 'bg-coral text-white font-bold'
                    : 'bg-teal text-white font-bold'
                }
              >
                {actionProcessing
                  ? 'Applying...'
                  : actionType === 'approve'
                  ? 'Confirm Approval'
                  : actionType === 'reject'
                  ? 'Confirm Rejection'
                  : actionType === 'suspend'
                  ? 'Confirm Suspension'
                  : 'Confirm Activation'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}