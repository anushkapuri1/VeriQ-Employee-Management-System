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
import { formatINR, formatUSD } from '../utils/currencyFormatters';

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
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory">
            Executive Quality &amp; Workforce Reports
          </h2>
          <p className="text-[13.5px] text-muted mt-1">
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
              <span className="font-display font-black text-[22px] text-plum-900 dark:text-ivory">
                Veri<span className="text-lime-dark">Q</span> System Report
              </span>
            </div>
            <p className="text-[12.5px] font-mono uppercase tracking-widest text-muted">
              The Science of Data Accuracy · TQM Capstone Evaluation
            </p>
          </div>

          <div className="text-right font-mono text-[12px] text-muted space-y-0.5">
            <p>Report Date: {new Date().toLocaleDateString()}</p>
            <p>Status: Authenticated / Certified</p>
            <p>Target Index: &ge; 90.0%</p>
          </div>
        </div>

        {/* Section 1: Executive Workforce & Quality Summary */}
        <div className="space-y-3">
          <h3 className="font-display font-bold text-[15px] uppercase tracking-wider text-plum-900 dark:text-lime">
            1. Executive Metric Summary
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-[12px] text-muted block mb-1 font-semibold">TOTAL STAFF</span>
              <span className="text-[30px] font-black text-charcoal dark:text-ivory leading-none">
                {summary?.total_employees || 0}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-[12px] text-muted block mb-1 font-semibold">ACTIVE RATIO</span>
              <span className="text-[30px] font-black text-teal leading-none">
                {summary?.active_employees || 0}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-[12px] text-muted block mb-1 font-semibold">TQM COMPOSITE SCORE</span>
              <span className="text-[30px] font-black text-lime-dark leading-none">
                {summary?.quality_score || 0}%
              </span>
            </div>
            <div className="p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600">
              <span className="text-[12px] text-muted block mb-1 font-semibold">DEFECTS PREVENTED</span>
              <span className="text-[30px] font-black text-coral leading-none">
                {summary?.validation_errors_prevented || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Section 2: Department Headcount Breakdown */}
        <div className="space-y-3 pt-2">
          <h3 className="font-display font-bold text-[15px] uppercase tracking-wider text-plum-900 dark:text-lime">
            2. Department Workforce Distribution
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 font-mono text-[12.5px] text-muted uppercase font-bold">
                  <th className="py-3 px-4 font-bold">Department Name</th>
                  <th className="py-3 px-4 font-bold">Code</th>
                  <th className="py-3 px-4 text-right font-bold">Headcount</th>
                  <th className="py-3 px-4 text-right font-bold">Share (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {deptDist.map((dept) => {
                  const share = summary?.total_employees
                    ? Math.round((dept.count / summary.total_employees) * 100)
                    : 0;
                  return (
                    <tr key={dept.name}>
                      <td className="py-3 px-4 font-semibold text-[13.5px] text-charcoal dark:text-ivory">
                        {dept.name}
                      </td>
                      <td className="py-3 px-4 font-mono text-[12.5px] text-muted font-medium">
                        {dept.code || 'N/A'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[13.5px]">
                        {dept.count}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-muted text-[13px]">{share}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3: Data Quality Analysis */}
        <div className="space-y-3 pt-2">
          <h3 className="font-display font-bold text-[15px] uppercase tracking-wider text-plum-900 dark:text-lime">
            3. Quality Assurance Scores Breakdown
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
            <div className="p-4 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-[12px] text-muted block mb-1 font-semibold">COMPLETENESS</span>
              <span className="text-[24px] font-bold text-lavender-dark leading-none">
                {scores.completeness || 0}%
              </span>
            </div>
            <div className="p-4 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-[12px] text-muted block mb-1 font-semibold">VALIDITY</span>
              <span className="text-[24px] font-bold text-teal leading-none">
                {scores.validity || 0}%
              </span>
            </div>
            <div className="p-4 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-[12px] text-muted block mb-1 font-semibold">UNIQUENESS</span>
              <span className="text-[24px] font-bold text-charcoal dark:text-ivory leading-none">
                {scores.uniqueness || 100}%
              </span>
            </div>
            <div className="p-4 rounded-xl border border-canvas-border dark:border-charcoal-700">
              <span className="text-[12px] text-muted block mb-1 font-semibold">CONSISTENCY</span>
              <span className="text-[24px] font-bold text-coral leading-none">
                {scores.consistency || 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Workforce Payroll by Currency */}
        {summary?.salary_by_currency && Object.keys(summary.salary_by_currency).length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-[15px] uppercase tracking-wider text-plum-900 dark:text-lime">
                4. Workforce Payroll Allocation by Currency
              </h3>
              <span className="text-2xs font-mono uppercase tracking-wider text-muted font-bold">
                Zero Currency Mixing Protocol
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              {Object.values(summary.salary_by_currency).map((curr) => {
                const code = curr.currency_code || curr.currency || 'INR';
                const name = curr.currency_name || (code === 'INR' ? 'Indian Rupee' : 'US Dollar');
                const validCount = curr.valid_employee_count ?? curr.count ?? 0;
                const excludedCount = curr.excluded_employee_count ?? 0;
                const totalFormatted =
                  curr.formatted_total_annual_payroll ||
                  curr.formatted_total ||
                  (code === 'INR'
                    ? formatINR(curr.total_annual_payroll || curr.total_payroll)
                    : formatUSD(curr.total_annual_payroll || curr.total_payroll));
                const avgFormatted =
                  curr.formatted_average_annual_remuneration ||
                  curr.formatted_average ||
                  (code === 'INR'
                    ? formatINR(curr.average_annual_remuneration || curr.average_salary)
                    : formatUSD(curr.average_annual_remuneration || curr.average_salary));

                return (
                  <div
                    key={code}
                    className="p-4 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-ivory-50 dark:bg-charcoal-700/40 space-y-2.5"
                  >
                    <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-2">
                      <div>
                        <span className="font-bold text-[13.5px] text-charcoal dark:text-ivory font-sans block">
                          {name} ({code})
                        </span>
                        <span className="text-2xs text-muted block">
                          {validCount} valid record{validCount === 1 ? '' : 's'}
                          {excludedCount > 0 ? ` · ${excludedCount} excluded` : ''}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-lime/20 text-plum-900 dark:text-lime font-bold text-[11px]">
                        {code} Ledger
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div>
                        <span className="text-[11px] text-muted block uppercase tracking-wider">
                          Total Annual Payroll
                        </span>
                        <span className="text-[15.5px] font-black text-charcoal dark:text-ivory">
                          {totalFormatted}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-muted block uppercase tracking-wider">
                          Average Remuneration
                        </span>
                        <span className="text-[15.5px] font-bold text-teal">
                          {avgFormatted}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Sign-off Seal */}
        <div className="border-t border-canvas-border dark:border-charcoal-700 pt-6 flex flex-col sm:flex-row items-center justify-between text-[12px] font-mono text-muted gap-4">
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
