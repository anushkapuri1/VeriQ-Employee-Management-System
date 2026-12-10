import React, { useState, useEffect } from 'react';
import {
  ClipboardCheck,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  User,
  ArrowRight,
  Filter,
  RefreshCw,
  MessageSquare,
  ShieldAlert,
  Building2,
  Search,
  X
} from 'lucide-react';
import { correctionsAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function CorrectionRequestsReview() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('Pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [reviewerComment, setReviewerComment] = useState('');
  const [reviewAction, setReviewAction] = useState('Approved'); // 'Approved' | 'Rejected'
  const [processing, setProcessing] = useState(false);

  const toast = useToast();

  const loadRequests = async () => {
    try {
      setLoading(true);
      const res = await correctionsAPI.getAll();
      setRequests(res.data.corrections || []);
    } catch (err) {
      console.error('Failed to load correction requests for HR review:', err);
      toast.error('Failed to load correction requests');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const openReviewModal = (req, action) => {
    setSelectedRequest(req);
    setReviewAction(action);
    setReviewerComment(action === 'Approved' ? 'Verified against official HR records' : '');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRequest) return;

    if (reviewAction === 'Rejected' && !reviewerComment.trim()) {
      toast.error('Please provide a reason for rejecting the request.');
      return;
    }

    try {
      setProcessing(true);
      await correctionsAPI.review(selectedRequest.id, {
        status: reviewAction,
        comment: reviewerComment.trim(),
      });
      toast.success(
        reviewAction === 'Approved'
          ? 'Correction request approved and database updated!'
          : 'Correction request rejected.'
      );
      setSelectedRequest(null);
      await loadRequests();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to submit review decision.');
    } finally {
      setProcessing(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading workforce correction requests..." />;
  }

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;
  const approvedCount = requests.filter((r) => r.status === 'Approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'Rejected').length;

  const filtered = requests.filter((r) => {
    const matchesStatus = filterStatus === 'All' || r.status.toLowerCase() === filterStatus.toLowerCase();
    if (!matchesStatus) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      (r.employee_name || '').toLowerCase().includes(q) ||
      (r.employee_code || '').toLowerCase().includes(q) ||
      (r.field_name || '').toLowerCase().includes(q) ||
      (r.reason || '').toLowerCase().includes(q) ||
      (r.requested_value || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#15131C] border border-canvas-border dark:border-[#2B2738] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal font-mono text-xs font-bold tracking-wider mb-2">
            <ClipboardCheck className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>HR WORKFORCE DATA INTEGRITY DESK</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl text-charcoal-900 dark:text-ivory">
            Employee Correction Requests
          </h1>
          <p className="text-xs text-muted max-w-xl mt-1">
            Review and adjudicate employee profile change requests. Approved changes atomically update workforce records and satisfy data-quality defect criteria.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadRequests}
          className="flex items-center gap-1.5 self-start sm:self-center font-mono text-xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </Button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">Awaiting HR Review</span>
            <span className="font-display font-black text-2xl text-lavender block mt-1">
              {pendingCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-xl bg-lavender/10 text-lavender flex items-center justify-center font-bold">
            <Clock className="w-5 h-5" />
          </span>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">Approved & Applied</span>
            <span className="font-display font-black text-2xl text-teal block mt-1">
              {approvedCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-xl bg-teal/10 text-teal flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </span>
        </Card>

        <Card className="p-4 flex items-center justify-between">
          <div>
            <span className="text-2xs font-mono uppercase tracking-wider text-muted">Rejected</span>
            <span className="font-display font-black text-2xl text-coral block mt-1">
              {rejectedCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-xl bg-coral/10 text-coral flex items-center justify-center font-bold">
            <XCircle className="w-5 h-5" />
          </span>
        </Card>
      </div>

      {/* Main Review Table Card */}
      <Card className="p-6 space-y-4">
        {/* Table Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-canvas-border dark:border-charcoal-700 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 text-xs font-mono">
              {['Pending', 'Approved', 'Rejected', 'All'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setFilterStatus(tab)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    filterStatus === tab
                      ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs'
                      : 'text-muted hover:text-charcoal dark:hover:text-ivory'
                  }`}
                >
                  {tab} {tab === 'Pending' && pendingCount > 0 && `(${pendingCount})`}
                </button>
              ))}
            </div>

            {/* Search Input with Clear Button */}
            <div className="relative min-w-[220px]">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search staff, field, reason..."
                className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-2 text-muted hover:text-charcoal-900 dark:hover:text-ivory"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <span className="text-xs font-mono text-muted">
            Showing {filtered.length} of {requests.length} requests
          </span>
        </div>

        {/* Requests Table */}
        {filtered.length === 0 ? (
          <div className="py-16 text-center text-muted font-mono text-xs">
            No correction requests match the selected filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 text-2xs font-mono uppercase tracking-wider text-muted">
                  <th className="py-3 px-3">Req ID</th>
                  <th className="py-3 px-3">Employee</th>
                  <th className="py-3 px-3">Field</th>
                  <th className="py-3 px-3">Current → Proposed Value</th>
                  <th className="py-3 px-3">Reason</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                {filtered.map((req) => (
                  <tr key={req.id} className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40 transition-colors">
                    <td className="py-3.5 px-3 font-mono font-bold text-muted">
                      #{req.id}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="font-bold text-charcoal-900 dark:text-ivory">
                        {req.employee_name || 'Unknown'}
                      </div>
                      <div className="text-2xs font-mono text-muted flex items-center gap-1.5 mt-0.5">
                        <span>{req.employee_code}</span>
                        <span>•</span>
                        <span>{req.employee_department || 'General'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 font-mono font-bold capitalize text-charcoal-800 dark:text-ivory-200">
                      {req.field_name.replace('_', ' ')}
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2 max-w-xs">
                        <span className="line-through text-muted font-mono truncate max-w-[100px]">
                          {req.current_value || '(Empty)'}
                        </span>
                        <ArrowRight className="w-3 h-3 text-muted flex-shrink-0" />
                        <span className="font-bold font-mono text-lime-dark dark:text-lime truncate max-w-[130px]">
                          {req.proposed_value}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 text-2xs text-muted max-w-xs truncate" title={req.reason}>
                      {req.reason}
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full border ${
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
                    </td>

                    <td className="py-3.5 px-3 text-right">
                      {req.status === 'Pending' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="primary"
                            size="xs"
                            onClick={() => openReviewModal(req, 'Approved')}
                            className="bg-lime text-charcoal-900 font-bold"
                          >
                            Approve
                          </Button>
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => openReviewModal(req, 'Rejected')}
                            className="text-coral hover:bg-coral/10 border-coral/30"
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-2xs font-mono text-muted italic">
                          Reviewed by {req.reviewer_name || 'HR'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Review Modal */}
      {selectedRequest && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedRequest(null)}
          title={`Review Correction Request #${selectedRequest.id}`}
        >
          <form onSubmit={handleReviewSubmit} className="space-y-4 text-xs font-sans">
            <div className="p-3.5 rounded-2xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-charcoal-900 dark:text-ivory">
                  {selectedRequest.employee_name} ({selectedRequest.employee_code})
                </span>
                <span className="text-2xs font-mono text-muted uppercase">
                  {selectedRequest.field_name}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700/80 grid grid-cols-2 gap-3">
                <div>
                  <span className="text-2xs text-muted font-mono block">Current Value</span>
                  <span className="font-mono text-xs line-through text-muted mt-0.5 block truncate">
                    {selectedRequest.current_value || '(None)'}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-lime-dark dark:text-lime font-mono font-bold block">
                    Proposed Change
                  </span>
                  <span className="font-mono text-xs font-bold text-charcoal-900 dark:text-ivory mt-0.5 block truncate">
                    {selectedRequest.proposed_value}
                  </span>
                </div>
              </div>

              <div className="text-2xs text-muted">
                <strong>Employee Reason:</strong> {selectedRequest.reason}
              </div>
            </div>

            {/* Review Decision Toggle */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                Review Decision
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setReviewAction('Approved');
                    setReviewerComment('Verified against official HR records');
                  }}
                  className={`py-2 px-3 rounded-xl font-bold font-mono text-xs border transition-all flex items-center justify-center gap-1.5 ${
                    reviewAction === 'Approved'
                      ? 'bg-teal text-white border-teal shadow-teal-glow'
                      : 'border-canvas-border dark:border-charcoal-700 text-muted'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Approve & Update DB</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReviewAction('Rejected');
                    setReviewerComment('');
                  }}
                  className={`py-2 px-3 rounded-xl font-bold font-mono text-xs border transition-all flex items-center justify-center gap-1.5 ${
                    reviewAction === 'Rejected'
                      ? 'bg-coral text-white border-coral shadow-md'
                      : 'border-canvas-border dark:border-charcoal-700 text-muted'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject Request</span>
                </button>
              </div>
            </div>

            {/* Reviewer Comment */}
            <div>
              <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                Reviewer Feedback {reviewAction === 'Rejected' && '*'}
              </label>
              <textarea
                rows={3}
                value={reviewerComment}
                onChange={(e) => setReviewerComment(e.target.value)}
                placeholder={
                  reviewAction === 'Approved'
                    ? 'Optional approval documentation note'
                    : 'Explain reason for rejection (required)'
                }
                required={reviewAction === 'Rejected'}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedRequest(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={processing}
                className={
                  reviewAction === 'Approved'
                    ? 'bg-lime text-charcoal-900 font-bold'
                    : 'bg-coral text-white font-bold'
                }
              >
                {processing ? 'Processing...' : `Confirm ${reviewAction}`}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
