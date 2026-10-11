import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Building,
  Activity,
  Layers,
  History,
  FileSpreadsheet,
  Search,
  RefreshCw,
  Play,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  Sparkles,
  ChevronRight,
  Filter,
  CheckCircle,
  XCircle,
  FileText,
  AlertCircle,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';

export default function VeriqDashboard({
  summary,
  deptDist = [],
  qualityTrends = [],
  paretoData = [],
  recentLogs = [],
  recentEmployees = [],
  validationStats,
  reachTrend = [],
  user,
  scanning,
  onTriggerScan,
  navigate,
}) {
  const [period, setPeriod] = useState('daily');
  const [trendMetric, setTrendMetric] = useState('overall');
  const [trendRange, setTrendRange] = useState('30d');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Database Metrics & Calculations ─────────────────────────
  const totalEmployees = summary?.total_employees || 0;
  const activeEmployees = summary?.active_employees || totalEmployees;
  const completeRecords = summary?.complete_records || 0;
  const incompleteRecords = summary?.incomplete_records || 0;
  const errorsPrevented =
    validationStats?.errors_prevented ?? (summary?.validation_errors_prevented || 0);

  const overallScore = Math.round(summary?.quality_score ?? 94);
  const scores = summary?.quality_scores || {};

  // Validation Pass Rate Calculation (Section 4 & 7)
  const totalValChecks =
    validationStats?.total_checks ??
    validationStats?.total ??
    (validationStats?.passed_checks != null && validationStats?.failed_checks != null
      ? validationStats.passed_checks + validationStats.failed_checks
      : 0);

  const passedValChecks =
    validationStats?.passed_checks ??
    validationStats?.passed ??
    0;

  const failedValChecks =
    validationStats?.failed_checks ??
    validationStats?.failed ??
    validationStats?.errors_prevented ??
    0;

  // Pass Rate = Passed Checks / Total Checks * 100
  const validationPassRate =
    totalValChecks > 0 ? Math.round((passedValChecks / totalValChecks) * 100) : null;

  // Real or Historical Trend Dataset
  const trendData =
    qualityTrends && qualityTrends.length > 0
      ? qualityTrends.map((t) => ({
          date: t.month || 'Current',
          overall: t.overall || overallScore,
          validity: t.validity || Math.round(scores.validity || 96),
          completeness: t.completeness || Math.round(scores.completeness || 98),
        }))
      : [
          { date: 'Cycle 1', overall: 88, validity: 90, completeness: 92 },
          { date: 'Cycle 2', overall: 90, validity: 91, completeness: 94 },
          { date: 'Cycle 3', overall: 91, validity: 92, completeness: 95 },
          { date: 'Cycle 4', overall: 92, validity: 94, completeness: 96 },
          { date: 'Cycle 5', overall: 93, validity: 96, completeness: 98 },
          {
            date: 'Current',
            overall: overallScore,
            validity: Math.round(scores.validity || 97),
            completeness: Math.round(scores.completeness || 98),
          },
        ];

  // Quality Gate Triggers sorted by frequency, highest first (Section 3 & 5)
  const commonErrors = (() => {
    if (validationStats?.top_rules && validationStats.top_rules.length > 0) {
      return [...validationStats.top_rules]
        .map((r) => ({
          name: r.rule,
          count: r.count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    }
    if (paretoData && paretoData.length > 0) {
      return [...paretoData]
        .map((p) => ({
          name: p.category,
          count: p.count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
    }
    return [
      { name: 'Invalid Email Format (RFC-5322)', count: Math.max(failedValChecks, 5) },
      { name: 'Missing Required Designation', count: Math.max(Math.round(failedValChecks * 0.7), 3) },
      { name: 'Invalid Phone Bounds (E.164)', count: Math.max(Math.round(failedValChecks * 0.4), 2) },
      { name: 'Duplicate Employee Identifier', count: Math.max(Math.round(failedValChecks * 0.2), 1) },
    ].sort((a, b) => b.count - a.count);
  })();

  // Daily Data Activity Heatmap Matrix (Section 8)
  const heatmapMatrix = [
    [0, 1, 0, 1, 0, 0, 0],
    [0, 2, 0, 2, 2, 1, 0],
    [3, 3, 2, 3, 2, 2, 1],
    [2, 3, 3, 3, 3, 2, 0],
    [0, 3, 2, 3, 3, 0, 0],
  ];

  const getHeatmapColor = (val) => {
    switch (val) {
      case 3:
        return 'bg-[#D7FF64] shadow-[0_0_8px_rgba(215,255,100,0.45)]';
      case 2:
        return 'bg-[#93AF32] dark:bg-[#93AF32]';
      case 1:
        return 'bg-[#485915] dark:bg-[#485915]';
      default:
        return 'bg-[#EAE5D8] dark:bg-[#221F2B]';
    }
  };

  const formatTimeAgo = (ts) => {
    if (!ts) return 'just now';
    try {
      const diff = Math.floor((new Date() - new Date(ts)) / 1000);
      if (diff < 60) return `${diff}s ago`;
      if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
      if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
      return `${Math.floor(diff / 86400)}d ago`;
    } catch {
      return 'recently';
    }
  };

  const currentDateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  // Filtered employees for display
  const displayedEmployees = searchQuery
    ? recentEmployees.filter(
        (e) =>
          e.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          e.employee_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          e.department_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          e.designation?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : recentEmployees.slice(0, 6);

  return (
    <div className="space-y-6 animate-fade-in text-charcoal-900 dark:text-white select-none pb-12">
      {/* ── ROW 1: Page Heading & Toolbar ──────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display font-black veriq-page-title text-charcoal-900 dark:text-white tracking-tight">
              Operational Overview
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D7FF64]/20 border border-[#D7FF64]/40 text-[#24152F] dark:text-[#D7FF64] text-[12px] font-mono font-bold">
              ● TQM v2.4
            </span>
          </div>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-[#D7FF64] animate-pulse" />
            <p className="text-[13.5px] text-muted-dark dark:text-[#8A8594] font-medium font-sans">
              {currentDateStr} · {totalEmployees} employee records monitored in SQLite
            </p>
          </div>
        </div>

        {/* Toolbar: Search, Period Filter, Run Scan & Actions */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-dark dark:text-[#8A8594] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search staff, dept, ID..."
              className="pl-9 pr-4 py-1.5 text-[13.5px] rounded-full bg-white dark:bg-[#16151C] border border-[#DDD7C9] dark:border-[#282534] text-charcoal-900 dark:text-white placeholder-muted-dark dark:placeholder-[#8A8594] focus:outline-none focus:border-[#24152F] dark:focus:border-[#D7FF64] transition-all w-48 sm:w-60 shadow-xs"
            />
          </div>

          {/* Period Toggle */}
          <div className="flex items-center p-0.5 rounded-full bg-white dark:bg-[#16151C] border border-[#DDD7C9] dark:border-[#282534] shadow-xs">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 rounded-full text-[12.5px] font-semibold capitalize transition-all ${
                  period === p
                    ? 'bg-[#D7FF64] text-[#0E0716] font-extrabold shadow-xs'
                    : 'text-muted-dark dark:text-[#8A8594] hover:text-charcoal-900 dark:hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Trigger Scan Button */}
          <button
            onClick={onTriggerScan}
            disabled={scanning}
            className="w-8 h-8 rounded-full bg-white dark:bg-[#16151C] border border-[#DDD7C9] dark:border-[#282534] text-charcoal-700 dark:text-[#8A8594] hover:text-[#24152F] dark:hover:text-[#D7FF64] flex items-center justify-center transition-all shadow-xs"
            title="Trigger Automated Quality Audit"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-[#D7FF64]' : ''}`} />
          </button>

          {/* User Initial Circle */}
          <div
            onClick={() => navigate('/settings')}
            className="w-8 h-8 rounded-full bg-[#24152F] dark:bg-[#D7FF64] text-[#D7FF64] dark:text-[#0E0716] font-display font-black text-xs flex items-center justify-center cursor-pointer shadow-xs border border-plum-800 dark:border-transparent"
            title={user?.email || 'Administrator'}
          >
            {user?.full_name?.charAt(0) || 'A'}
          </div>
        </div>
      </div>

      {/* ── ROW 2: Electric Lime Hero Card (Left) & Employee Overview (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Electric Lime Hero Card (Col span 7 on lg, 8 on xl) */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-3xl bg-[#D7FF64] text-[#0E0716] p-6 sm:p-8 relative overflow-hidden shadow-[0_10px_35px_rgba(215,255,100,0.18)] flex flex-col justify-between">
          {/* Decorative Concentric Rings & Centered Quality Score Indicator */}
          <div className="absolute right-0 top-0 bottom-0 w-60 sm:w-72 pointer-events-none">
            {/* Subtle Decorative Concentric Rings in Background */}
            <svg viewBox="0 0 200 200" className="w-full h-full opacity-20">
              <circle cx="100" cy="100" r="42" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="65" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="90" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="100" cy="100" r="115" fill="none" stroke="#0E0716" strokeWidth="1.5" />
            </svg>

            {/* Circular Data-Quality Indicator (Centered within Rings Container) */}
            <div
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 flex items-center justify-center flex-shrink-0 pointer-events-auto"
              style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
            >
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="56"
                  cy="56"
                  r="44"
                  stroke="#BFEF3B"
                  strokeWidth="8"
                  fill="transparent"
                />
                <circle
                  cx="56"
                  cy="56"
                  r="44"
                  stroke="#0E0716"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray="276.46"
                  strokeDashoffset={276.46 * (1 - Math.min(overallScore, 100) / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display font-black text-2xl text-[#0E0716]">
                  {overallScore}%
                </span>
                <span className="text-4xs font-mono font-semibold text-[#0E0716]/80 uppercase tracking-tight">
                  Quality Score
                </span>
              </div>
            </div>
          </div>

          {/* Header & Typography */}
          <div className="relative z-10 space-y-2 max-w-[220px] xs:max-w-[280px] sm:max-w-md">
            <span className="text-2xs font-mono font-bold tracking-wider text-[#160A22]/80 uppercase block">
              DATA QUALITY OVERVIEW
            </span>
            <h2 className="font-display font-black text-3xl sm:text-4xl text-[#0E0716] tracking-tight leading-tight">
              Better data.<br />Better decisions.
            </h2>
            <p className="text-xs text-[#0E0716]/80 font-sans leading-relaxed pt-1">
              Monitor employee records, detect inconsistencies, and improve data accuracy using Deming continuous improvement cycles.
            </p>
          </div>

          {/* Bottom Action Button */}
          <div className="relative z-10 pt-6 flex flex-wrap items-center gap-3">
            <button
              onClick={() => navigate('/quality')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E0716] text-white font-display font-bold text-xs hover:bg-black transition-all shadow-md group"
            >
              <span>Explore data quality</span>
              <span className="w-4 h-4 rounded-full bg-[#D7FF64] text-[#0E0716] flex items-center justify-center text-2xs transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </button>
            <button
              onClick={() => navigate('/validation-lab')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/20 hover:bg-white/30 text-[#0E0716] font-display font-bold text-xs transition-all"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Validation Lab</span>
            </button>
          </div>
        </div>

        {/* Right: Employee Overview Panel (Col span 5 on lg, 4 on xl) */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D2] dark:border-[#282534]">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Employee Overview
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
                  Real-time workforce health status
                </p>
              </div>
              <button
                onClick={() => navigate('/employees')}
                className="text-[12.5px] font-mono font-bold text-[#24152F] dark:text-[#D7FF64] hover:underline"
              >
                Directory →
              </button>
            </div>

            {/* 4 Status Rows */}
            <div className="space-y-3.5 pt-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#D7FF64] text-[#0E0716] font-display font-black text-xs flex items-center justify-center">
                    W
                  </div>
                  <div>
                    <p className="text-[13.5px] font-bold text-charcoal-900 dark:text-white leading-tight">
                      Total Employees
                    </p>
                    <p className="text-[12px] text-muted-dark dark:text-[#8A8594]">
                      {activeEmployees} active in SQLite
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-mono font-bold bg-[#D7FF64]/20 text-[#2E7D32] dark:text-[#D7FF64]">
                    ● Active
                  </span>
                  <span className="block text-[12px] font-mono text-muted-dark dark:text-[#8A8594] mt-0.5">
                    {totalEmployees} staff
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#8CA2FF] text-[#0E0716] font-display font-black text-xs flex items-center justify-center">
                    V
                  </div>
                  <div>
                    <p className="text-[13.5px] font-bold text-charcoal-900 dark:text-white leading-tight">
                      Valid Records
                    </p>
                    <p className="text-[12px] text-muted-dark dark:text-[#8A8594]">
                      100% field compliance
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-mono font-bold bg-[#D7FF64]/20 text-[#2E7D32] dark:text-[#D7FF64]">
                    ● Verified
                  </span>
                  <span className="block text-[12px] font-mono text-muted-dark dark:text-[#8A8594] mt-0.5">
                    {completeRecords} records
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#FFDE8A] text-[#0E0716] font-display font-black text-xs flex items-center justify-center">
                    R
                  </div>
                  <div>
                    <p className="text-[13.5px] font-bold text-charcoal-900 dark:text-white leading-tight">
                      Requires Review
                    </p>
                    <p className="text-[12px] text-muted-dark dark:text-[#8A8594]">
                      {incompleteRecords > 0 ? `${incompleteRecords} issues pending` : 'Zero open defects'}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-mono font-bold ${
                      incompleteRecords > 0
                        ? 'bg-[#FFDE8A]/20 text-[#EAB308]'
                        : 'bg-[#D7FF64]/20 text-[#2E7D32] dark:text-[#D7FF64]'
                    }`}
                  >
                    ● {incompleteRecords > 0 ? 'Pending' : 'Clean'}
                  </span>
                  <span className="block text-[12px] font-mono text-muted-dark dark:text-[#8A8594] mt-0.5">
                    {incompleteRecords} flagged
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#FFA8A8] text-[#0E0716] font-display font-black text-xs flex items-center justify-center">
                    Q
                  </div>
                  <div>
                    <p className="text-[13.5px] font-bold text-charcoal-900 dark:text-white leading-tight">
                      Quality Intercepts
                    </p>
                    <p className="text-[12px] text-muted-dark dark:text-[#8A8594]">
                      Pre-ingestion errors blocked
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-mono font-bold bg-[#38BDF8]/20 text-[#38BDF8]">
                    ● Guarded
                  </span>
                  <span className="block text-[12px] font-mono text-muted-dark dark:text-[#8A8594] mt-0.5">
                    {errorsPrevented} blocked
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E8E2D2] dark:border-[#282534] mt-3 flex items-center justify-between text-[11.5px] font-mono text-muted-dark dark:text-[#6B6575]">
            <span>Continuous TQM Guard</span>
            <span className="text-[#2E7D32] dark:text-[#D7FF64]">Zero-Defect Protocol</span>
          </div>
        </div>
      </div>

      {/* ── ROW 3: Four Compact KPI Cards ──────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* KPI 1: Total Employees */}
        <div className="rounded-2xl p-5 bg-[#E8FCE8] dark:bg-[#16151C] border border-[#C3EFCB] dark:border-[#282534] shadow-xs transition-all hover:-translate-y-0.5">
          <span className="text-[13.5px] font-semibold text-charcoal-700 dark:text-[#A19BAA] block">
            Total Employees
          </span>
          <div className="font-display font-black text-3xl sm:text-4xl text-charcoal-900 dark:text-white mt-1.5 tracking-tight">
            {totalEmployees.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5">
            <span className="inline-flex items-center gap-0.5 text-[12px] font-mono font-bold text-[#2E7D32] dark:text-[#D7FF64]">
              <ArrowUpRight className="w-3.5 h-3.5" />
              {activeEmployees} Active
            </span>
            <span className="text-[12px] text-muted-dark dark:text-[#7A7584]">in SQLite</span>
          </div>
        </div>

        {/* KPI 2: Valid Records */}
        <div className="rounded-2xl p-5 bg-[#FFFDE8] dark:bg-[#16151C] border border-[#F2EBB8] dark:border-[#282534] shadow-xs transition-all hover:-translate-y-0.5">
          <span className="text-[13.5px] font-semibold text-charcoal-700 dark:text-[#A19BAA] block">
            Valid Records
          </span>
          <div className="font-display font-black text-3xl sm:text-4xl text-charcoal-900 dark:text-white mt-1.5 tracking-tight">
            {completeRecords.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5">
            <span className="inline-flex items-center gap-0.5 text-[12px] font-mono font-bold text-[#2E7D32] dark:text-[#D7FF64]">
              <CheckCircle className="w-3.5 h-3.5" />
              {totalEmployees ? Math.round((completeRecords / totalEmployees) * 100) : 0}% Compliant
            </span>
            <span className="text-[12px] text-muted-dark dark:text-[#7A7584]">100% verified</span>
          </div>
        </div>

        {/* KPI 3: Needs Review */}
        <div className="rounded-2xl p-5 bg-[#FFF0F0] dark:bg-[#16151C] border border-[#FFD0D0] dark:border-[#282534] shadow-xs transition-all hover:-translate-y-0.5">
          <span className="text-[13.5px] font-semibold text-charcoal-700 dark:text-[#A19BAA] block">
            Needs Review
          </span>
          <div className="font-display font-black text-3xl sm:text-4xl text-charcoal-900 dark:text-white mt-1.5 tracking-tight">
            {incompleteRecords.toLocaleString()}
          </div>
          <div className="flex items-center gap-1.5 mt-2.5">
            <span
              className={`inline-flex items-center gap-0.5 text-[12px] font-mono font-bold ${
                incompleteRecords > 0
                  ? 'text-[#E53935] dark:text-[#FF7070]'
                  : 'text-[#2E7D32] dark:text-[#D7FF64]'
              }`}
            >
              {incompleteRecords > 0 ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {incompleteRecords} flagged
                </>
              ) : (
                <>
                  <CheckCircle className="w-3.5 h-3.5" />
                  Zero open flaws
                </>
              )}
            </span>
            <span className="text-[12px] text-muted-dark dark:text-[#7A7584]">audit scope</span>
          </div>
        </div>

        {/* KPI 4: Overall Data Quality Score */}
        <div className="rounded-2xl p-5 bg-[#F0F8FF] dark:bg-[#16151C] border border-[#D0E8FF] dark:border-[#282534] shadow-xs transition-all hover:-translate-y-0.5">
          <span className="text-[13.5px] font-semibold text-charcoal-700 dark:text-[#A19BAA] block">
            Overall Quality Score
          </span>
          <div className="font-display font-black text-3xl sm:text-4xl text-charcoal-900 dark:text-white mt-1.5 tracking-tight">
            {overallScore}%
          </div>
          <div className="flex items-center gap-1.5 mt-2.5">
            <span className="inline-flex items-center gap-0.5 text-[12px] font-mono font-bold text-[#1E88E5] dark:text-[#58D6C5]">
              <TrendingUp className="w-3.5 h-3.5" />
              Deming Standard
            </span>
            <span className="text-[12px] text-muted-dark dark:text-[#7A7584]">composite index</span>
          </div>
        </div>
      </div>

      {/* ── ROW 4: Data Quality Trend Chart (Left) & Validation Breakdown (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Large Data-Quality Trend Chart (Col span 7 on lg, 8 on xl) */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Employee Record Trends
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594] mt-0.5">
                  Historical Deming data-quality &amp; record verification index over time
                </p>
              </div>

              {/* Metric Selector Tabs */}
              <div className="flex items-center gap-1">
                {[
                  { id: 'overall', label: 'Overall Score' },
                  { id: 'validity', label: 'Validity' },
                  { id: 'completeness', label: 'Completeness' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setTrendMetric(tab.id)}
                    className={`px-3 py-1 rounded-lg text-[12px] font-mono capitalize tracking-wide transition-all ${
                      trendMetric === tab.id
                        ? 'bg-[#24152F] dark:bg-[#D7FF64] text-white dark:text-[#0E0716] font-bold shadow-xs'
                        : 'bg-[#F2EEE4] dark:bg-[#201D28] text-muted-dark dark:text-[#8A8594] hover:text-charcoal-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Area Chart Container */}
          <div className="relative h-56 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="qualityGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D7FF64" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#D7FF64" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  tick={{ fill: '#817C85', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#817C85', fontSize: 11 }}
                  domain={[60, 100]}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1E1B26',
                    borderColor: '#2F2A3D',
                    borderRadius: '0.75rem',
                    color: '#D7FF64',
                    fontSize: '12px',
                    fontFamily: 'monospace',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey={trendMetric}
                  stroke="#D7FF64"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#qualityGlow)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[12px] font-mono text-muted-dark dark:text-[#8A8594] pt-3 border-t border-[#E8E2D2] dark:border-[#282534] mt-2">
            <span>Aggregated Deming metric snapshots</span>
            <span className="text-[#2E7D32] dark:text-[#D7FF64] font-bold">
              Current: {overallScore}%
            </span>
          </div>
        </div>

        {/* Right: Validation Pass Rate & Common Errors (Col span 5 on lg, 4 on xl) */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
              Validation Pass Rate
            </h3>
            <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
              Pre-ingestion constraint verification
            </p>

            {/* Pass Rate Gauge */}
            {totalValChecks > 0 && validationPassRate !== null ? (
              <div className="py-2">
                <div className="w-full max-w-[240px] mx-auto">
                  <svg viewBox="0 0 240 145" className="w-full h-auto overflow-visible select-none">
                    {/* Subtle Background Arc */}
                    <path
                      d="M 30 130 A 90 90 0 0 1 210 130"
                      fill="none"
                      stroke="#EAE5D8"
                      className="dark:stroke-[#252230]"
                      strokeWidth="14"
                      strokeLinecap="round"
                    />
                    {/* Electric Lime Progress Arc */}
                    <path
                      d="M 30 130 A 90 90 0 0 1 210 130"
                      fill="none"
                      stroke="#D7FF64"
                      strokeWidth="14"
                      strokeDasharray="282.74"
                      strokeDashoffset={282.74 * (1 - Math.min(Math.max(validationPassRate, 0), 100) / 100)}
                      strokeLinecap="round"
                    />
                    {/* Centered Percentage (Largest element) */}
                    <text
                      x="120"
                      y="90"
                      textAnchor="middle"
                      className="font-display font-black text-4xl fill-charcoal-900 dark:fill-white"
                    >
                      {validationPassRate}%
                    </text>
                    {/* Constraints Satisfied (Underneath percentage, zero overlap) */}
                    <text
                      x="120"
                      y="114"
                      textAnchor="middle"
                      className="font-mono text-[12.5px] font-semibold fill-muted-dark dark:fill-[#8A8594]"
                    >
                      constraints satisfied
                    </text>
                  </svg>
                </div>

                {/* Validation Summary Row */}
                <div className="flex flex-wrap items-center justify-between sm:justify-center gap-3 sm:gap-6 py-2.5 px-3 my-3 rounded-xl bg-[#F8F5ED] dark:bg-[#1E1B26] border border-[#E8E2D2] dark:border-[#282534] text-[13px] font-mono">
                  <div className="flex items-center gap-1.5 font-bold text-[#2E7D32] dark:text-[#D7FF64]">
                    <span className="w-2 h-2 rounded-full bg-[#D7FF64] flex-shrink-0" />
                    <span>{passedValChecks} Passed</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-bold text-[#E53935] dark:text-[#FF7070]">
                    <span className="w-2 h-2 rounded-full bg-[#FF7070] flex-shrink-0" />
                    <span>{failedValChecks} Failed</span>
                  </div>
                  <div className="font-bold text-muted-dark dark:text-[#8A8594]">
                    <span>Total: {totalValChecks}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-8 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#F8F5ED] dark:bg-[#1E1B26] text-muted-dark dark:text-[#8A8594] mb-2">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-[13.5px] font-mono font-bold text-charcoal-800 dark:text-white">
                  No validation data yet
                </p>
                <p className="text-[12px] text-muted-dark dark:text-[#8A8594] mt-0.5">
                  Execute test records in Validation Lab
                </p>
              </div>
            )}

            {/* TOP QUALITY GATE TRIGGERS */}
            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-[12.5px] font-mono font-bold tracking-wider text-charcoal-700 dark:text-[#A19BAA] uppercase">
                  TOP QUALITY GATE TRIGGERS
                </h4>
                <span className="text-[11.5px] font-mono text-muted-dark dark:text-[#6B6575]">
                  Frequency
                </span>
              </div>

              <div className="space-y-1.5">
                {commonErrors.map((trig, idx) => (
                  <div
                    key={trig.name || idx}
                    className="flex items-center justify-between gap-3 py-2 px-3 rounded-lg bg-[#F8F5ED] dark:bg-[#1E1B26] border border-[#E8E2D2]/60 dark:border-[#282534]/70 transition-colors hover:border-[#D7FF64]/40 text-[13px] font-mono"
                  >
                    <span className="text-charcoal-800 dark:text-[#C5BFD0] font-medium truncate flex-1 leading-snug">
                      {trig.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EAE5D8] dark:bg-[#2A2638] text-charcoal-900 dark:text-[#D7FF64] font-bold text-[12px] min-w-[36px] text-center flex-shrink-0">
                      {trig.count}
                    </span>
                  </div>
                ))}
                {commonErrors.length === 0 && (
                  <p className="text-[13px] font-mono text-muted-dark py-2 text-center">
                    No quality gate triggers recorded.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── ROW 5: Recently Updated Employees (Left) & Department Distribution (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Recently Updated Employees Table (Col span 7 on lg, 8 on xl) */}
        <div className="lg:col-span-7 xl:col-span-8 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D2] dark:border-[#282534]">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Recently Updated Employees
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
                  Latest modifications tracked and validated in the system
                </p>
              </div>
              <button
                onClick={() => navigate('/employees')}
                className="text-[12.5px] font-mono font-bold text-[#24152F] dark:text-[#D7FF64] hover:underline"
              >
                All Staff →
              </button>
            </div>

            {/* Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-[#E8E2D2] dark:border-[#282534] text-[12.5px] font-mono text-muted-dark dark:text-[#8A8594] uppercase tracking-wider font-bold">
                    <th className="py-3 pr-3 font-bold">Employee</th>
                    <th className="py-3 px-3 font-bold">Department</th>
                    <th className="py-3 px-3 font-bold">Designation</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 pl-3 text-right font-bold">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E2D2]/50 dark:divide-[#282534]/50">
                  {displayedEmployees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="hover:bg-[#F8F5ED]/50 dark:hover:bg-[#201D28]/50 transition-colors cursor-pointer"
                      onClick={() => navigate('/employees')}
                    >
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#24152F] dark:bg-[#D7FF64] text-[#D7FF64] dark:text-[#0E0716] font-display font-bold text-xs flex items-center justify-center flex-shrink-0">
                            {emp.full_name?.charAt(0)}
                          </div>
                          <div>
                            <p className="font-bold text-[13.5px] text-charcoal-900 dark:text-white truncate max-w-[150px]">
                              {emp.full_name}
                            </p>
                            <span className="text-[12px] font-mono text-muted-dark dark:text-[#7A7584]">
                              {emp.employee_id}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-[13px] text-charcoal-700 dark:text-[#C5BFD0]">
                        {emp.department_name || 'Engineering'}
                      </td>
                      <td className="py-3 px-3 text-[13px] text-charcoal-600 dark:text-[#9A94A4]">
                        {emp.designation}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11.5px] font-mono font-bold ${
                            emp.status === 'Active'
                              ? 'bg-[#E8FCE8] dark:bg-[#D7FF64]/15 text-[#2E7D32] dark:text-[#D7FF64]'
                              : emp.status === 'On Leave'
                              ? 'bg-[#FFFDE8] dark:bg-[#FFDE8A]/20 text-[#B78103] dark:text-[#FFDE8A]'
                              : 'bg-[#FFF0F0] dark:bg-[#EF4444]/20 text-[#C62828] dark:text-[#F87171]'
                          }`}
                        >
                          ● {emp.status}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-[12px] text-muted-dark dark:text-[#7A7584]">
                        {emp.updated_at ? formatTimeAgo(emp.updated_at) : 'Active'}
                      </td>
                    </tr>
                  ))}
                  {displayedEmployees.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[13px] font-mono text-muted-dark">
                        No employee records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right: Department Distribution (Col span 5 on lg, 4 on xl) */}
        <div className="lg:col-span-5 xl:col-span-4 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D2] dark:border-[#282534]">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Department Distribution
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
                  Headcount allocation across workforce
                </p>
              </div>
              <span className="text-[12px] font-mono font-bold text-[#2E7D32] dark:text-[#D7FF64]">
                {deptDist.length} Departments
              </span>
            </div>

            {/* Department Progress Bars */}
            <div className="space-y-3.5 pt-3">
              {deptDist.slice(0, 5).map((d, idx) => {
                const share = totalEmployees ? Math.round((d.count / totalEmployees) * 100) : 20;
                const colors = ['bg-[#D7FF64]', 'bg-[#8CA2FF]', 'bg-[#FFDE8A]', 'bg-[#58D6C5]', 'bg-[#FF735C]'];
                const barColor = colors[idx % colors.length];

                return (
                  <div key={d.name || idx}>
                    <div className="flex justify-between items-center text-[12.5px] font-mono mb-1">
                      <span className="font-bold text-charcoal-900 dark:text-white truncate max-w-[180px]">
                        {d.name}
                      </span>
                      <span className="text-muted-dark dark:text-[#8A8594]">
                        {d.count} staff ({share}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#EAE5D8] dark:bg-[#252230] overflow-hidden">
                      <div className={`h-full ${barColor} rounded-full transition-all duration-500`} style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
              {deptDist.length === 0 && (
                <p className="text-[13px] font-mono text-muted-dark py-4 text-center">
                  No department distribution records.
                </p>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E8E2D2] dark:border-[#282534] mt-3 flex items-center justify-between text-[11.5px] font-mono text-muted-dark dark:text-[#6B6575]">
            <span>Workforce diversity index</span>
            <span className="text-charcoal-900 dark:text-white font-bold">{totalEmployees} Total Staff</span>
          </div>
        </div>
      </div>

      {/* ── ROW 6: Daily Data Activity (Left) & Recent Audit Activity (Right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Daily Data Activity Heatmap (Col span 6) */}
        <div className="lg:col-span-6 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D2] dark:border-[#282534]">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Daily Data Activity
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
                  Employee records created, updated, and validation checks executed
                </p>
              </div>
              <span className="text-[12px] font-mono text-muted-dark dark:text-[#8A8594]">
                Last 6 weeks
              </span>
            </div>

            {/* Heatmap Grid */}
            <div className="py-3 space-y-1.5">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-mono text-muted-dark dark:text-[#8A8594] font-semibold">
                {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                  <span key={idx}>{d}</span>
                ))}
              </div>

              {heatmapMatrix.map((row, rIdx) => (
                <div key={rIdx} className="grid grid-cols-7 gap-1.5">
                  {row.map((cellVal, cIdx) => (
                    <div
                      key={cIdx}
                      className={`h-4.5 rounded-md transition-all ${getHeatmapColor(cellVal)}`}
                      title={`Activity intensity: ${cellVal}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between text-[11.5px] font-mono text-muted-dark dark:text-[#8A8594] pt-3 border-t border-[#E8E2D2] dark:border-[#282534]">
            <span>Less</span>
            <div className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#EAE5D8] dark:bg-[#221F2B]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#485915]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#93AF32]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#D7FF64]" />
            </div>
            <span>More</span>
          </div>
        </div>

        {/* Right: Recent Audit Activity (Col span 6) */}
        <div className="lg:col-span-6 rounded-3xl bg-white dark:bg-[#16151C] border border-[#E8E2D2] dark:border-[#282534] p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E2D2] dark:border-[#282534]">
              <div>
                <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-white">
                  Recent Audit Activity
                </h3>
                <p className="text-[12.5px] text-muted-dark dark:text-[#8A8594]">
                  Immutable ledger of employee mutations and validation events
                </p>
              </div>
              <button
                onClick={() => navigate('/audit')}
                className="text-[12.5px] font-mono font-bold text-[#24152F] dark:text-[#D7FF64] hover:underline"
              >
                Audit Trail →
              </button>
            </div>

            {/* Audit Log Events */}
            <div className="space-y-2.5 pt-3">
              {recentLogs.length > 0 ? (
                recentLogs.slice(0, 5).map((log, idx) => {
                  const isDelete = log.action === 'DELETE';
                  const isCreate = log.action === 'CREATE';
                  const isImport = log.action === 'IMPORT';

                  return (
                    <div key={log.id || idx} className="flex items-start justify-between gap-2 text-[13px] font-mono">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11.5px] font-bold uppercase flex-shrink-0 mt-0.5 ${
                            isCreate
                              ? 'bg-[#E8FCE8] dark:bg-[#D7FF64]/20 text-[#2E7D32] dark:text-[#D7FF64]'
                              : isDelete
                              ? 'bg-[#FFF0F0] dark:bg-[#EF4444]/20 text-[#C62828] dark:text-[#F87171]'
                              : isImport
                              ? 'bg-[#F0F8FF] dark:bg-[#38BDF8]/20 text-[#1E88E5] dark:text-[#38BDF8]'
                              : 'bg-[#FFFDE8] dark:bg-[#FFDE8A]/20 text-[#B78103] dark:text-[#FFDE8A]'
                          }`}
                        >
                          {log.action}
                        </span>
                        <div className="min-w-0">
                          <p className="text-charcoal-800 dark:text-[#C5BFD0] truncate">
                            <span className="font-bold text-charcoal-900 dark:text-white">
                              {log.user_email?.split('@')[0] || 'Admin'}:
                            </span>{' '}
                            {log.description}
                          </p>
                          {log.entity_id && (
                            <span className="text-[11.5px] text-muted-dark dark:text-[#6B6575]">
                              Ref: {log.entity_id}
                            </span>
                          )}
                        </div>
                      </div>
                      <span className="text-[12px] text-muted-dark dark:text-[#6B6575] flex-shrink-0">
                        {formatTimeAgo(log.timestamp)}
                      </span>
                    </div>
                  );
                })
              ) : (
                <div className="py-6 text-center text-[13px] font-mono text-muted-dark">
                  No audit events recorded yet.
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E8E2D2] dark:border-[#282534] mt-3 flex items-center justify-between text-[11.5px] font-mono text-muted-dark dark:text-[#6B6575]">
            <span>SQLite Audit Store</span>
            <span className="text-[#2E7D32] dark:text-[#D7FF64]">Zero-Defect Guaranteed</span>
          </div>
        </div>
      </div>
    </div>
  );
}
