import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Info,
  Layers,
  Fingerprint,
  GitCommit,
  Check,
  Filter,
  ExternalLink,
  Eye,
  RotateCcw,
  Calendar,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { qualityAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import MetricCard from '../components/ui/MetricCard';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';

export default function DataQuality() {
  const navigate = useNavigate();
  const [scores, setScores] = useState(null);
  const [issues, setIssues] = useState([]);
  const [counts, setCounts] = useState({ all: 0, pending_review: 0, reviewed: 0, resolved: 0 });
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [selectedDefect, setSelectedDefect] = useState(null);

  const toast = useToast();

  const loadQualityData = async (isInitial = false) => {
    try {
      if (isInitial || !scores) setLoading(true);
      setTableLoading(true);
      setError(null);
      const [scoreRes, issueRes] = await Promise.all([
        qualityAPI.getScores(),
        qualityAPI.getIssues({
          status: statusFilter || undefined,
          category: categoryFilter || undefined,
        }),
      ]);
      setScores(scoreRes.data);
      setIssues(issueRes.data.issues || []);
      if (issueRes.data.counts) {
        setCounts(issueRes.data.counts);
      }
    } catch (err) {
      const errMsg = err?.response?.data?.error || err.message || 'Failed to inspect quality defects from SQLite database';
      setError(errMsg);
      toast.error('Failed to load quality metrics');
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };

  useEffect(() => {
    loadQualityData();
  }, [statusFilter, categoryFilter]);

  const handleScan = async () => {
    try {
      setScanning(true);
      const res = await qualityAPI.triggerScan();
      toast.success(res.data.message || 'Quality scan complete');
      await loadQualityData();
    } catch {
      toast.error('Scan execution failed');
    } finally {
      setScanning(false);
    }
  };

  const handleResolveIssue = async (id, newStatus) => {
    try {
      await qualityAPI.resolveIssue(id, { status: newStatus });
      toast.success(`Defect updated to '${newStatus}'`);
      loadQualityData();
      if (selectedDefect && selectedDefect.id === id) {
        setSelectedDefect((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
    } catch {
      toast.error('Failed to update issue status');
    }
  };

  const handleNavigateToEmployee = (defect) => {
    if (!defect) return;
    const empDbId = defect.db_employee_id;
    const empCode = defect.employee_id || '';
    navigate(`/employees?editId=${empDbId}&search=${encodeURIComponent(empCode)}`);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  if (loading && !scores) {
    return (
      <div className="space-y-6">
        <Skeleton variant="card" count={4} />
      </div>
    );
  }

  const overall = scores?.overall ?? 0;

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory">
            Data Quality Center
          </h2>
          <p className="text-[13.5px] text-muted mt-1">
            Mathematical precision and defect tracking using Total Quality Management benchmarks
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setFormulaModalOpen(true)} icon={Info}>
            Transparent Formulas
          </Button>
          <Button variant="primary" size="sm" onClick={handleScan} loading={scanning} icon={RefreshCw}>
            Re-Scan Registry
          </Button>
        </div>
      </div>

      {/* ── 4 Pillar Dimensions Grid ──────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="1. Completeness"
          value={`${scores?.completeness || 0}%`}
          subtitle="Populated required attributes across all 8 mandatory fields"
          icon={Layers}
          variant="lavender"
          badge="Weight: 35%"
          trend={{ value: '35% Impact', positive: true }}
          progress={{
            value: scores?.completeness || 0,
            color: 'bg-lavender',
          }}
        />

        <MetricCard
          title="2. Validity"
          value={`${scores?.validity || 0}%`}
          subtitle="Records adhering to email RFC, phone bounds, salary > 0, past dates"
          icon={CheckCircle2}
          variant="mint"
          badge="Weight: 30%"
          trend={{ value: '30% Impact', positive: true }}
          progress={{
            value: scores?.validity || 0,
            color: 'bg-teal',
          }}
        />

        <MetricCard
          title="3. Uniqueness"
          value={`${scores?.uniqueness || 100}%`}
          subtitle="Ratio of distinct email addresses and employee identifiers"
          icon={Fingerprint}
          variant="yellow"
          badge="Weight: 20%"
          trend={{ value: '20% Impact', positive: true }}
          progress={{
            value: scores?.uniqueness || 100,
            color: 'bg-lime',
          }}
        />

        <MetricCard
          title="4. Consistency"
          value={`${scores?.consistency || 0}%`}
          subtitle="Valid foreign key department and designation associations"
          icon={GitCommit}
          variant="coral"
          badge="Weight: 15%"
          trend={{ value: '15% Impact', positive: true }}
          progress={{
            value: scores?.consistency || 0,
            color: 'bg-coral',
          }}
        />
      </div>

      {/* ── Composite Overall Score Card ─────────────────────── */}
      <Card dark className="p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <span className="text-[12px] font-mono uppercase text-lime tracking-widest font-bold">
              Aggregate Metric
            </span>
            <h3 className="font-display font-extrabold text-[22px] text-ivory">
              VeriQ Composite Quality Index
            </h3>
            <p className="text-[13.5px] text-muted-light max-w-xl leading-relaxed">
              Calculated via weighted formula: (Completeness × 0.35) + (Validity × 0.30) + (Uniqueness × 0.20) + (Consistency × 0.15).
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="text-center p-4 rounded-2xl bg-plum-800/80 border border-plum-700 min-w-[100px]">
              <span className="text-[12px] font-mono text-muted-light block font-semibold mb-1">TARGET</span>
              <span className="font-mono text-[22px] font-bold text-ivory">90.0%</span>
            </div>
            <div className="text-center p-4 rounded-2xl bg-plum-800/80 border border-lime/40 shadow-lime-glow min-w-[120px]">
              <span className="text-[12px] font-mono text-lime block font-bold mb-1">CURRENT</span>
              <span className="font-mono text-[34px] font-black text-lime leading-none">{overall}%</span>
            </div>
          </div>
        </div>
      </Card>

      {/* ── Quality Issues Table ─────────────────────────────── */}
      <Card
        title="Active Data Quality Defects"
        subtitle={
          counts.all > 0
            ? `${counts.pending_review} Pending Review • ${counts.reviewed} Reviewed • ${counts.resolved} Resolved (${counts.all} Total Tracked in SQLite)`
            : 'Continuous TQM inspection of employee records stored in SQLite'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Pill Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700 text-[12.5px] font-mono">
              <button
                onClick={() => setStatusFilter('')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  statusFilter === ''
                    ? 'bg-plum-900 text-lime dark:bg-lime dark:text-plum-950 shadow-sm'
                    : 'text-muted hover:text-charcoal-900 dark:hover:text-ivory'
                }`}
              >
                All ({counts.all})
              </button>
              <button
                onClick={() => setStatusFilter('Pending Review')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  statusFilter === 'Pending Review'
                    ? 'bg-plum-900 text-coral dark:bg-coral dark:text-plum-950 shadow-sm'
                    : 'text-muted hover:text-coral'
                }`}
              >
                Pending ({counts.pending_review})
              </button>
              <button
                onClick={() => setStatusFilter('Reviewed')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  statusFilter === 'Reviewed'
                    ? 'bg-plum-900 text-lavender dark:bg-lavender dark:text-plum-950 shadow-sm'
                    : 'text-muted hover:text-lavender-dark'
                }`}
              >
                Reviewed ({counts.reviewed})
              </button>
              <button
                onClick={() => setStatusFilter('Resolved')}
                className={`px-3 py-1 rounded-lg font-bold transition-all ${
                  statusFilter === 'Resolved'
                    ? 'bg-plum-900 text-teal dark:bg-teal dark:text-plum-950 shadow-sm'
                    : 'text-muted hover:text-teal'
                }`}
              >
                Resolved ({counts.resolved})
              </button>
            </div>

            {/* Category Dropdown Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="form-input text-[13px] py-1.5 hidden sm:block"
            >
              <option value="">All Defect Types</option>
              <option value="Missing Field">Missing Required Field</option>
              <option value="Invalid Email">Invalid Email</option>
              <option value="Invalid Phone">Invalid Phone</option>
              <option value="Invalid Salary">Invalid Salary</option>
              <option value="Duplicate Identifier">Duplicate Identifier</option>
              <option value="Duplicate Email">Duplicate Email</option>
              <option value="Future Joining Date">Future Joining Date</option>
              <option value="Inconsistent Department">Inconsistent Department</option>
            </select>
          </div>
        }
        noPadding
        className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card"
      >
        {/* Error State */}
        {error ? (
          <div className="p-8 text-center bg-coral/5 border-b border-coral/20">
            <div className="w-12 h-12 rounded-2xl bg-coral/10 text-coral flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-[16px] text-charcoal-900 dark:text-ivory">
              Data Quality Audit Service Unavailable
            </h4>
            <p className="text-[13.5px] text-muted max-w-md mx-auto mt-1 mb-4 leading-relaxed">
              Unable to verify defect status from SQLite records: {error}
            </p>
            <Button variant="secondary" size="sm" onClick={() => loadQualityData(true)} icon={RefreshCw}>
              Retry Quality Audit
            </Button>
          </div>
        ) : tableLoading ? (
          <div className="p-6 space-y-3">
            <Skeleton variant="row" count={4} />
          </div>
        ) : issues.length === 0 ? (
          <div className="p-8 text-center">
            {statusFilter ? (
              <div className="space-y-3 py-4">
                <div className="w-12 h-12 rounded-2xl bg-ivory-200 dark:bg-charcoal-700 text-muted flex items-center justify-center mx-auto mb-2">
                  <Filter className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-[16px] text-charcoal-900 dark:text-ivory">
                  No {statusFilter} Defects
                </h4>
                <p className="text-[13.5px] text-muted max-w-md mx-auto">
                  No employee records currently match the '{statusFilter}' status filter.
                </p>
                <div className="pt-2">
                  <Button variant="outline" size="sm" onClick={() => setStatusFilter('')}>
                    View All Defects ({counts.all})
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="Registry Flawless"
                description="No open quality defects detected. All employee records adhere to validity, completeness, uniqueness, and consistency standards."
              />
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] uppercase tracking-wider text-muted">
                  <th className="py-3.5 px-4 font-bold">Employee</th>
                  <th className="py-3.5 px-4 font-bold">Defect Type</th>
                  <th className="py-3.5 px-4 font-bold">Severity</th>
                  <th className="py-3.5 px-4 font-bold">Description</th>
                  <th className="py-3.5 px-4 font-bold">Suggested Correction</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold">Date Detected</th>
                  <th className="py-3.5 px-4 text-center font-bold">Remediation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60">
                {issues.map((issue) => (
                  <tr
                    key={issue.id}
                    className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                  >
                    {/* 1. Employee Name & ID */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <button
                          onClick={() => setSelectedDefect(issue)}
                          className="font-bold text-[14px] text-charcoal-900 dark:text-ivory text-left hover:text-plum-900 dark:hover:text-lime transition-colors"
                        >
                          {issue.employee_name || 'System Record'}
                        </button>
                        <span className="font-mono text-[12.5px] text-plum-900 dark:text-lime font-bold">
                          {issue.employee_id || `ID: ${issue.db_employee_id}`}
                        </span>
                      </div>
                    </td>

                    {/* 2. Defect Type / Category */}
                    <td className="py-3.5 px-4 font-semibold text-[13.5px] text-charcoal-800 dark:text-ivory-100">
                      {issue.category}
                    </td>

                    {/* 3. Severity */}
                    <td className="py-3.5 px-4">
                      <Badge variant={issue.severity}>{issue.severity}</Badge>
                    </td>

                    {/* 4. Description */}
                    <td className="py-3.5 px-4 text-[13px] text-muted dark:text-muted-light leading-relaxed max-w-xs">
                      {issue.description}
                    </td>

                    {/* 5. Suggested Correction */}
                    <td className="py-3.5 px-4 text-[13px] text-charcoal-700 dark:text-ivory-200 font-medium max-w-xs">
                      {issue.suggested_correction || 'Review and update record in directory'}
                    </td>

                    {/* 6. Review Status */}
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          issue.status === 'Resolved'
                            ? 'Resolved'
                            : issue.status === 'Reviewed'
                            ? 'Reviewed'
                            : 'Open'
                        }
                      >
                        {issue.status}
                      </Badge>
                    </td>

                    {/* 7. Date Detected */}
                    <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted whitespace-nowrap">
                      {formatDate(issue.created_at)}
                    </td>

                    {/* Remediation & Actions */}
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Navigate to Employee Record Button */}
                        <button
                          onClick={() => handleNavigateToEmployee(issue)}
                          className="p-1.5 rounded-lg text-plum-900 dark:text-lime hover:bg-lime/20 border border-lime/40 transition-colors"
                          title="Navigate to employee record to correct the problem"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>

                        {/* Open Defect Modal Button */}
                        <button
                          onClick={() => setSelectedDefect(issue)}
                          className="p-1.5 rounded-lg text-muted hover:text-charcoal-900 dark:hover:text-ivory hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                          title="Open defect diagnostic details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Status Change Buttons */}
                        {issue.status !== 'Reviewed' && issue.status !== 'Resolved' && (
                          <button
                            onClick={() => handleResolveIssue(issue.id, 'Reviewed')}
                            className="px-2.5 py-1 rounded-lg text-[12px] font-mono font-semibold border border-lavender/40 text-lavender-dark dark:text-lavender hover:bg-lavender/10"
                            title="Mark as reviewed"
                          >
                            Review
                          </button>
                        )}

                        {issue.status !== 'Resolved' && (
                          <button
                            onClick={() => handleResolveIssue(issue.id, 'Resolved')}
                            className="px-2.5 py-1 rounded-lg text-[12px] font-mono font-semibold bg-teal text-plum-950 hover:bg-teal-dark"
                            title="Mark as resolved"
                          >
                            Resolve
                          </button>
                        )}

                        {issue.status === 'Resolved' && (
                          <button
                            onClick={() => handleResolveIssue(issue.id, 'Pending Review')}
                            className="px-2.5 py-1 rounded-lg text-[12px] font-mono font-semibold border border-coral/30 text-coral hover:bg-coral/10"
                            title="Reopen defect"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ── Defect Details & Remediation Diagnostics Modal ───── */}
      <Modal
        isOpen={!!selectedDefect}
        onClose={() => setSelectedDefect(null)}
        title="Quality Defect Diagnostics"
        subtitle={
          selectedDefect
            ? `Defect #${selectedDefect.id} • ${selectedDefect.category}`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {selectedDefect && (
          <div className="space-y-5 text-[13.5px] font-sans">
            {/* Employee Record Banner */}
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 flex items-center justify-between">
              <div>
                <span className="text-[12px] font-mono uppercase tracking-wider text-muted block font-semibold">
                  Affected Employee Record
                </span>
                <h4 className="text-[16px] font-bold text-charcoal-900 dark:text-ivory">
                  {selectedDefect.employee_name || 'System Record'}
                </h4>
                <p className="font-mono text-[13px] text-plum-900 dark:text-lime font-bold mt-0.5">
                  Identifier: {selectedDefect.employee_id || `ID: ${selectedDefect.db_employee_id}`}
                </p>
              </div>
              <Badge variant={selectedDefect.severity}>
                Severity: {selectedDefect.severity}
              </Badge>
            </div>

            {/* Diagnostic Details Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[13px]">
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
                <span className="text-[11.5px] uppercase text-muted font-bold block">
                  Defect Classification
                </span>
                <p className="text-charcoal-900 dark:text-ivory font-semibold">
                  {selectedDefect.category}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
                <span className="text-[11.5px] uppercase text-muted font-bold block">
                  Current Review State
                </span>
                <p className="text-charcoal-900 dark:text-ivory font-semibold">
                  {selectedDefect.status}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
                <span className="text-[11.5px] uppercase text-muted font-bold block">
                  Date Detected
                </span>
                <p className="text-charcoal-900 dark:text-ivory">
                  {formatDate(selectedDefect.created_at)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
                <span className="text-[11.5px] uppercase text-muted font-bold block">
                  Resolution Date
                </span>
                <p className="text-charcoal-900 dark:text-ivory">
                  {formatDate(selectedDefect.resolved_at)}
                </p>
              </div>
            </div>

            {/* Issue Description Box */}
            <div className="p-4 rounded-xl bg-coral/5 border border-coral/20 space-y-1.5">
              <span className="text-[12px] font-mono font-bold uppercase text-coral flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Issue Description &amp; Violation
              </span>
              <p className="text-[13.5px] text-charcoal-900 dark:text-ivory leading-relaxed">
                {selectedDefect.description}
              </p>
            </div>

            {/* Suggested Remediation Box */}
            <div className="p-4 rounded-xl bg-teal/5 border border-teal/20 space-y-1.5">
              <span className="text-[12px] font-mono font-bold uppercase text-teal-dark dark:text-teal flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> TQM Remediation Guidance
              </span>
              <p className="text-[13.5px] text-charcoal-900 dark:text-ivory leading-relaxed font-medium">
                {selectedDefect.suggested_correction ||
                  'Inspect and update employee record fields to satisfy data consistency constraints.'}
              </p>
            </div>

            {/* Action Bar inside Modal */}
            <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {selectedDefect.status !== 'Reviewed' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleResolveIssue(selectedDefect.id, 'Reviewed')}
                  >
                    Mark as Reviewed
                  </Button>
                )}
                {selectedDefect.status !== 'Resolved' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleResolveIssue(selectedDefect.id, 'Resolved')}
                  >
                    Resolve Defect
                  </Button>
                )}
                {selectedDefect.status === 'Resolved' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleResolveIssue(selectedDefect.id, 'Pending Review')}
                  >
                    Reopen Defect
                  </Button>
                )}
              </div>

              {/* Navigate to Employee Record Button */}
              <Button
                variant="primary"
                size="sm"
                icon={ExternalLink}
                onClick={() => {
                  handleNavigateToEmployee(selectedDefect);
                  setSelectedDefect(null);
                }}
              >
                Navigate to Employee Record
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Transparent Formulas Modal ──────────────────────── */}
      <Modal
        isOpen={formulaModalOpen}
        onClose={() => setFormulaModalOpen(false)}
        title="Mathematical Quality Definitions &amp; Formulas"
        subtitle="Transparent documentation of all scoring algorithms implemented in VeriQ"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4 text-[13.5px] font-sans">
          <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 space-y-1">
            <h4 className="font-display font-bold text-[15px] text-plum-900 dark:text-lime">
              Overall Quality Score (Weighted)
            </h4>
            <div className="font-mono text-[13px] bg-white dark:bg-charcoal-800 p-3 rounded-lg border border-canvas-border dark:border-charcoal-700 text-charcoal dark:text-ivory">
              Overall = (Completeness × 0.35) + (Validity × 0.30) + (Uniqueness × 0.20) + (Consistency × 0.15)
            </div>
          </div>

          <div className="space-y-3 font-mono text-[13px]">
            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
              <span className="text-lavender-dark dark:text-lavender font-bold block uppercase text-[12.5px]">
                1. Completeness Percentage
              </span>
              <p className="text-charcoal dark:text-ivory">
                Completeness = (Total Populated Required Fields / Total Mandatory Fields Examined) × 100
              </p>
              <p className="text-muted text-[12.5px]">Mandatory fields: name, email, phone, department, designation, joining date, salary, status.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
              <span className="text-teal font-bold block uppercase text-[12.5px]">2. Validity Percentage</span>
              <p className="text-charcoal dark:text-ivory">
                Validity = (Records Passing Format &amp; Bounds Constraints / Total Records) × 100
              </p>
              <p className="text-muted text-[12.5px]">Constraints: RFC-5322 email regex, 7-15 digit phone, salary &gt; 0, joining date ≤ today.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
              <span className="text-lime-dark dark:text-lime font-bold block uppercase text-[12.5px]">
                3. Uniqueness Percentage
              </span>
              <p className="text-charcoal dark:text-ivory">
                Uniqueness = (Count of Distinct Email Identifiers / Total Records) × 100
              </p>
              <p className="text-muted text-[12.5px]">Prevents duplicate employees and cross-department identity collisions.</p>
            </div>

            <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1">
              <span className="text-coral font-bold block uppercase text-[12.5px]">4. Consistency Percentage</span>
              <p className="text-charcoal dark:text-ivory">
                Consistency = (Records Linked to Active Departments / Total Records) × 100
              </p>
              <p className="text-muted text-[12.5px]">Ensures relational foreign key integrity across organizational entities.</p>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" size="sm" onClick={() => setFormulaModalOpen(false)}>
              Got It
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
