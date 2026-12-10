import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Filter,
  Eye,
  Calendar,
  User,
  ShieldCheck,
  FileText,
  Activity,
  AlertTriangle,
  HardDrive,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  Clock,
  RotateCcw,
  RefreshCw,
  Layers,
  Check,
  Copy,
  AlertCircle
} from 'lucide-react';
import { auditAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [healthData, setHealthData] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [failureStageFilter, setFailureStageFilter] = useState('');
  const [actorRoleFilter, setActorRoleFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [correlationFilter, setCorrelationFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Selected Log for inspection modal
  const [selectedLog, setSelectedLog] = useState(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const toast = useToast();

  const fetchHealth = async () => {
    try {
      const res = await auditAPI.getHealth();
      setHealthData(res.data);
    } catch {
      // Non-blocking telemetry
    }
  };

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await auditAPI.getLogs({
        page,
        per_page: perPage,
        search: search || undefined,
        action: actionFilter || undefined,
        result: resultFilter || undefined,
        failure_stage: failureStageFilter || undefined,
        actor_role: actorRoleFilter || undefined,
        entity_id: entityFilter || undefined,
        correlation_id: correlationFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.pages || 1);
    } catch {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [
    page,
    search,
    actionFilter,
    resultFilter,
    failureStageFilter,
    actorRoleFilter,
    entityFilter,
    correlationFilter,
    dateFrom,
    dateTo,
  ]);

  const handleResetFilters = () => {
    setSearch('');
    setActionFilter('');
    setResultFilter('');
    setFailureStageFilter('');
    setActorRoleFilter('');
    setEntityFilter('');
    setCorrelationFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search ||
      actionFilter ||
      resultFilter ||
      failureStageFilter ||
      actorRoleFilter ||
      entityFilter ||
      correlationFilter ||
      dateFrom ||
      dateTo
  );

  const copyToClipboard = (text, id) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getResultBadge = (result) => {
    const r = (result || 'SUCCESS').toUpperCase();
    if (r === 'SUCCESS') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3 stroke-[2.5]" />
          SUCCESS
        </span>
      );
    }
    if (r === 'FAILURE') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/30">
          <XCircle className="w-3 h-3 stroke-[2.5]" />
          FAILURE
        </span>
      );
    }
    if (r === 'REJECTED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30">
          <AlertTriangle className="w-3 h-3 stroke-[2.5]" />
          REJECTED
        </span>
      );
    }
    if (r === 'DENIED') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/30">
          <ShieldAlert className="w-3 h-3 stroke-[2.5]" />
          DENIED
        </span>
      );
    }
    if (r === 'PENDING') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/30">
          <Clock className="w-3 h-3 stroke-[2.5]" />
          PENDING
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/30">
        {r}
      </span>
    );
  };

  const getStageBadge = (stage) => {
    if (!stage) return <span className="text-muted">—</span>;
    const s = stage.toLowerCase();
    const stageColors = {
      validation: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30',
      database: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 font-bold',
      api: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/30',
      authorization: 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30',
      external_service: 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border-orange-500/30',
      frontend: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
      authentication: 'bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30',
    };
    return (
      <span
        className={`inline-block px-2 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider border ${
          stageColors[s] || 'bg-charcoal/10 text-charcoal border-canvas-border'
        }`}
      >
        {stage}
      </span>
    );
  };

  const getActionBadgeVariant = (action) => {
    const act = (action || '').toUpperCase();
    if (act.includes('CREATE') || act.includes('REGISTER') || act.includes('ACCEPT')) return 'teal';
    if (act.includes('DELETE') || act.includes('REVOKE')) return 'coral';
    if (act.includes('UPDATE') || act.includes('RESET')) return 'lavender';
    if (act.includes('IMPORT') || act.includes('EXPORT')) return 'lime';
    if (act.includes('BLOCKED') || act.includes('ERROR') || act.includes('DENIED')) return 'coral';
    return 'neutral';
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-[30px] text-charcoal-900 dark:text-ivory tracking-tight leading-tight">
            Immutable Audit Trail & Integrity Log
          </h2>
          <p className="text-[13.5px] text-muted dark:text-muted-light mt-1 leading-relaxed">
            Forensic event log tracking every successful action, rejected submission, validation failure, email delivery, and transaction rollback
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              fetchHealth();
              fetchLogs();
            }}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>

          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal font-mono text-[12px] font-bold">
            <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
            <span>Integrity Guard: Active</span>
          </div>
        </div>
      </div>

      {/* ── Audit Telemetry & Health Banner ──────────────────── */}
      {healthData && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* System Status */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Audit Engine Status</span>
                <div className="text-[15px] font-bold text-charcoal-900 dark:text-ivory flex items-center gap-2 mt-0.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      healthData.status === 'Healthy'
                        ? 'bg-emerald-500 animate-pulse'
                        : healthData.status === 'Degraded'
                        ? 'bg-amber-500 animate-pulse'
                        : 'bg-rose-500 animate-pulse'
                    }`}
                  />
                  {healthData.status}
                </div>
              </div>
              <Activity className="w-5 h-5 text-teal" />
            </div>

            {/* Total Events */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Total Recorded Events</span>
                <div className="text-[17px] font-mono font-bold text-charcoal-900 dark:text-ivory mt-0.5">
                  {healthData.total_events || total}
                </div>
                <div className="text-[11px] text-muted mt-0.5 flex items-center gap-2">
                  <span className="text-emerald-600 font-semibold">{healthData.success_count || 0} ok</span>
                  <span>·</span>
                  <span className="text-amber-600 font-semibold">{healthData.rejected_count || 0} rejected</span>
                </div>
              </div>
              <FileText className="w-5 h-5 text-lime" />
            </div>

            {/* Error / Denial Rate */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Non-Success Rate</span>
                <div className="text-[17px] font-mono font-bold text-charcoal-900 dark:text-ivory mt-0.5">
                  {healthData.error_rate_pct !== undefined ? `${healthData.error_rate_pct}%` : '0.0%'}
                </div>
                <div className="text-[11px] text-muted mt-0.5 flex items-center gap-2">
                  <span className="text-rose-600 font-semibold">{healthData.failure_count || 0} failures</span>
                  <span>·</span>
                  <span className="text-purple-600 font-semibold">{healthData.denied_count || 0} denied</span>
                </div>
              </div>
              <AlertTriangle
                className={`w-5 h-5 ${
                  healthData.failure_count > 0 || healthData.denied_count > 0 ? 'text-rose-500' : 'text-muted'
                }`}
              />
            </div>

            {/* Durable Disk Fallback Log */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Durable Disk Fallback</span>
                <div className="text-[14px] font-mono font-bold text-charcoal-900 dark:text-ivory mt-0.5">
                  {healthData.fallback_log_count || 0} disk entries
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  {healthData.fallback_log_count > 0 ? (
                    <span className="text-amber-600 font-bold">Fallback active</span>
                  ) : (
                    <span>Storage synchronized</span>
                  )}
                </div>
              </div>
              <HardDrive
                className={`w-5 h-5 ${healthData.fallback_log_count > 0 ? 'text-amber-500' : 'text-muted'}`}
              />
            </div>
          </div>

          {/* Interactive Failure Stage Distribution Bar */}
          {healthData.stage_breakdown && (
            <div className="p-3 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex flex-wrap items-center gap-2 text-[12px]">
              <span className="font-bold text-charcoal-800 dark:text-ivory flex items-center gap-1.5 mr-2">
                <Layers className="w-3.5 h-3.5 text-teal" />
                Failure Stages:
              </span>
              {Object.entries(healthData.stage_breakdown).map(([stage, count]) => (
                <button
                  key={stage}
                  onClick={() => {
                    setFailureStageFilter(failureStageFilter === stage ? '' : stage);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[11.5px] transition-all flex items-center gap-1.5 border ${
                    failureStageFilter === stage
                      ? 'bg-plum-900 text-ivory border-plum-900 shadow-sm font-bold'
                      : count > 0
                      ? 'bg-ivory-100 dark:bg-charcoal-700 border-canvas-border dark:border-charcoal-600 hover:border-teal'
                      : 'bg-transparent text-muted border-transparent hover:border-canvas-border'
                  }`}
                >
                  <span className="uppercase">{stage}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10.5px] font-bold ${
                      count > 0 ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400' : 'bg-muted/20 text-muted'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Filters Toolbar ──────────────────────────────────── */}
      <Card className="bg-white dark:bg-charcoal-800 p-4 shadow-card space-y-3">
        <div className="flex items-center justify-between pb-1 border-b border-canvas-border dark:border-charcoal-700">
          <div className="flex items-center gap-2 font-bold text-[13.5px] text-charcoal-800 dark:text-ivory">
            <Filter className="w-4 h-4 text-teal" />
            <span>Audit Log Filters & Forensic Search</span>
          </div>
          {hasActiveFilters && (
            <button
              onClick={handleResetFilters}
              className="text-[12px] font-semibold text-rose-500 hover:text-rose-600 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset All Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {/* Free Text Search */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Text / Reason Search</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reason, actor, details..."
                className="form-input pl-8 text-[13px] h-9"
              />
            </div>
          </div>

          {/* Outcome / Result */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Outcome</label>
            <select
              value={resultFilter}
              onChange={(e) => {
                setResultFilter(e.target.value);
                setPage(1);
              }}
              className="form-input text-[13px] h-9"
            >
              <option value="">All Outcomes</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILURE">FAILURE</option>
              <option value="REJECTED">REJECTED</option>
              <option value="DENIED">DENIED</option>
              <option value="PENDING">PENDING</option>
              <option value="TIMED_OUT">TIMED_OUT</option>
            </select>
          </div>

          {/* Failure Stage */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Failure Stage</label>
            <select
              value={failureStageFilter}
              onChange={(e) => {
                setFailureStageFilter(e.target.value);
                setPage(1);
              }}
              className="form-input text-[13px] h-9"
            >
              <option value="">All Stages</option>
              <option value="validation">Validation</option>
              <option value="database">Database</option>
              <option value="api">API</option>
              <option value="external_service">External Service</option>
              <option value="authorization">Authorization</option>
              <option value="frontend">Frontend</option>
              <option value="authentication">Authentication</option>
            </select>
          </div>

          {/* Action Filter */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Action Type</label>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="form-input text-[13px] h-9"
            >
              <option value="">All Actions</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
              <option value="IMPORT">IMPORT</option>
              <option value="EXPORT">EXPORT</option>
              <option value="LOGIN">LOGIN</option>
              <option value="LOGOUT">LOGOUT</option>
              <option value="REGISTER">REGISTER</option>
              <option value="INVITE_EMPLOYEE">INVITE_EMPLOYEE</option>
              <option value="ACCEPT_INVITATION">ACCEPT_INVITATION</option>
              <option value="RESEND_INVITATION">RESEND_INVITATION</option>
              <option value="REVOKE_INVITATION">REVOKE_INVITATION</option>
              <option value="FORGOT_PASSWORD">FORGOT_PASSWORD</option>
              <option value="RESET_PASSWORD">RESET_PASSWORD</option>
              <option value="PAYROLL_CREATE_PERIOD">PAYROLL_CREATE_PERIOD</option>
              <option value="PAYROLL_CALCULATE">PAYROLL_CALCULATE</option>
              <option value="EMPLOYEE_UPDATE_BLOCKED">EMPLOYEE_UPDATE_BLOCKED</option>
              <option value="EMPLOYEE_CREATE_BLOCKED">EMPLOYEE_CREATE_BLOCKED</option>
            </select>
          </div>

          {/* Actor Role */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Actor Role</label>
            <select
              value={actorRoleFilter}
              onChange={(e) => {
                setActorRoleFilter(e.target.value);
                setPage(1);
              }}
              className="form-input text-[13px] h-9"
            >
              <option value="">All Roles</option>
              <option value="admin">Company Admin</option>
              <option value="hr_manager">HR Manager</option>
              <option value="quality_manager">Quality Manager</option>
              <option value="employee">Employee</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>

          {/* Record / Employee ID */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Record / Employee ID</label>
            <input
              type="text"
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. VRQ-00001..."
              className="form-input text-[13px] h-9"
            />
          </div>

          {/* Correlation ID */}
          <div>
            <label className="text-[11px] font-bold uppercase text-muted block mb-1">Correlation ID</label>
            <input
              type="text"
              value={correlationFilter}
              onChange={(e) => {
                setCorrelationFilter(e.target.value);
                setPage(1);
              }}
              placeholder="e.g. req-..."
              className="form-input text-[13px] h-9"
            />
          </div>

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold uppercase text-muted block mb-1">From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPage(1);
                }}
                className="form-input text-[12px] h-9 px-2"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-muted block mb-1">To</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPage(1);
                }}
                className="form-input text-[12px] h-9 px-2"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* ── Audit Logs Table ─────────────────────────────────── */}
      <Card noPadding className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card">
        {loading ? (
          <div className="p-6 space-y-3">
            <Skeleton variant="row" count={7} />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10">
            <EmptyState
              icon={History}
              title="No audit events found"
              description="No audit records match your selected criteria. Try adjusting the search or filters."
              action={
                hasActiveFilters && (
                  <Button variant="outline" size="sm" onClick={handleResetFilters}>
                    Clear Filter Criteria
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12px] font-bold uppercase tracking-wider text-muted dark:text-muted-light select-none">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-3">Action</th>
                  <th className="py-3 px-3">Outcome</th>
                  <th className="py-3 px-3">Failure Stage</th>
                  <th className="py-3 px-3">Rollback</th>
                  <th className="py-3 px-4">Entity & Target</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Description / Reason</th>
                  <th className="py-3 px-3 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                  >
                    {/* Timestamp */}
                    <td className="py-3 px-4 font-mono text-[12px] text-muted whitespace-nowrap">
                      <div>
                        {log.timestamp ? new Date(log.timestamp).toLocaleDateString() : 'N/A'}
                      </div>
                      <div className="text-[11px] text-muted/70">
                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : ''}
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Badge variant={getActionBadgeVariant(log.action)}>
                        {log.action}
                      </Badge>
                    </td>

                    {/* Outcome */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getResultBadge(log.result)}
                    </td>

                    {/* Failure Stage */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {getStageBadge(log.failure_stage)}
                    </td>

                    {/* Transaction Rollback */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {log.is_transaction_rolled_back ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10.5px] font-mono font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/40">
                          ROLLED BACK
                        </span>
                      ) : (
                        <span className="text-muted/60 text-[11px]">—</span>
                      )}
                    </td>

                    {/* Entity & Target */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-semibold text-[13px] text-charcoal-800 dark:text-ivory-100">
                        {log.entity_type}
                      </div>
                      <div className="font-mono text-[11.5px] text-plum-900 dark:text-lime">
                        {log.entity_id || 'System'}
                      </div>
                    </td>

                    {/* Actor */}
                    <td className="py-3 px-4 max-w-[180px]">
                      <div className="font-mono text-[12px] text-charcoal-800 dark:text-ivory truncate" title={log.user_email}>
                        {log.user_email}
                      </div>
                      <div className="text-[11px] text-muted capitalize">
                        {log.actor_role || 'user'}
                      </div>
                    </td>

                    {/* Description / Failure Reason */}
                    <td className="py-3 px-4 max-w-sm">
                      <div className="text-[12.5px] text-charcoal-800 dark:text-ivory-200 line-clamp-2 leading-snug">
                        {log.description}
                      </div>
                      {log.failure_reason && (
                        <div className="mt-1 text-[11.5px] text-rose-600 dark:text-rose-400 font-mono bg-rose-500/10 p-1 rounded border border-rose-500/20 line-clamp-1">
                          Reason: {log.failure_reason}
                        </div>
                      )}
                    </td>

                    {/* Inspect Button */}
                    <td className="py-3 px-3 text-center whitespace-nowrap">
                      <button
                        onClick={() => setSelectedLog(log)}
                        className="p-1.5 rounded-lg text-muted hover:text-plum-900 dark:hover:text-lime hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                        title="Inspect forensic details and payload diff"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-canvas-border dark:border-charcoal-700 px-4 py-2">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={perPage}
            onPageChange={(newPage) => setPage(newPage)}
          />
        </div>
      </Card>

      {/* ── Log Detail / Forensic Modal ──────────────────────── */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => {
          setSelectedLog(null);
          setShowRawJson(false);
        }}
        title={`Audit Event #${selectedLog?.id}: ${selectedLog?.action} on ${selectedLog?.entity_type}`}
        subtitle={`Recorded at ${selectedLog?.timestamp ? new Date(selectedLog.timestamp).toISOString() : ''}`}
        maxWidth="max-w-3xl"
      >
        {selectedLog && (
          <div className="space-y-4 text-[13px]">
            {/* Outcome & Stage Banner */}
            <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {getResultBadge(selectedLog.result)}
                  {getStageBadge(selectedLog.failure_stage)}
                  {selectedLog.is_transaction_rolled_back && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-rose-500/20 text-rose-600 border border-rose-500/40">
                      TRANSACTION ROLLED BACK
                    </span>
                  )}
                  {selectedLog.status_code && (
                    <span className="font-mono text-[11.5px] px-2 py-0.5 rounded bg-charcoal/10 text-charcoal-800 dark:text-ivory border border-canvas-border">
                      HTTP {selectedLog.status_code}
                    </span>
                  )}
                </div>

                {selectedLog.correlation_id && (
                  <div className="flex items-center gap-1.5 font-mono text-[11.5px] text-muted">
                    <span>Req ID:</span>
                    <span className="text-charcoal-800 dark:text-ivory font-bold">{selectedLog.correlation_id}</span>
                    <button
                      onClick={() => copyToClipboard(selectedLog.correlation_id, 'correlation')}
                      className="p-1 rounded hover:bg-ivory-200 dark:hover:bg-charcoal-600"
                      title="Copy Request ID"
                    >
                      {copiedId === 'correlation' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="font-sans text-[13.5px] text-charcoal-900 dark:text-ivory font-medium pt-1">
                {selectedLog.description}
              </div>

              {selectedLog.failure_reason && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-mono text-[12px] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="font-bold">Failure Reason: </span>
                    {selectedLog.failure_reason}
                  </div>
                </div>
              )}
            </div>

            {/* Event Metadata Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 text-[12px]">
              <div>
                <span className="text-[10.5px] font-bold uppercase text-muted block">Actor</span>
                <span className="font-mono font-medium text-charcoal-900 dark:text-ivory truncate block" title={selectedLog.user_email}>
                  {selectedLog.user_email}
                </span>
              </div>
              <div>
                <span className="text-[10.5px] font-bold uppercase text-muted block">Role</span>
                <span className="capitalize font-semibold text-charcoal-900 dark:text-ivory">
                  {selectedLog.actor_role || 'Unknown'}
                </span>
              </div>
              <div>
                <span className="text-[10.5px] font-bold uppercase text-muted block">Entity Target</span>
                <span className="font-mono font-bold text-plum-900 dark:text-lime">
                  {selectedLog.entity_id || 'System'}
                </span>
              </div>
              <div>
                <span className="text-[10.5px] font-bold uppercase text-muted block">Error Category</span>
                <span className="font-semibold text-charcoal-900 dark:text-ivory">
                  {selectedLog.error_category || 'N/A'}
                </span>
              </div>
            </div>

            {/* Payload State Diff */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
              {/* Previous State */}
              <div>
                <span className="text-[11.5px] font-bold text-coral uppercase block mb-1 tracking-wider">
                  State Before Mutation
                </span>
                <pre className="p-3 rounded-xl bg-plum-950 text-ivory text-[11.5px] overflow-x-auto max-h-56 border border-plum-800 leading-relaxed">
                  {selectedLog.previous_values
                    ? JSON.stringify(selectedLog.previous_values, null, 2)
                    : '// No prior state (Entity created or rejected)'}
                </pre>
              </div>

              {/* New State / Submission */}
              <div>
                <span className="text-[11.5px] font-bold text-teal uppercase block mb-1 tracking-wider">
                  State After Mutation / Submitted Payload
                </span>
                <pre className="p-3 rounded-xl bg-plum-950 text-ivory text-[11.5px] overflow-x-auto max-h-56 border border-plum-800 leading-relaxed">
                  {selectedLog.new_values
                    ? JSON.stringify(selectedLog.new_values, null, 2)
                    : '// Entity deleted or payload empty'}
                </pre>
              </div>
            </div>

            {/* Toggle Full Raw JSON */}
            <div>
              <button
                onClick={() => setShowRawJson(!showRawJson)}
                className="text-[12px] font-semibold text-plum-800 dark:text-lime hover:underline"
              >
                {showRawJson ? '▲ Hide Raw Event JSON' : '▼ View Full Raw Event JSON'}
              </button>
              {showRawJson && (
                <pre className="mt-2 p-3 rounded-xl bg-charcoal-900 text-ivory text-[11px] overflow-x-auto max-h-48 border border-charcoal-700 font-mono">
                  {JSON.stringify(selectedLog, null, 2)}
                </pre>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedLog(null);
                  setShowRawJson(false);
                }}
              >
                Close Audit Inspection
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
