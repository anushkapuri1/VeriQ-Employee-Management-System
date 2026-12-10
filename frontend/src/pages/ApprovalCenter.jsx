import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  FileText,
  ArrowRight,
  User,
  Building2,
  DollarSign,
  Filter,
  RefreshCw,
  Sparkles,
  Sliders,
  ChevronDown,
  Check,
  X,
  Search,
  MessageSquare,
  HelpCircle,
  RotateCcw
} from 'lucide-react';
import { approvalsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import LoadingState from '../components/ui/LoadingState';
import { formatINR } from '../utils/currencyFormatters';

const CATEGORY_META = {
  NEW_EMPLOYEE: {
    label: 'New Employee Registration',
    icon: User,
    color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  PERSONAL_INFO: {
    label: 'Personal Information',
    icon: FileText,
    color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
  },
  COMPENSATION: {
    label: 'Salary & Compensation',
    icon: DollarSign,
    color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  DEPARTMENT_CHANGE: {
    label: 'Department & Designation',
    icon: Building2,
    color: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30',
  },
  EMPLOYMENT_STATUS: {
    label: 'Employment Status',
    icon: AlertCircle,
    color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30',
  },
};

const STATUS_META = {
  pending_approval: {
    label: 'Pending Approval',
    icon: Clock,
    badge: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  approved: {
    label: 'Approved',
    icon: CheckCircle2,
    badge: 'bg-teal/15 text-teal border-teal/30',
  },
  rejected: {
    label: 'Rejected',
    icon: XCircle,
    badge: 'bg-coral/15 text-coral border-coral/30',
  },
  changes_requested: {
    label: 'Changes Requested',
    icon: RotateCcw,
    badge: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  },
};

export default function ApprovalCenter() {
  const { user, isCompanyAdmin, isHRManager } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('pending'); // 'pending' | 'history' | 'policies'
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState(null);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Review Modal State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [modalAction, setModalAction] = useState(null); // 'approve' | 'reject' | 'request_changes' | 'view'
  const [reviewNotes, setReviewNotes] = useState('');

  // Policy Edit State
  const [editingPolicies, setEditingPolicies] = useState({});
  const [savingPolicies, setSavingPolicies] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const params = {};
      if (activeTab === 'pending') {
        params.status = 'pending_approval';
      } else if (activeTab === 'history') {
        params.status = 'all';
      }
      if (categoryFilter) params.category = categoryFilter;

      const [reqRes, statsRes] = await Promise.all([
        approvalsAPI.getAll(params),
        approvalsAPI.getStats().catch(() => ({ data: { stats: {} } })),
      ]);

      setRequests(reqRes.data?.requests || []);
      setStats(statsRes.data?.stats || null);

      if (isCompanyAdmin && activeTab === 'policies') {
        const polRes = await approvalsAPI.getPolicies();
        setPolicies(polRes.data?.policies || []);
        const policyMap = {};
        (polRes.data?.policies || []).forEach((p) => {
          policyMap[p.change_category] = p.requires_approval;
        });
        setEditingPolicies(policyMap);
      }
    } catch (err) {
      console.error('Failed to load approvals:', err);
      toast.error(err.formattedMessage || 'Failed to load approval center data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab, categoryFilter]);

  const handleOpenReview = (req, action) => {
    setSelectedRequest(req);
    setModalAction(action);
    setReviewNotes(action === 'approve' ? 'Approved based on organizational guidelines.' : '');
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!selectedRequest || !modalAction) return;

    if ((modalAction === 'reject' || modalAction === 'request_changes') && !reviewNotes.trim()) {
      toast.error('A note or reason is required for this action.');
      return;
    }

    try {
      setActionLoading(true);
      if (modalAction === 'approve') {
        await approvalsAPI.approve(selectedRequest.id, { review_notes: reviewNotes });
        toast.success(`Change request #${selectedRequest.id} approved and applied successfully!`);
      } else if (modalAction === 'reject') {
        await approvalsAPI.reject(selectedRequest.id, { review_notes: reviewNotes });
        toast.success(`Change request #${selectedRequest.id} has been rejected.`);
      } else if (modalAction === 'request_changes') {
        await approvalsAPI.requestChanges(selectedRequest.id, { review_notes: reviewNotes });
        toast.success(`Requested modifications for change request #${selectedRequest.id}.`);
      }

      setSelectedRequest(null);
      setModalAction(null);
      setReviewNotes('');
      await loadData();
    } catch (err) {
      console.error('Review action failed:', err);
      toast.error(err.formattedMessage || 'Failed to process request');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSavePolicies = async () => {
    try {
      setSavingPolicies(true);
      const payload = Object.entries(editingPolicies).map(([category, requires_approval]) => ({
        change_category: category,
        requires_approval,
      }));
      await approvalsAPI.updatePolicies({ policies: payload });
      toast.success('Approval policies updated successfully!');
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to save approval policies');
    } finally {
      setSavingPolicies(false);
    }
  };

  const filteredRequests = requests.filter((r) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const entityName = r.target_name?.toLowerCase() || '';
    const submitter = r.submitter_name?.toLowerCase() || '';
    const notes = r.submitter_notes?.toLowerCase() || '';
    const cat = r.change_category?.toLowerCase() || '';
    return entityName.includes(query) || submitter.includes(query) || notes.includes(query) || cat.includes(query);
  });

  const renderDiffViewer = (request) => {
    const isNew = request.change_category === 'NEW_EMPLOYEE';
    const proposed = request.proposed_values || {};
    const current = request.current_values || {};

    const allKeys = Array.from(new Set([...Object.keys(current), ...Object.keys(proposed)]));

    const formatValue = (key, val) => {
      if (val === null || val === undefined || val === '') return <span className="text-muted italic">Empty</span>;
      if (typeof val === 'boolean') return val ? 'Yes' : 'No';
      if (key.includes('salary') || key.includes('amount') || key.includes('ctc') || key.includes('pay')) {
        return typeof val === 'number' ? formatINR(val) : String(val);
      }
      return String(val);
    };

    const getFieldLabel = (key) => {
      return key
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    };

    if (isNew) {
      return (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-teal/10 border border-teal/30 text-teal text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              <strong>New Employee Onboarding:</strong> Review the applicant data before officially provisioning their employee record in the company directory.
            </span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-canvas-border dark:border-charcoal-700">
            <table className="w-full text-left text-xs font-sans">
              <thead className="bg-ivory-100 dark:bg-charcoal-800 text-muted uppercase text-2xs font-mono">
                <tr>
                  <th className="py-2.5 px-3">Field</th>
                  <th className="py-2.5 px-3">Proposed Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                {Object.entries(proposed).map(([key, value]) => (
                  <tr key={key} className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40">
                    <td className="py-2 px-3 font-semibold text-charcoal-900 dark:text-ivory">
                      {getFieldLabel(key)}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-teal">
                      {formatValue(key, value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-xl border border-canvas-border dark:border-charcoal-700">
          <table className="w-full text-left text-xs font-sans">
            <thead className="bg-ivory-100 dark:bg-charcoal-800 text-muted uppercase text-2xs font-mono">
              <tr>
                <th className="py-2.5 px-3">Field</th>
                <th className="py-2.5 px-3">Current Value</th>
                <th className="py-2.5 px-3 text-center w-8"></th>
                <th className="py-2.5 px-3">Proposed Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {allKeys.map((key) => {
                const curVal = current[key];
                const propVal = proposed[key];
                const isChanged = String(curVal) !== String(propVal);

                return (
                  <tr
                    key={key}
                    className={`transition-colors ${
                      isChanged
                        ? 'bg-amber-500/5 dark:bg-amber-500/10'
                        : 'hover:bg-ivory-50 dark:hover:bg-charcoal-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-3 font-semibold text-charcoal-900 dark:text-ivory">
                      {getFieldLabel(key)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-muted">
                      {formatValue(key, curVal)}
                    </td>
                    <td className="py-2.5 px-3 text-center text-muted">
                      {isChanged ? (
                        <ArrowRight className="w-3.5 h-3.5 mx-auto text-amber-500 stroke-[2.5]" />
                      ) : (
                        <span className="text-muted/40">—</span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-mono font-bold ${
                        isChanged ? 'text-teal' : 'text-charcoal-700 dark:text-ivory-200'
                      }`}
                    >
                      {formatValue(key, propVal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in text-charcoal-900 dark:text-ivory pb-12">
      {/* ── HEADER BANNER ────────────────────────────────────────── */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0F3D48] to-[#164E63] text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 border border-[#185867]">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#22D3EE]/20 border border-[#22D3EE]/40 text-[#22D3EE] font-mono text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isCompanyAdmin ? 'EXECUTIVE APPROVAL CENTER' : 'HR CHANGE CONTROL'}</span>
            </span>
            <span className="text-2xs font-mono text-[#8AC1CD]">
              Four-Eyes Governance Workflow
            </span>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl tracking-tight text-white">
            {isCompanyAdmin ? 'HR Change Request Approvals' : 'Submitted Change Requests'}
          </h1>
          <p className="text-xs text-[#B2D6DE] max-w-2xl mt-1 leading-relaxed">
            {isCompanyAdmin
              ? 'Review, verify, and approve critical modifications made by HR Managers before live database records are updated. Inspect side-by-side diffs to enforce data integrity.'
              : 'Track the real-time status of your employee additions, salary adjustments, and personal profile updates awaiting executive review.'}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          className="flex items-center gap-1.5 self-start md:self-center font-mono text-xs border-white/20 text-white hover:bg-white/10"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* ── KPI METRICS SUMMARY ─────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pending Card */}
        <Card className="p-5 flex items-center justify-between border-l-4 border-l-amber-500">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">
              Pending Review
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-3xl text-amber-500">
                {stats?.pending || 0}
              </span>
              <span className="text-xs font-mono text-muted">awaiting action</span>
            </div>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center font-bold">
            <Clock className="w-6 h-6" />
          </span>
        </Card>

        {/* Approved Card */}
        <Card className="p-5 flex items-center justify-between border-l-4 border-l-teal">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">
              Approved
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-3xl text-teal">
                {stats?.approved || 0}
              </span>
              <span className="text-xs font-mono text-muted">applied to database</span>
            </div>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-teal/10 text-teal flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </span>
        </Card>

        {/* Rejected Card */}
        <Card className="p-5 flex items-center justify-between border-l-4 border-l-coral">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">
              Rejected
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-3xl text-coral">
                {stats?.rejected || 0}
              </span>
              <span className="text-xs font-mono text-muted">declined</span>
            </div>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-coral/10 text-coral flex items-center justify-center font-bold">
            <XCircle className="w-6 h-6" />
          </span>
        </Card>

        {/* Total Handled */}
        <Card className="p-5 flex items-center justify-between border-l-4 border-l-indigo-500">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">
              Total Workflow Actions
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-3xl text-charcoal-900 dark:text-ivory">
                {stats?.total || 0}
              </span>
              <span className="text-xs font-mono text-muted">audit logged</span>
            </div>
          </div>
          <span className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center font-bold">
            <ShieldCheck className="w-6 h-6" />
          </span>
        </Card>
      </div>

      {/* ── TABS & FILTER BAR ────────────────────────────────────── */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-canvas-border dark:border-charcoal-700 pb-4">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 text-xs font-mono">
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'pending'
                  ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Review ({stats?.pending || 0})</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Workflow History</span>
            </button>

            {isCompanyAdmin && (
              <button
                onClick={() => setActiveTab('policies')}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                  activeTab === 'policies'
                    ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                    : 'text-muted hover:text-charcoal dark:hover:text-ivory'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Approval Policies</span>
              </button>
            )}
          </div>

          {/* Search & Category Filter (Tabs 1 & 2) */}
          {activeTab !== 'policies' && (
            <div className="flex flex-wrap items-center gap-2">
              {/* Category Filter */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-sans text-charcoal dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime"
              >
                <option value="">All Categories</option>
                <option value="NEW_EMPLOYEE">New Employee</option>
                <option value="PERSONAL_INFO">Personal Information</option>
                <option value="COMPENSATION">Compensation</option>
                <option value="DEPARTMENT_CHANGE">Department Change</option>
                <option value="EMPLOYMENT_STATUS">Employment Status</option>
              </select>

              {/* Search Bar */}
              <div className="relative min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search target, notes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-sans text-charcoal dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 top-2 text-muted hover:text-charcoal dark:hover:text-ivory"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ── CONTENT: REQUESTS LIST (Tabs 1 & 2) ────────────────── */}
        {activeTab !== 'policies' && (
          <>
            {loading ? (
              <LoadingState message="Loading approval requests..." />
            ) : filteredRequests.length === 0 ? (
              <div className="py-12 text-center text-muted">
                <CheckCircle2 className="w-12 h-12 mx-auto text-teal/60 mb-3" />
                <p className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory">
                  {activeTab === 'pending'
                    ? 'All Caught Up!'
                    : 'No requests found matching your filters.'}
                </p>
                <p className="text-xs text-muted max-w-md mx-auto mt-1">
                  {activeTab === 'pending'
                    ? 'There are currently no change requests waiting for approval.'
                    : 'Change requests submitted by HR will appear here.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredRequests.map((req) => {
                  const cat = CATEGORY_META[req.change_category] || {
                    label: req.change_category,
                    icon: FileText,
                    color: 'bg-muted/10 text-muted border-muted/30',
                  };
                  const CatIcon = cat.icon;
                  const stat = STATUS_META[req.status] || {
                    label: req.status,
                    icon: AlertCircle,
                    badge: 'bg-muted/10 text-muted border-muted/30',
                  };
                  const StatIcon = stat.icon;

                  return (
                    <div
                      key={req.id}
                      className="p-5 rounded-2xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800/60 shadow-xs hover:border-lime/40 transition-all flex flex-col md:flex-row md:items-start justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1">
                        {/* Header Line */}
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-mono font-bold border ${cat.color}`}
                          >
                            <CatIcon className="w-3 h-3" />
                            <span>{cat.label}</span>
                          </span>

                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-2xs font-mono font-bold border ${stat.badge}`}
                          >
                            <StatIcon className="w-3 h-3" />
                            <span>{stat.label}</span>
                          </span>

                          <span className="text-2xs font-mono text-muted">
                            Req #{req.id} · {new Date(req.created_at).toLocaleString()}
                          </span>
                        </div>

                        {/* Target Entity Title */}
                        <div>
                          <h3 className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory">
                            {req.target_name || `Employee #${req.target_id || 'New'}`}
                          </h3>
                          {req.submitter_notes && (
                            <p className="text-xs text-muted mt-1 italic flex items-center gap-1.5">
                              <MessageSquare className="w-3.5 h-3.5 text-muted shrink-0" />
                              <span>HR Justification: "{req.submitter_notes}"</span>
                            </p>
                          )}
                        </div>

                        {/* Submitter & Reviewer Meta */}
                        <div className="flex flex-wrap items-center gap-4 text-2xs font-mono text-muted pt-1">
                          <span>
                            Submitted by:{' '}
                            <strong className="text-charcoal-800 dark:text-ivory-200">
                              {req.submitter_name || req.submitter_email || 'HR Manager'}
                            </strong>
                          </span>
                          {req.reviewer_name && (
                            <span>
                              Reviewed by:{' '}
                              <strong className="text-charcoal-800 dark:text-ivory-200">
                                {req.reviewer_name}
                              </strong>{' '}
                              ({req.review_notes || 'No review notes'})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 self-start md:self-center shrink-0">
                        {/* View Diff */}
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => handleOpenReview(req, 'view')}
                          className="font-mono text-xs flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Inspect Diff</span>
                        </Button>

                        {/* Admin Action Buttons (Only for Pending and Company Admin) */}
                        {isCompanyAdmin && req.status === 'pending_approval' && (
                          <>
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => handleOpenReview(req, 'reject')}
                              className="font-mono text-xs text-coral border-coral/30 hover:bg-coral/10 flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </Button>

                            <Button
                              variant="primary"
                              size="xs"
                              onClick={() => handleOpenReview(req, 'approve')}
                              className="font-mono text-xs bg-teal text-white flex items-center gap-1 shadow-xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Approve</span>
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── CONTENT: POLICIES TAB (Tab 3 - Company Admin Only) ──── */}
        {activeTab === 'policies' && isCompanyAdmin && (
          <div className="space-y-6">
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 text-xs text-muted flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 text-teal shrink-0" />
              <div>
                <p className="font-bold text-charcoal-900 dark:text-ivory">
                  Configurable Governance Guardrails
                </p>
                <p className="mt-0.5">
                  When enabled, any action initiated by an HR Manager under that category is held in 'Pending Approval' status until approved by a Company Admin. Disabling an item allows HR Managers to apply changes directly.
                </p>
              </div>
            </div>

            <div className="divide-y divide-canvas-border dark:divide-charcoal-700">
              {Object.entries(CATEGORY_META).map(([key, meta]) => {
                const Icon = meta.icon;
                const isEnabled = editingPolicies[key] !== false;

                return (
                  <div
                    key={key}
                    className="py-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-ivory-200 dark:bg-charcoal-700 flex items-center justify-center text-teal">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-heading font-bold text-sm text-charcoal-900 dark:text-ivory">
                          {meta.label}
                        </h4>
                        <p className="text-2xs font-mono text-muted">
                          Category identifier: <code className="text-teal font-bold">{key}</code>
                        </p>
                      </div>
                    </div>

                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={(e) =>
                          setEditingPolicies({
                            ...editingPolicies,
                            [key]: e.target.checked,
                          })
                        }
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-ivory-300 dark:bg-charcoal-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal"></div>
                      <span className="ml-3 text-xs font-mono font-bold text-charcoal-700 dark:text-ivory-200">
                        {isEnabled ? 'Requires Approval' : 'Direct Apply'}
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end pt-4 border-t border-canvas-border dark:border-charcoal-700">
              <Button
                variant="primary"
                onClick={handleSavePolicies}
                disabled={savingPolicies}
                className="bg-teal text-white font-mono text-xs font-bold"
              >
                {savingPolicies ? 'Saving Policies...' : 'Save Approval Policies'}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* ── INSPECT DIFF & REVIEW MODAL ─────────────────────────── */}
      {selectedRequest && modalAction && (
        <Modal
          isOpen={true}
          onClose={() => {
            setSelectedRequest(null);
            setModalAction(null);
          }}
          title={
            modalAction === 'view'
              ? `Inspect Change Request #${selectedRequest.id}`
              : modalAction === 'approve'
              ? `Confirm Approval: Request #${selectedRequest.id}`
              : modalAction === 'reject'
              ? `Reject Change Request #${selectedRequest.id}`
              : `Request Modifications: Request #${selectedRequest.id}`
          }
        >
          <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
            {/* Meta Pill summary */}
            <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="text-muted block text-2xs font-mono">Target Subject</span>
                <span className="font-bold text-charcoal-900 dark:text-ivory">
                  {selectedRequest.target_name || `Employee #${selectedRequest.target_id || 'New'}`}
                </span>
              </div>
              <div>
                <span className="text-muted block text-2xs font-mono">Submitted By</span>
                <span className="font-medium text-charcoal-900 dark:text-ivory">
                  {selectedRequest.submitter_name || selectedRequest.submitter_email}
                </span>
              </div>
              <div>
                <span className="text-muted block text-2xs font-mono">Category</span>
                <span className="font-bold text-teal">
                  {CATEGORY_META[selectedRequest.change_category]?.label || selectedRequest.change_category}
                </span>
              </div>
            </div>

            {/* Submitter Notes */}
            {selectedRequest.submitter_notes && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                <span className="font-bold text-amber-600 dark:text-amber-400 block mb-0.5">
                  HR Submitter Notes:
                </span>
                <p className="text-charcoal-800 dark:text-ivory-200">
                  {selectedRequest.submitter_notes}
                </p>
              </div>
            )}

            {/* Side-by-side Diff Viewer */}
            <div>
              <h4 className="text-2xs font-mono uppercase tracking-wider text-muted mb-2 font-bold">
                Attribute Comparison Snapshot
              </h4>
              {renderDiffViewer(selectedRequest)}
            </div>

            {/* Review Decision Form (If Action Required) */}
            {modalAction !== 'view' && (
              <form onSubmit={handleSubmitReview} className="space-y-3 pt-3 border-t border-canvas-border dark:border-charcoal-700">
                <label className="block text-2xs font-mono uppercase tracking-wider text-muted font-bold">
                  {modalAction === 'approve'
                    ? 'Reviewer Notes (Optional)'
                    : modalAction === 'reject'
                    ? 'Mandatory Rejection Justification'
                    : 'Modification Guidance for HR Submitter'}
                </label>
                <textarea
                  rows={3}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  required={modalAction !== 'approve'}
                  placeholder={
                    modalAction === 'approve'
                      ? 'e.g. Verified with Offer Letter signed 04-Nov'
                      : 'Provide explicit reasons why this change request cannot be approved...'
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime resize-none"
                />

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedRequest(null);
                      setModalAction(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={actionLoading}
                    className={
                      modalAction === 'approve'
                        ? 'bg-teal text-white font-mono font-bold'
                        : 'bg-coral text-white font-mono font-bold'
                    }
                  >
                    {actionLoading
                      ? 'Processing...'
                      : modalAction === 'approve'
                      ? 'Confirm & Apply Change'
                      : modalAction === 'reject'
                      ? 'Confirm Rejection'
                      : 'Submit Request'}
                  </Button>
                </div>
              </form>
            )}

            {modalAction === 'view' && (
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-canvas-border dark:border-charcoal-700">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedRequest(null);
                    setModalAction(null);
                  }}
                >
                  Close
                </Button>
                {isCompanyAdmin && selectedRequest.status === 'pending_approval' && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setModalAction('reject')}
                      className="text-coral border-coral/30 hover:bg-coral/10 font-mono"
                    >
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setModalAction('approve')}
                      className="bg-teal text-white font-mono font-bold"
                    >
                      Approve &amp; Apply
                    </Button>
                  </>
                )}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}