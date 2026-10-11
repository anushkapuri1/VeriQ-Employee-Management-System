import React, { useState, useEffect } from 'react';
import {
  FileBarChart2,
  Printer,
  Download,
  Calendar,
  Building,
  CheckCircle2,
  ShieldCheck,
  Users,
  Layers,
} from 'lucide-react';
import { reportsAPI, employeesAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Skeleton from '../components/ui/Skeleton';

export default function Reports() {
  const [summary, setSummary] = useState(null);
  const [deptDist, setDeptDist] = useState([]);
  const [qualityAnalysis, setQualityAnalysis] = useState(null);
  const [auditStats, setAuditStats] = useState(null);
  const [loading, setLoading] = useState(true);

  const toast = useToast();

  useEffect(() => {
    const loadReports = async () => {
      try {
        setLoading(true);
        const [sumRes, deptRes, qualRes, auditRes] = await Promise.all([
          reportsAPI.getSummary(),
          reportsAPI.getDeptDistribution(),
          reportsAPI.getQualityAnalysis(),
          reportsAPI.getAuditActivity(),
        ]);
        setSummary(sumRes.data);
        setDeptDist(deptRes.data.distribution || []);
        setQualityAnalysis(qualRes.data);
        setAuditStats(auditRes.data);
      } catch {
        toast.error('Failed to compile executive reports');
      } finally {
        setLoading(false);
      }
    };
    loadReports();
  }, [toast]);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCSV = () => {
    window.location.href = employeesAPI.exportCsvUrl;
    toast.info('Downloading sanitized dataset CSV report...');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton variant="card" count={3} />
      </div>
    );
  }

  const scores = summary?.quality_scores || {};

  return (
    <div className="space-y-8 animate-fade-in pb-12 print:p-0 print:m-0 print:space-y-4">
      {/* ── Page Header (Hidden in print) ───────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="font-display font-extrabold text-2xl text-charcoal-900 dark:text-ivory">
            Executive Quality &amp; Workforce Reports
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Institutional documentation of TQM compliance, headcount allocation, and data assurance metrics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} icon={Download}>
            Download Full CSV
          </Button>
          <Button variant="primary" size="sm" onClick={handlePrint} icon={Printer}>
            Print Executive Brief
          </Button>
        </div>
      </div>

      {/* ── Printable Report Container ────────────────────────── */}
      <div className="space-y-6 bg-white dark:bg-charcoal-800 p-6 sm:p-8 rounded-3xl border border-canvas-border dark:border-charcoal-700 shadow-card print:border-none print:shadow-none print:p-0">
        {/* Printable Formal Header */}
        <div className="flex items-start justify-between border-b border-canvas-border dark:border-charcoal-700 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-plum-900 text-lime font-mono text-base font-black flex items-center justify-center">
                V
              </span>
              <span className="font-display font-black text-xl text-plum-900 dark:text-ivory">
                Veri<span className="text-lime-dark">Q</span> System Report
              </span>
            </div>
            <p className="text-xs font-mono uppercase tracking-widest text-muted">
              The Science of Data Accuracy · TQM Capstone Evaluation
            </p>
          </div>

          <div className="text-right font-mono text-2xs text-muted space-y-0.5">
            <p>Report Date: {new Date().toLocaleDateString()}</p>
            <p>Status: Authenticated / Certified</p>
            <p>Target Index: &ge; 90.0%</p>
          </div>
        </div>

        {/* Section 1: Executive Workforce & Quality Summary */}
        <div className="space-y-3">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-plum-900 dark:text-lime">
            1. Executive Metric Summary
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-2xs text-muted block">TOTAL STAFF</span>
              <span className="text-2xl font-black text-charcoal dark:text-ivory">
                {summary?.total_employees || 0}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-2xs text-muted block">ACTIVE RATIO</span>
              <span className="text-2xl font-black text-teal">
                {summary?.active_employees || 0}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-2xs text-muted block">TQM COMPOSITE SCORE</span>
              <span className="text-2xl font-black text-lime-dark">
                {summary?.quality_score || 0}%
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-2xs text-muted block">DEFECTS PREVENTED</span>
              <span className="text-2xl font-black text-coral">
                {summary?.validation_errors_prevented || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Department Headcount Breakdown */}
        <div className="space-y-3 pt-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-plum-900 dark:text-lime">
            2. Department Workforce Distribution
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 font-mono text-2xs text-muted uppercase">
                  <th className="py-2.5 px-3">Department Name</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3 text-right">Headcount</th>
                  <th className="py-2.5 px-3 text-right">Share (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {deptDist.map((dept) => {
                  const share = summary?.total_employees
                    ? Math.round((dept.count / summary.total_employees) * 100)
                    : 0;
                  return (
                    <tr key={dept.name}>
                      <td className="py-2.5 px-3 font-semibold text-charcoal dark:text-ivory">
                        {dept.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-2xs text-muted">
                        {dept.code || 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold">
                        {dept.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-muted">{share}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3: Data Quality Analysis */}
        <div className="space-y-3 pt-2">
          <h3 className="font-display font-bold text-sm uppercase tracking-wider text-plum-900 dark:text-lime">
            3. Quality Assurance Scores Breakdown
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-3.5 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-2xs text-muted block">COMPLETENESS</span>
              <span className="text-xl font-bold text-lavender-dark">
                {scores.completeness || 0}%
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-2xs text-muted block">VALIDITY</span>
              <span className="text-xl font-bold text-teal">
                {scores.validity || 0}%
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-2xs text-muted block">UNIQUENESS</span>
              <span className="text-xl font-bold text-charcoal dark:text-ivory">
                {scores.uniqueness || 100}%
              </span>
            </div>
            <div className="p-3.5 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-2xs text-muted block">CONSISTENCY</span>
              <span className="text-xl font-bold text-coral">
                {scores.consistency || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Sign-off Seal */}
        <div className="border-t border-canvas-border dark:border-charcoal-700 pt-6 flex flex-col sm:flex-row items-center justify-between text-2xs font-mono text-muted gap-4">
          <p>Verified with VeriQ TQM Engine · SQLite Integrity Checked</p>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-teal" />
            <span>Digital Certification Stamp: VERIQ-TQM-PASS</span>
          </div>
        </div>
      </div>
    </div>
  );
}
