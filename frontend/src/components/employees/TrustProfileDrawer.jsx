import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  Mail,
  Phone,
  Building2,
  Calendar,
  DollarSign,
  Briefcase,
  History,
  FileText,
  ExternalLink,
  Edit3,
  Check,
  X,
  RefreshCw,
  Sparkles,
  Info,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { employeesAPI, qualityAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import Modal from '../ui/Modal';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';

export default function TrustProfileDrawer({
  isOpen,
  onClose,
  employeeId,
  isSelfService = false,
  onEditRecord,
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('fields'); // 'fields', 'defects', 'timeline'
  const [resolvingId, setResolvingId] = useState(null);
  const toast = useToast();
  const { isEmployee } = useAuth();

  const fetchProfile = async () => {
    if (!employeeId && !isSelfService) return;
    try {
      setLoading(true);
      const res = isSelfService
        ? await employeesAPI.getMyTrustProfile()
        : await employeesAPI.getTrustProfile(employeeId);
      setProfile(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to retrieve employee data trust profile');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && (employeeId || isSelfService)) {
      fetchProfile();
      setActiveTab('fields');
    }
  }, [isOpen, employeeId, isSelfService]);

  const handleVerifyAndResolve = async (defectId) => {
    try {
      setResolvingId(defectId);
      const res = await qualityAPI.resolveIssue(defectId, { status: 'Resolved' });
      toast.success(res.data.message || 'Defect verified and marked as Resolved');
      await fetchProfile();
    } catch (err) {
      const errorMsg =
        err?.response?.data?.error ||
        err?.response?.data?.suggested_action ||
        'Cannot resolve defect: underlying employee record has not yet been corrected.';
      toast.error(errorMsg);
    } finally {
      setResolvingId(null);
    }
  };

  if (!isOpen) return null;

  const emp = profile?.employee;
  const trustScore = profile?.trust_score ?? 0;
  const metrics = profile?.metrics || {};
  const fields = profile?.fields || [];
  const defects = profile?.active_defects || [];
  const timeline = profile?.change_timeline || [];

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Validated':
        return <Badge variant="success" size="sm">Validated</Badge>;
      case 'Invalid':
        return <Badge variant="danger" size="sm">Invalid</Badge>;
      case 'Missing':
        return <Badge variant="warning" size="sm">Missing</Badge>;
      case 'Duplicate':
        return <Badge variant="danger" size="sm">Duplicate</Badge>;
      case 'Pending Verification':
        return <Badge variant="info" size="sm">Pending HR Review</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  const getSeverityBadge = (severity) => {
    switch ((severity || '').toLowerCase()) {
      case 'critical':
        return <Badge variant="danger" size="sm">Critical</Badge>;
      case 'high':
        return <Badge variant="warning" size="sm">High</Badge>;
      case 'medium':
        return <Badge variant="neutral" size="sm">Medium</Badge>;
      case 'low':
        return <Badge variant="info" size="sm">Low</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{severity}</Badge>;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-4xl"
      title={
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-plum-900 text-lime font-display font-black text-lg flex items-center justify-center border border-lime/30 shadow-sm">
            {emp?.full_name?.charAt(0) || 'E'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-extrabold text-lg text-charcoal-900 dark:text-ivory">
                {emp?.full_name || 'Employee Data Trust Profile'}
              </span>
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-ivory-200 dark:bg-charcoal-700 text-muted">
                {emp?.employee_id}
              </span>
            </div>
            <p className="text-2xs font-mono text-muted mt-0.5">
              {emp?.designation} • {emp?.department_name} • {emp?.country || 'India'}
            </p>
          </div>
        </div>
      }
    >
      {loading ? (
        <div className="space-y-4 py-4">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Trust Score Header Banner */}
          <div className="p-5 rounded-2xl bg-ivory-100 dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-2xs font-mono uppercase tracking-wider text-muted font-bold">
                <ShieldCheck className="w-3.5 h-3.5 text-teal" />
                <span>Verified Data Trust Index</span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-display font-black text-4xl text-charcoal-900 dark:text-ivory">
                  {trustScore}%
                </span>
                <span className="text-xs font-sans text-muted">
                  {defects.length === 0 ? (
                    <span className="text-teal font-semibold flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> High Confidence • Zero Active Defects
                    </span>
                  ) : (
                    <span className="text-coral font-semibold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> {defects.length} Active Anomaly Flagged
                    </span>
                  )}
                </span>
              </div>
              <p className="text-2xs font-mono text-muted">
                Last Audited: {profile?.last_validated_at ? new Date(profile.last_validated_at).toLocaleString() : 'Just now'}
              </p>
            </div>

            {/* Score Pillars */}
            <div className="grid grid-cols-4 gap-2 bg-white dark:bg-charcoal-800 p-3 rounded-xl border border-canvas-border dark:border-charcoal-700 text-center">
              <div>
                <span className="text-[10px] font-mono uppercase text-muted block">Complete</span>
                <span className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                  {metrics.completeness}%
                </span>
              </div>
              <div className="border-l border-canvas-border dark:border-charcoal-700 pl-2">
                <span className="text-[10px] font-mono uppercase text-muted block">Validity</span>
                <span className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                  {metrics.validity}%
                </span>
              </div>
              <div className="border-l border-canvas-border dark:border-charcoal-700 pl-2">
                <span className="text-[10px] font-mono uppercase text-muted block">Unique</span>
                <span className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                  {metrics.uniqueness}%
                </span>
              </div>
              <div className="border-l border-canvas-border dark:border-charcoal-700 pl-2">
                <span className="text-[10px] font-mono uppercase text-muted block">Consistent</span>
                <span className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                  {metrics.consistency}%
                </span>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-canvas-border dark:border-charcoal-700">
            <button
              onClick={() => setActiveTab('fields')}
              className={`px-4 py-2.5 font-display text-xs font-bold transition-colors border-b-2 -mb-px flex items-center gap-2 ${
                activeTab === 'fields'
                  ? 'border-lime text-charcoal-900 dark:text-white'
                  : 'border-transparent text-muted hover:text-charcoal-800 dark:hover:text-ivory'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-teal" />
              <span>Field Verification Status</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-ivory-200 dark:bg-charcoal-700 font-mono">
                {fields.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('defects')}
              className={`px-4 py-2.5 font-display text-xs font-bold transition-colors border-b-2 -mb-px flex items-center gap-2 ${
                activeTab === 'defects'
                  ? 'border-coral text-coral'
                  : 'border-transparent text-muted hover:text-charcoal-800 dark:hover:text-ivory'
              }`}
            >
              <AlertTriangle className="w-4 h-4" />
              <span>Active Defects</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  defects.length > 0 ? 'bg-coral text-white font-bold' : 'bg-ivory-200 dark:bg-charcoal-700'
                }`}
              >
                {defects.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('timeline')}
              className={`px-4 py-2.5 font-display text-xs font-bold transition-colors border-b-2 -mb-px flex items-center gap-2 ${
                activeTab === 'timeline'
                  ? 'border-lavender text-lavender-dark dark:text-lavender'
                  : 'border-transparent text-muted hover:text-charcoal-800 dark:hover:text-ivory'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Data Change Timeline</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-ivory-200 dark:bg-charcoal-700 font-mono">
                {timeline.length}
              </span>
            </button>
          </div>

          {/* TAB 1: FIELD VERIFICATION ANALYSIS */}
          {activeTab === 'fields' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {fields.map((f) => (
                  <div
                    key={f.field}
                    className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800/80 border border-canvas-border dark:border-charcoal-700/80 flex flex-col justify-between space-y-2 hover:border-lime/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                          {f.label}
                        </span>
                        <span className="font-bold text-xs text-charcoal-900 dark:text-ivory block mt-0.5 break-words">
                          {f.value || <span className="text-coral italic font-mono">[Missing Field]</span>}
                        </span>
                      </div>
                      <div>{getStatusBadge(f.status)}</div>
                    </div>

                    <div className="pt-2 border-t border-canvas-border/50 dark:border-charcoal-700/50">
                      <div className="text-[11px] font-mono text-muted flex items-center gap-1.5">
                        <Info className="w-3 h-3 text-muted flex-shrink-0" />
                        <span className="truncate">{f.rule_name}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
                        {f.description}
                      </p>
                      {f.pending_request && (
                        <div className="mt-1.5 p-1.5 rounded bg-lavender/10 border border-lavender/30 text-[11px] text-lavender-dark dark:text-lavender font-mono">
                          Pending update to: <span className="font-bold">{f.pending_request.proposed_value}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: ACTIVE DEFECTS */}
          {activeTab === 'defects' && (
            <div className="space-y-3">
              {defects.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-teal/5 border border-teal/20 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-teal/20 text-teal flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <h4 className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                    Zero Active Defects on Record
                  </h4>
                  <p className="text-xs text-muted max-w-md mx-auto">
                    All technical formats, uniqueness constraints, positive compensation benchmarks, and departmental foreign keys are currently 100% satisfied.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {defects.map((defect) => (
                    <div
                      key={defect.id}
                      className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-coral/30 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {getSeverityBadge(defect.severity)}
                          <span className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                            {defect.category}
                          </span>
                        </div>
                        <Badge variant="warning" size="sm">
                          {defect.status}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-charcoal-800 dark:text-ivory-200 font-sans">
                          {defect.description}
                        </p>
                        <div className="text-[11px] font-mono text-muted flex items-center gap-2">
                          <span>Violated Rule:</span>
                          <span className="text-charcoal-900 dark:text-ivory font-semibold">{defect.rule_name || defect.category}</span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-ivory-100 dark:bg-charcoal-900 text-xs font-sans text-charcoal-800 dark:text-ivory-200 border border-canvas-border dark:border-charcoal-700/80">
                        <span className="font-bold text-teal block text-[11px] font-mono uppercase tracking-wide">
                          Recommended Remediation:
                        </span>
                        <span>{defect.suggested_correction || 'Update employee record to satisfy rule.'}</span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-canvas-border dark:border-charcoal-700 text-xs">
                        <span className="text-2xs font-mono text-muted">
                          Detected: {new Date(defect.created_at).toLocaleDateString()}
                        </span>
                        {!isEmployee && (
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={resolvingId === defect.id}
                            onClick={() => handleVerifyAndResolve(defect.id)}
                            className="bg-teal hover:bg-teal-dark text-white font-bold text-xs flex items-center gap-1.5"
                          >
                            {resolvingId === defect.id ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                            )}
                            <span>Verify & Resolve Defect</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DATA CHANGE TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="space-y-3">
              {timeline.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-2">
                  <History className="w-8 h-8 text-muted mx-auto" />
                  <p className="text-xs text-muted">No historical audit changes recorded yet for this employee.</p>
                </div>
              ) : (
                <div className="relative pl-6 space-y-4 max-h-[420px] overflow-y-auto pr-2 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-canvas-border dark:before:bg-charcoal-700">
                  {timeline.map((event, idx) => (
                    <div key={event.id || idx} className="relative space-y-1">
                      {/* Timeline Dot */}
                      <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-white dark:bg-charcoal-900 border-2 border-lime flex items-center justify-center" />
                      
                      <div className="p-3 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-lime-dark dark:text-lime">
                            {event.action}
                          </span>
                          <span className="text-[11px] font-mono text-muted">
                            {new Date(event.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-charcoal-800 dark:text-ivory-200">
                          {event.description}
                        </p>
                        <div className="text-[10px] font-mono text-muted flex items-center gap-2">
                          <span>Actor:</span>
                          <span className="font-semibold text-charcoal-900 dark:text-ivory">{event.user_email}</span>
                        </div>

                        {/* Values Diff if present */}
                        {(event.previous_values || event.new_values) && (
                          <div className="mt-2 pt-2 border-t border-canvas-border/50 dark:border-charcoal-700/50 text-[11px] font-mono space-y-1">
                            {event.previous_values && (
                              <div className="text-coral truncate">
                                - Prev: {JSON.stringify(event.previous_values)}
                              </div>
                            )}
                            {event.new_values && (
                              <div className="text-teal truncate">
                                + New: {JSON.stringify(event.new_values)}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Transparent Formula & Technical Disclaimer Note */}
          <div className="p-3.5 rounded-xl bg-ivory-200/60 dark:bg-charcoal-900/60 border border-canvas-border dark:border-charcoal-700/60 text-2xs space-y-1 text-muted">
            <div className="flex items-center gap-1.5 text-charcoal-800 dark:text-ivory font-mono font-bold">
              <Info className="w-3 h-3 text-lime" />
              <span>Explainable Quality Architecture:</span>
            </div>
            <p>
              {profile?.formula_explanation?.formula}
            </p>
            <p className="text-muted-foreground italic leading-relaxed">
              {profile?.formula_explanation?.disclaimer}
            </p>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-between pt-4 border-t border-canvas-border dark:border-charcoal-700">
            <Button variant="secondary" onClick={onClose} size="sm">
              Close Profile
            </Button>
            {!isEmployee && onEditRecord && (
              <Button
                variant="primary"
                onClick={() => {
                  onClose();
                  onEditRecord(emp);
                }}
                size="sm"
                className="bg-lime hover:bg-lime-dark text-charcoal-900 font-bold flex items-center gap-2"
              >
                <Edit3 className="w-4 h-4" />
                <span>Edit Employee Attributes</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
