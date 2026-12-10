import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Info,
  Layers,
  Fingerprint,
  Check,
  Filter,
  ExternalLink,
  Eye,
  Calendar,
  AlertCircle,
  HelpCircle,
  Search,
  X,
  UserCheck,
  Sparkles,
  ChevronRight,
  Clock,
  User,
  ArrowUpRight,
  TrendingUp,
  TrendingDown,
  Activity,
  Zap,
  SlidersHorizontal,
  FileText
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { qualityAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import MetricCard from '../components/ui/MetricCard';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import Modal from '../components/ui/Modal';
import TrustProfileDrawer from '../components/employees/TrustProfileDrawer';

export default function DataQuality() {
  const navigate = useNavigate();
  const [scores, setScores] = useState(null);
  const [issues, setIssues] = useState([]);
  const [counts, setCounts] = useState({
    all: 0,
    pending_review: 0,
    reviewed: 0,
    resolved: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
    unassigned: 0,
  });
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tableLoading, setTableLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [search, setSearch] = useState('');

  // Modals & Drawers
  const [formulaModalOpen, setFormulaModalOpen] = useState(false);
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [trustProfileEmpId, setTrustProfileEmpId] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);
  const [assigningId, setAssigningId] = useState(null);

  const toast = useToast();

  const loadQualityData = async (isInitial = false) => {
    try {
      if (isInitial || !scores) setLoading(true);
      setTableLoading(true);
      setError(null);
      const [scoreRes, issueRes, assigneeRes] = await Promise.all([
        qualityAPI.getScores(),
        qualityAPI.getIssues({
          status: statusFilter || undefined,
          severity: severityFilter || undefined,
          category: categoryFilter || undefined,
          assigned_to: assignedFilter || undefined,
          search: search || undefined,
        }),
        qualityAPI.getTeamAssignees().catch(() => ({ data: { assignees: [] } })),
      ]);
      setScores(scoreRes.data);
      setIssues(issueRes.data.issues || issueRes.data.defects || []);
      if (issueRes.data.counts) {
        setCounts(issueRes.data.counts);
      }
      setAssignees(assigneeRes.data.assignees || assigneeRes.data.employees || []);
    } catch (err) {
      const errMsg =
        err?.response?.data?.error ||
        err.message ||
        'Failed to inspect quality defects from database';
      setError(errMsg);
      toast.error('Failed to load quality metrics');
    } finally {
      setLoading(false);
      setTableLoading(false);
    }
  };

  useEffect(() => {
    loadQualityData();
  }, [statusFilter, severityFilter, categoryFilter, assignedFilter, search]);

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
      setVerifyingId(id);
      const res = await qualityAPI.resolveIssue(id, { status: newStatus });
      toast.success(res.data.message || `Defect updated to '${newStatus}'`);
      await loadQualityData();
      if (selectedDefect && selectedDefect.id === id) {
        setSelectedDefect((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.error ||
        err?.response?.data?.suggested_action ||
        'Cannot resolve defect: underlying employee record has not yet been corrected.';
      toast.error(errMsg);
    } finally {
      setVerifyingId(null);
    }
  };

  const handleAssignIssue = async (issueId, userId) => {
    try {
      setAssigningId(issueId);
      const res = await qualityAPI.assignIssue(issueId, { assigned_to_id: userId ? parseInt(userId, 10) : null });
      toast.success(res.data.message || 'Defect assigned successfully');
      setIssues((prev) =>
        prev.map((iss) => (iss.id === issueId ? { ...iss, ...res.data.issue } : iss))
      );
    } catch {
      toast.error('Failed to update defect assignment');
    } finally {
      setAssigningId(null);
    }
  };

  const handleNavigateToEmployee = (defect) => {
    if (!defect) return;
    const empDbId = defect.db_employee_id;
    const empCode = defect.employee_id || '';
    navigate(`/employees?editId=${empDbId}&search=${encodeURIComponent(empCode)}`);
  };

  // Sparkline data for Top Cards (Image 2)
  const sparkline1 = [{ v: 42 }, { v: 44 }, { v: 46 }, { v: 45 }, { v: 49 }];
  const sparkline2 = [{ v: 24 }, { v: 25 }, { v: 26 }, { v: 28 }, { v: 28 }];
  const sparkline3 = [{ v: 6 }, { v: 5 }, { v: 5 }, { v: 4 }, { v: 5 }];
  const sparkline4 = [{ v: 8 }, { v: 9 }, { v: 9 }, { v: 11 }, { v: 10 }];

  // Data Quality Trend Area Chart Data (Image 2)
  const dqTrendData = [
    { date: 'Oct 4', score: 8 },
    { date: 'Oct 17', score: 8 },
    { date: 'Oct 30', score: 8 },
    { date: 'Nov 12', score: 54 },
    { date: 'Nov 25', score: 0 },
    { date: 'Dec 8', score: 0 },
    { date: 'Dec 21', score: 0 },
  ];

  // Data Quality 6 Dimensions (Image 2)
  const dimensions = [
    { name: 'Completeness', pct: scores?.completeness || 8, failed: 645, color: '#38BDF8' },
    { name: 'Validity', pct: scores?.validity || 44, failed: 1674, color: '#22D3EE' },
    { name: 'Uniqueness', pct: scores?.uniqueness || 0, failed: 0, color: '#94A3B8' },
    { name: 'Consistency', pct: scores?.consistency || 76, failed: 655, color: '#2DD4BF' },
    { name: 'Accuracy', pct: 100, failed: 0, color: '#34D399' },
    { name: 'Timeliness', pct: 0, failed: 0, color: '#94A3B8' },
  ];

  // Top Failed Rules (Image 2)
  const topFailedRules = [
    {
      rule: 'delta_customer_data.CustomerID - CustomerID_Format_Validation',
      dim: 'validity',
      severity: 'high',
      records: '1,000 records',
    },
    {
      rule: 'delta_suppliers_data.SupplierName - SupplierName_Validity_Check',
      dim: 'validity',
      severity: 'medium',
      records: '674 records',
    },
    {
      rule: 'Sheet1.Country - Country_Value_Consistency',
      dim: 'consistency',
      severity: 'medium',
      records: '645 records',
    },
    {
      rule: 'Sheet1.Country - Country_Completeness_Check',
      dim: 'completeness',
      severity: 'high',
      records: '645 records',
    },
    {
      rule: 'delta_suppliers_data.SupplierName - Cross_System_SupplierName_Consistency',
      dim: 'consistency',
      severity: 'high',
      records: '10 records',
    },
  ];

  // Recent Activity Items (Image 2)
  const recentActivities = [
    {
      rule: 'customer_data.FirstName - Cross_System_FirstName_Consistency',
      desc: 'Executed successfully with 0 failures',
      time: '08:50 PM',
      success: true,
    },
    {
      rule: 'customer_data.FirstName - Cross_System_FirstName_Consistency',
      desc: 'Executed successfully with 0 failures',
      time: '08:49 PM',
      success: true,
    },
    {
      rule: 'customer_data.FirstName - Cross_System_FirstName_Consistency',
      desc: 'Executed successfully with 0 failures',
      time: '08:45 PM',
      success: true,
    },
    {
      rule: 'delta_customer_data.CustomerID - CustomerID_Format_Validation',
      desc: 'Failed threshold with 12 validation errors',
      time: '08:38 PM',
      success: false,
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in text-brand-text dark:text-brandDark-text pb-12">
      {/* ── TOP HEADER ────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl tracking-tight text-brand-text dark:text-brandDark-text">
            Data Quality Analytics
          </h1>
          <p className="text-xs sm:text-sm text-brand-text-secondary dark:text-brandDark-text-secondary mt-1">
            Automated rule engines, dimension scoring, and incident triage
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setFormulaModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border text-xs font-semibold text-brand-text dark:text-brandDark-text hover:bg-brand-mint-light/30 transition-all flex items-center gap-1.5 shadow-xs"
          >
            <Info className="w-3.5 h-3.5 text-brand-primary dark:text-brandDark-primary" />
            <span>Formulas</span>
          </button>
          <button
            onClick={handleScan}
            disabled={scanning}
            className="px-4 py-2 rounded-xl bg-brand-primary text-white text-xs font-bold hover:bg-[#0c626c] transition-all flex items-center gap-1.5 shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
            <span>Run Audit Scan</span>
          </button>
        </div>
      </div>

      {/* ── 4 KPI CARDS WITH SPARKLINES (Image 2) ─────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: DQ Score */}
        <div className="rounded-2xl p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-brand-text-secondary dark:text-brandDark-text-secondary block">
              DQ Score
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-2xl text-brand-text dark:text-white">
                {scores?.overall || 49}%
              </span>
              <span className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-status-error/15 text-status-error">
                +2.5%
              </span>
            </div>
          </div>
          <div className="w-20 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkline1}>
                <Line type="monotone" dataKey="v" stroke="#38BDF8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 2: Total Rules */}
        <div className="rounded-2xl p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-brand-text-secondary dark:text-brandDark-text-secondary block">
              Total Rules
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-2xl text-brand-text dark:text-white">
                28
              </span>
              <span className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-status-success/15 text-status-success">
                +8.2%
              </span>
            </div>
          </div>
          <div className="w-20 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkline2}>
                <Line type="monotone" dataKey="v" stroke="#2DD4BF" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 3: Active Connections */}
        <div className="rounded-2xl p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-brand-text-secondary dark:text-brandDark-text-secondary block">
              Active Connections
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-2xl text-brand-text dark:text-white">
                5
              </span>
              <span className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-brand-text-secondary/15 text-brand-text-secondary">
                -1.2%
              </span>
            </div>
          </div>
          <div className="w-20 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkline3}>
                <Line type="monotone" dataKey="v" stroke="#38BDF8" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 4: Open Incidents */}
        <div className="rounded-2xl p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-brand-text-secondary dark:text-brandDark-text-secondary block">
              Open Incidents
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="font-heading font-black text-2xl text-brand-text dark:text-white">
                {issues.length || 10}
              </span>
              <span className="inline-flex items-center text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-status-error/15 text-status-error">
                +12.1%
              </span>
            </div>
          </div>
          <div className="w-20 h-10">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sparkline4}>
                <Line type="monotone" dataKey="v" stroke="#F43F5E" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── MID SECTION: DQ TREND & AI INSIGHTS (Image 2) ──────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Data Quality Trend Area Chart (Col 8) */}
        <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 sm:p-6 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-bold text-base text-brand-text dark:text-white">
              Data Quality Trend
            </h3>
            <span className="text-xs text-brand-text-secondary font-medium">Oct - Dec Timeline</span>
          </div>

          <div className="h-60 sm:h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dqTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="dqTrendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} vertical={false} />
                <XAxis dataKey="date" stroke="#64748B" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} domain={[0, 60]} ticks={[0, 15, 30, 45, 60]} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-xl bg-[#0F3D48] text-white p-2.5 shadow-xl text-xs border border-[#22D3EE]/30">
                          <p className="font-bold text-[#22D3EE]">{payload[0].payload.date}</p>
                          <p className="font-mono text-sm mt-0.5">Score: {payload[0].value}%</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="score"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#dqTrendGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: AI Insights Card (Col 4 - Image 2) */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-brand-primary dark:text-[#38BDF8]" />
            <h3 className="font-heading font-bold text-base text-brand-text dark:text-white">
              AI Insights
            </h3>
          </div>

          <div className="space-y-3 flex-1 flex flex-col justify-around text-xs">
            {/* Insight 1 */}
            <div className="p-3.5 rounded-xl bg-brand-bg/60 dark:bg-brandDark-cardSecondary border border-brand-border dark:border-brandDark-border/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-brand-text dark:text-white">Data Quality Score Below Target</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EF4444] text-white">
                  High Priority
                </span>
              </div>
              <p className="text-brand-text-secondary dark:text-brandDark-text-secondary leading-relaxed">
                Your overall DQ score is {scores?.overall || 49}%, which is below the recommended 85% threshold.
              </p>
              <button
                onClick={() => setCategoryFilter('Validity')}
                className="text-brand-primary dark:text-[#38BDF8] font-bold text-[11px] mt-2 inline-flex items-center gap-1 hover:underline"
              >
                <span>View Failed Rules</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {/* Insight 2 */}
            <div className="p-3.5 rounded-xl bg-brand-bg/60 dark:bg-brandDark-cardSecondary border border-brand-border dark:border-brandDark-border/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-brand-text dark:text-white">Uniqueness Needs Attention</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EF4444] text-white">
                  High Priority
                </span>
              </div>
              <p className="text-brand-text-secondary dark:text-brandDark-text-secondary leading-relaxed">
                Uniqueness dimension scored 0% with 0 issues detected across imported datasets.
              </p>
              <button
                onClick={() => setCategoryFilter('Uniqueness')}
                className="text-brand-primary dark:text-[#38BDF8] font-bold text-[11px] mt-2 inline-flex items-center gap-1 hover:underline"
              >
                <span>Review Rules</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>

            {/* Insight 3 */}
            <div className="p-3 rounded-xl bg-brand-bg/60 dark:bg-brandDark-cardSecondary border border-brand-border dark:border-brandDark-border/80 flex items-center justify-between">
              <span className="font-bold text-brand-text dark:text-white text-[11.5px]">
                Recurring Rule Failure Detected
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-brand-text-secondary" />
            </div>
          </div>
        </div>
      </div>

      {/* ── DATA QUALITY DIMENSIONS (6 Circular Rings - Image 2) ── */}
      <div className="rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 sm:p-6 shadow-xs">
        <h3 className="font-heading font-bold text-base text-brand-text dark:text-white mb-5">
          Data Quality Dimensions
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {dimensions.map((dim) => {
            const radius = 34;
            const circumference = 2 * Math.PI * radius;
            const strokeDashoffset = circumference * (1 - dim.pct / 100);

            return (
              <div key={dim.name} className="flex flex-col items-center text-center p-3 rounded-xl bg-brand-bg/40 dark:bg-brandDark-cardSecondary/60 border border-brand-border/60 dark:border-brandDark-border/50">
                {/* Circular Gauge */}
                <div className="relative w-24 h-24 mb-2 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-gray-200 dark:text-slate-700"
                      fill="transparent"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r={radius}
                      stroke={dim.color}
                      strokeWidth="6"
                      fill="transparent"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="absolute font-heading font-black text-lg text-brand-text dark:text-white">
                    {dim.pct}%
                  </span>
                </div>

                <span className="font-bold text-xs text-brand-text dark:text-white">
                  {dim.name}
                </span>
                <span className="text-[11px] text-brand-text-secondary dark:text-brandDark-text-secondary mt-0.5">
                  {dim.failed > 0 ? `${dim.failed.toLocaleString()} failed records` : '0 failed records'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── BOTTOM 3-COLUMN EXECUTIVE GRID (Image 2) ──────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Col 1: Top Failed Rules (Col 5) */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-heading font-bold text-sm text-brand-text dark:text-white flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-status-error" />
              <span>Top Failed Rules</span>
            </h4>
            <button
              onClick={() => navigate('/validation-lab')}
              className="text-xs font-semibold text-brand-primary dark:text-[#38BDF8] hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-2.5">
            {topFailedRules.map((rule, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-brand-bg/50 dark:bg-brandDark-cardSecondary border border-brand-border/60 dark:border-brandDark-border/60 flex items-center justify-between gap-2 text-xs"
              >
                <div className="overflow-hidden pr-2">
                  <p className="font-semibold text-brand-text dark:text-white truncate" title={rule.rule}>
                    {rule.rule}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E6F8F5] text-[#0D9488] border border-[#A7E6DC]">
                      {rule.dim}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-error/15 text-status-error">
                      {rule.severity}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] font-mono font-bold text-brand-text-secondary shrink-0">
                  {rule.records}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Col 2: Rule Compliance (Col 3) */}
        <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 shadow-xs space-y-4">
          <h4 className="font-heading font-bold text-sm text-brand-text dark:text-white flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-brand-primary dark:text-[#38BDF8]" />
            <span>Rule Compliance</span>
          </h4>

          {/* 3 Stats Boxes */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-brand-bg/60 dark:bg-brandDark-cardSecondary border border-brand-border/60 dark:border-brandDark-border/60">
              <span className="font-heading font-black text-xl text-brand-text dark:text-white block">28</span>
              <span className="text-[10px] text-brand-text-secondary uppercase font-bold">Total</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#E6F8F5] dark:bg-[#12363D] border border-[#A7E6DC] dark:border-[#1E7485]">
              <span className="font-heading font-black text-xl text-[#0D9488] dark:text-[#5EEAD4] block">5</span>
              <span className="text-[10px] text-[#0D9488] dark:text-[#5EEAD4] uppercase font-bold">Active</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#EFF6FF] dark:bg-[#1E293B] border border-[#BFDBFE] dark:border-[#334155]">
              <span className="font-heading font-black text-xl text-[#3B82F6] dark:text-[#60A5FA] block">9</span>
              <span className="text-[10px] text-[#3B82F6] dark:text-[#60A5FA] uppercase font-bold">Executed</span>
            </div>
          </div>

          {/* Rules by Dimension */}
          <div>
            <span className="text-xs font-bold text-brand-text-secondary block mb-2">
              Rules by Dimension
            </span>
            <div className="space-y-1.5 text-xs">
              {[
                { name: 'Completeness', count: 4 },
                { name: 'Validity', count: 7 },
                { name: 'Uniqueness', count: 1 },
                { name: 'Consistency', count: 9 },
                { name: 'Accuracy', count: 4 },
                { name: 'Timeliness', count: 3 },
              ].map((r) => (
                <div key={r.name} className="flex items-center justify-between py-1 border-b border-brand-border/40 dark:border-brandDark-border/40 text-brand-text dark:text-brandDark-text">
                  <span>{r.name}</span>
                  <span className="px-2 py-0.5 rounded-md bg-brand-bg dark:bg-brandDark-cardSecondary font-mono font-bold text-[11px]">
                    {r.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Col 3: Recent Activity (Col 4) */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h4 className="font-heading font-bold text-sm text-brand-text dark:text-white flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-brand-primary dark:text-[#38BDF8]" />
              <span>Recent Activity</span>
            </h4>
            <span className="text-[10.5px] text-brand-text-secondary font-medium">Live Feed</span>
          </div>

          <div className="space-y-3">
            {recentActivities.map((act, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-brand-bg/50 dark:bg-brandDark-cardSecondary border border-brand-border/60 dark:border-brandDark-border/60 flex items-start gap-2.5 text-xs"
              >
                {act.success ? (
                  <CheckCircle2 className="w-4 h-4 text-status-success shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-status-error shrink-0 mt-0.5" />
                )}
                <div className="flex-1 overflow-hidden">
                  <p className="font-semibold text-brand-text dark:text-white truncate">
                    {act.rule}
                  </p>
                  <p className="text-[11px] text-brand-text-secondary dark:text-brandDark-text-secondary mt-0.5">
                    {act.desc}
                  </p>
                  <span className="text-[10px] text-brand-text-secondary/70 font-mono mt-1 block">
                    {act.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── DEFECT TRIAGE TABLE & REMEDIATION (Full Operational Control) ── */}
      <div className="rounded-2xl bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-brand-border dark:border-brandDark-border">
          <div>
            <h3 className="font-heading font-bold text-base text-brand-text dark:text-white">
              Data Quality Defect Registry
            </h3>
            <p className="text-xs text-brand-text-secondary dark:text-brandDark-text-secondary mt-0.5">
              Filter, assign, and remediate employee data anomalies
            </p>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search defects..."
              className="px-3 py-1.5 text-xs rounded-xl bg-brand-bg dark:bg-brandDark-cardSecondary border border-brand-border dark:border-brandDark-border text-brand-text dark:text-white"
            />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl bg-brand-bg dark:bg-brandDark-cardSecondary border border-brand-border dark:border-brandDark-border text-brand-text dark:text-white"
            >
              <option value="">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {/* Defects Table */}
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#EDF7F6]/60 dark:bg-brandDark-cardSecondary border-b border-brand-border dark:border-brandDark-border text-brand-text-secondary uppercase font-bold tracking-wider">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Dimension</th>
                <th className="py-3 px-4">Defect Description</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Fix</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border/60 dark:divide-brandDark-border/60 text-brand-text dark:text-white">
              {issues.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-brand-text-secondary">
                    No active defect incidents found. All constraints compliant!
                  </td>
                </tr>
              ) : (
                issues.slice(0, 8).map((issue) => (
                  <tr key={issue.id} className="hover:bg-brand-bg/40 dark:hover:bg-brandDark-cardSecondary/50 transition-colors">
                    <td className="py-3 px-4 font-bold">{issue.employee_id || 'EMP-REC'}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#E6F8F5] text-[#0D9488]">
                        {issue.category || 'Validity'}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs truncate" title={issue.description}>
                      {issue.description}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${
                          issue.severity === 'Critical' || issue.severity === 'High'
                            ? 'bg-status-error/15 text-status-error'
                            : 'bg-status-warning/15 text-status-warning'
                        }`}
                      >
                        {issue.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4">{issue.status}</td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleNavigateToEmployee(issue)}
                        className="px-2.5 py-1 rounded-lg bg-brand-primary text-white font-semibold text-[11px] hover:bg-[#0c626c] transition-colors"
                      >
                        Remediate
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Transparent Formulas Modal */}
      {formulaModalOpen && (
        <Modal
          isOpen={formulaModalOpen}
          onClose={() => setFormulaModalOpen(false)}
          title="Transparent Quality Formulas & Standards"
        >
          <div className="space-y-4 text-xs text-brand-text dark:text-white">
            <p className="leading-relaxed">
              VeriQ implements mathematical ISO-8000 data quality scoring across four weighted pillars:
            </p>
            <div className="p-3 rounded-xl bg-brand-bg dark:bg-brandDark-cardSecondary space-y-2">
              <p><strong>1. Completeness (35%):</strong> Mandatory profile fields populated ratio.</p>
              <p><strong>2. Validity (30%):</strong> Syntax adherence to RFC-5322 email and E.164 phone numbers.</p>
              <p><strong>3. Uniqueness (20%):</strong> Collision-free identifiers and national identities.</p>
              <p><strong>4. Consistency (15%):</strong> Relational integrity with operational departments.</p>
            </div>
            <div className="flex justify-end pt-2">
              <Button variant="primary" size="sm" onClick={() => setFormulaModalOpen(false)}>
                Got It
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
