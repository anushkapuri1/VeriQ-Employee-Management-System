import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ClipboardCheck,
  Send,
  XCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  User,
  Phone,
  Mail,
  MapPin,
  RefreshCw,
  Info
} from 'lucide-react';
import { employeesAPI, correctionsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

const FIELD_OPTIONS = [
  { value: 'phone', label: 'Contact Phone Number', icon: Phone, placeholder: 'e.g. 9876543210' },
  { value: 'email', label: 'Work Email Address', icon: Mail, placeholder: 'e.g. alex.chen@company.com' },
  { value: 'full_name', label: 'Legal Full Name', icon: User, placeholder: 'e.g. Alexandra Chen' },
  { value: 'country', label: 'Workplace Country / Jurisdiction', icon: MapPin, placeholder: 'e.g. India or United States' },
];

export default function CorrectionRequests() {
  const location = useLocation();
  const toast = useToast();

  const [employee, setEmployee] = useState(null);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [filterStatus, setFilterStatus] = useState('All');

  // Form State
  const initialField = location.state?.targetField || 'phone';
  const initialReason = location.state?.defectReason ? `Remediating quality defect: ${location.state.defectReason}` : '';

  const [selectedField, setSelectedField] = useState(initialField);
  const [proposedValue, setProposedValue] = useState('');
  const [reason, setReason] = useState(initialReason);
  const [formError, setFormError] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      const [empRes, reqRes] = await Promise.all([
        employeesAPI.getMyProfile(),
        correctionsAPI.getAll(),
      ]);
      setEmployee(empRes.data.employee);
      setRequests(reqRes.data.corrections || []);
    } catch (err) {
      console.error('Failed to load correction data:', err);
      toast.error('Failed to load correction requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const getCurrentValue = (field) => {
    if (!employee) return '';
    return employee[field] || '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!proposedValue.trim()) {
      setFormError('Please provide the new proposed value.');
      return;
    }

    try {
      setSubmitting(true);
      await correctionsAPI.submit({
        field_name: selectedField,
        proposed_value: proposedValue.trim(),
        reason: reason.trim() || 'Submitted via Employee Self-Service Portal',
      });
      toast.success('Correction request submitted for HR review!');
      setProposedValue('');
      setReason('');
      await loadData();
    } catch (err) {
      setFormError(err.formattedMessage || 'Failed to submit correction request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (reqId) => {
    if (!window.confirm('Are you sure you want to cancel this pending correction request?')) {
      return;
    }
    try {
      await correctionsAPI.cancel(reqId);
      toast.success('Correction request cancelled');
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to cancel request');
    }
  };

  if (loading) {
    return <LoadingState message="Loading your correction requests history..." />;
  }

  const filteredRequests = requests.filter((r) => {
    if (filterStatus === 'All') return true;
    return r.status.toLowerCase() === filterStatus.toLowerCase();
  });

  const activeFieldConfig = FIELD_OPTIONS.find((f) => f.value === selectedField) || FIELD_OPTIONS[0];

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#15131C] border border-canvas-border dark:border-[#2B2738] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime/10 border border-lime/30 text-lime-dark dark:text-lime font-mono text-xs font-bold tracking-wider mb-2">
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>SELF-SERVICE REMEDIATION WORKFLOW</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl text-charcoal-900 dark:text-ivory">
            Data Correction Requests
          </h1>
          <p className="text-xs text-muted max-w-xl mt-1">
            Submit modifications for contact details and personal records. Changes are atomically committed to the official database upon HR approval.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadData}
          className="flex items-center gap-1.5 self-start sm:self-center font-mono text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Grid: Submission Form (Left) & Request History (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Form: Submit Correction (2 Cols) */}
        <Card className="p-6 space-y-5 lg:col-span-2">
          <div className="border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
              <Send className="w-4 h-4 text-lime" />
              <span>Submit New Request</span>
            </h2>
            <p className="text-2xs text-muted mt-0.5">
              Select the attribute you want to update
            </p>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 text-xs text-coral flex items-start gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 text-xs font-sans">
            {/* Field Selection */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                Target Field
              </label>
              <select
                value={selectedField}
                onChange={(e) => {
                  setSelectedField(e.target.value);
                  setProposedValue('');
                  setFormError('');
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-ivory-50 dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime"
              >
                {FIELD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Current Value Display */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                Current Stored Value
              </label>
              <div className="px-3 py-2.5 rounded-xl bg-ivory-200/60 dark:bg-charcoal-900/60 border border-canvas-border dark:border-charcoal-700 font-mono text-charcoal-700 dark:text-ivory-300">
                {getCurrentValue(selectedField) || '(Currently empty)'}
              </div>
            </div>

            {/* Proposed Value Input */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                New Proposed Value *
              </label>
              <input
                type="text"
                value={proposedValue}
                onChange={(e) => setProposedValue(e.target.value)}
                placeholder={activeFieldConfig.placeholder}
                required
                className="w-full px-3 py-2.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime font-sans"
              />
            </div>

            {/* Reason */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                Reason / Justification for HR
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief explanation for HR documentation (e.g. Changed primary mobile provider)"
                className="w-full px-3 py-2.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime resize-none"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="w-full bg-lime text-charcoal-900 font-bold py-2.5 shadow-lime-glow flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit to HR'}</span>
            </Button>
          </form>
        </Card>

        {/* List: History & Active Requests (3 Cols) */}
        <Card className="p-6 space-y-5 lg:col-span-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <div>
              <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
                Submission History & Status
              </h2>
              <p className="text-2xs text-muted mt-0.5">
                {requests.length} total request{requests.length === 1 ? '' : 's'} recorded
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 text-2xs font-mono">
              {['All', 'Pending', 'Approved', 'Rejected'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterStatus(tab)}
                  className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                    filterStatus === tab
                      ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                      : 'text-muted hover:text-charcoal dark:hover:text-ivory'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {filteredRequests.length === 0 ? (
            <div className="py-16 text-center text-muted font-mono text-xs">
              No correction requests found for the selected filter.
            </div>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto no-scrollbar">
              {filteredRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-canvas-border dark:border-charcoal-700/80 bg-ivory-50/50 dark:bg-charcoal-800/40 space-y-2.5 hover:border-lime/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-2xs uppercase tracking-wider text-muted">
                          Req #{req.id}
                        </span>
                        <span className="text-muted">•</span>
                        <span className="font-bold text-xs text-charcoal-900 dark:text-ivory capitalize">
                          {req.field_name.replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-muted block mt-0.5">
                        Submitted: {new Date(req.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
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

                      {req.status === 'Pending' && (
                        <button
                          onClick={() => handleCancel(req.id)}
                          title="Cancel pending request"
                          className="p-1 rounded-lg text-muted hover:text-coral hover:bg-coral/10 transition-colors"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Value diff */}
                  <div className="p-2.5 rounded-xl bg-white dark:bg-charcoal-900/60 border border-canvas-border dark:border-charcoal-700/60 text-xs flex items-center justify-between gap-2">
                    <div className="truncate">
                      <span className="text-2xs text-muted block">Previous:</span>
                      <span className="line-through text-muted font-mono">{req.current_value || '(Empty)'}</span>
                    </div>
                    <span className="text-muted font-bold">→</span>
                    <div className="truncate text-right">
                      <span className="text-2xs text-lime-dark dark:text-lime block font-bold">Proposed:</span>
                      <span className="font-bold font-mono text-charcoal-900 dark:text-ivory">{req.proposed_value}</span>
                    </div>
                  </div>

                  {/* Reason & Reviewer Comment */}
                  <div className="space-y-1 text-2xs text-muted">
                    <p><strong className="text-charcoal-700 dark:text-ivory-300">Reason:</strong> {req.reason}</p>
                    {req.reviewer_comment && (
                      <p className="p-2 rounded-lg bg-ivory-100 dark:bg-charcoal-700 text-charcoal-800 dark:text-ivory-200 border border-canvas-border dark:border-charcoal-600">
                        <strong>HR Feedback ({req.reviewer_name || 'HR Admin'}):</strong> {req.reviewer_comment}
                      </p>
                    )}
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
