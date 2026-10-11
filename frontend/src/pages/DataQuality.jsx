import React, { useState, useEffect } from 'react';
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
  const [scores, setScores] = useState(null);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);

  const toast = useToast();

  const loadQualityData = async () => {
    try {
      setLoading(true);
      const [scoreRes, issueRes] = await Promise.all([
        qualityAPI.getScores(),
        qualityAPI.getIssues({ status: statusFilter || undefined, category: categoryFilter || undefined }),
      ]);
      setScores(scoreRes.data);
      setIssues(issueRes.data.issues || []);
    } catch {
      toast.error('Failed to load quality metrics');
    } finally {
      setLoading(false);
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
      toast.success(`Defect updated to ${newStatus}`);
      loadQualityData();
    } catch {
      toast.error('Failed to update issue status');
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
        subtitle={`Audit identified ${issues.length} defect(s) requiring attention or remediation`}
        action={
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-input text-[14px] py-1.5"
            >
              <option value="">All Statuses</option>
              <option value="Open">Open</option>
              <option value="Reviewed">Reviewed</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        }
        noPadding
        className="bg-white dark:bg-charcoal-800 overflow-hidden"
      >
        {issues.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={ShieldCheck}
              title="Registry Flawless"
              description="No open quality defects detected. All employee records adhere to validity and completeness standards."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] uppercase tracking-wider text-muted">
                  <th className="py-3.5 px-4 font-bold">Employee</th>
                  <th className="py-3.5 px-4 font-bold">Category</th>
                  <th className="py-3.5 px-4 font-bold">Severity</th>
                  <th className="py-3.5 px-4 font-bold">Description</th>
                  <th className="py-3.5 px-4 font-bold">Suggested Correction</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 text-center font-bold">Remediation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60">
                {issues.map((issue) => (
                  <tr
                    key={issue.id}
                    className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-[14px] text-charcoal-900 dark:text-ivory">
                        {issue.employee_name || 'System Record'}
                      </p>
                      <span className="font-mono text-[12.5px] text-plum-900 dark:text-lime font-medium">
                        {issue.employee_id || `ID: ${issue.db_employee_id}`}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[13.5px] text-charcoal-800 dark:text-ivory-100">
                      {issue.category}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={issue.severity}>{issue.severity}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-[13px] text-muted leading-relaxed max-w-xs">
                      {issue.description}
                    </td>
                    <td className="py-3.5 px-4 text-[13px] text-charcoal-700 dark:text-ivory-200 font-medium max-w-xs">
                      {issue.suggested_correction || 'Review record details'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge variant={issue.status}>{issue.status}</Badge>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {issue.status !== 'Reviewed' && (
                          <button
                            onClick={() => handleResolveIssue(issue.id, 'Reviewed')}
                            className="px-2.5 py-1 rounded-lg text-[12px] font-mono font-semibold border border-lavender/40 text-lavender-dark dark:text-lavender hover:bg-lavender/10"
                            title="Mark as reviewed"
                          >
                            Mark Reviewed
                          </button>
                        )}
                        {issue.status !== 'Resolved' && (
                          <button
                            onClick={() => handleResolveIssue(issue.id, 'Resolved')}
                            className="px-2.5 py-1 rounded-lg text-[12px] font-mono font-semibold bg-teal text-plum-950 hover:bg-teal-dark"
                            title="Resolve defect"
                          >
                            Resolve
                          </button>
                        )}
                        {issue.status === 'Resolved' && (
                          <span className="text-[12.5px] font-mono text-teal flex items-center gap-1 font-semibold">
                            <Check className="w-4 h-4" /> Resolved
                          </span>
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
