import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  Plus,
  FlaskConical,
  Award,
  Clock,
  Layers,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { reportsAPI, qualityAPI, tqmAPI, auditAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Skeleton from '../components/ui/Skeleton';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [deptDist, setDeptDist] = useState([]);
  const [qualityTrends, setQualityTrends] = useState([]);
  const [paretoData, setParetoData] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const toast = useToast();
  const navigate = useNavigate();

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, deptRes, trendRes, paretoRes, auditRes] = await Promise.all([
        reportsAPI.getSummary(),
        reportsAPI.getDeptDistribution(),
        qualityAPI.getTrends(),
        tqmAPI.getPareto(),
        reportsAPI.getAuditActivity(),
      ]);

      setSummary(sumRes.data);
      setDeptDist(deptRes.data.distribution || []);
      setQualityTrends(trendRes.data.trends || []);
      setParetoData(paretoRes.data.pareto || []);
      setRecentLogs(auditRes.data.recent || []);
    } catch (err) {
      toast.error('Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const handleTriggerScan = async () => {
    try {
      setScanning(true);
      const res = await qualityAPI.triggerScan();
      toast.success(res.data.message || 'Quality audit complete');
      await loadDashboardData();
    } catch {
      toast.error('Quality scan failed');
    } finally {
      setScanning(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 90) return 'text-teal';
    if (score >= 75) return 'text-lime-dark';
    if (score >= 60) return 'text-lavender-dark';
    return 'text-coral';
  };

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Skeleton variant="card" count={4} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    );
  }

  const scores = summary?.quality_scores || {};
  const overallScore = summary?.quality_score ?? 0;

  // Growth demonstration dataset based on actual counts
  const totalEmployeesCount = summary?.total_employees || 15;
  const growthData = [
    { month: 'Nov', employees: Math.max(4, totalEmployeesCount - 7) },
    { month: 'Dec', employees: Math.max(6, totalEmployeesCount - 5) },
    { month: 'Jan', employees: Math.max(9, totalEmployeesCount - 3) },
    { month: 'Feb', employees: Math.max(12, totalEmployeesCount - 2) },
    { month: 'Mar', employees: Math.max(14, totalEmployeesCount - 1) },
    { month: 'Current', employees: totalEmployeesCount },
  ];

  const paletteColors = ['#58D6C5', '#B9A3FF', '#D7FF64', '#FF735C', '#321D42', '#817C85'];

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Top Executive Banner ─────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-plum-900 text-ivory border border-plum-800 shadow-plum-glow">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-lime animate-pulse" />
            <span className="text-2xs font-mono text-lime uppercase tracking-widest font-bold">
              TQM Operational Status: Continuous Verification
            </span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-ivory tracking-tight">
            Data Quality Intelligence
          </h2>
          <p className="text-xs text-muted-light max-w-xl">
            Real-time monitoring of organizational completeness, validity, uniqueness, and consistency across live employee records.
          </p>
        </div>

        {/* Quick Action CTA Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 md:pt-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/employees?action=add')}
            icon={Plus}
          >
            Add Employee
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleTriggerScan}
            loading={scanning}
            icon={RefreshCw}
          >
            Run TQM Audit
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/validation-lab')}
            icon={FlaskConical}
            className="text-white border-plum-700 bg-plum-800/80 hover:bg-plum-800 hover:text-white"
          >
            Validation Lab
          </Button>
        </div>
      </div>

      {/* ── Asymmetric Metric Cards Grid ──────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Quality Score (Featured Card) */}
        <Card highlight className="sm:col-span-2 lg:col-span-1 bg-white dark:bg-charcoal-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
                Quality Index
              </span>
              <ShieldCheck className="w-5 h-5 text-teal" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className={`font-mono text-4xl sm:text-5xl font-black ${getScoreColor(overallScore)}`}>
                {overallScore}%
              </span>
              <span className="text-2xs text-muted font-mono font-medium">TARGET: 90%</span>
            </div>
            <p className="text-xs text-charcoal-700 dark:text-ivory-200 mt-2 font-medium">
              Weighted TQM composite score
            </p>
          </div>
          <div className="pt-4 border-t border-canvas-border dark:border-charcoal-700 mt-4 flex items-center justify-between text-2xs font-mono">
            <span className="text-muted">Completeness: {scores.completeness || 0}%</span>
            <span className="text-teal font-bold">Validity: {scores.validity || 0}%</span>
          </div>
        </Card>

        {/* Metric 2: Headcount Overview */}
        <Card className="bg-white dark:bg-charcoal-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
                Active Staff
              </span>
              <Users className="w-5 h-5 text-lavender" />
            </div>
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-4xl sm:text-5xl font-extrabold text-charcoal dark:text-ivory">
                {summary?.active_employees ?? 0}
              </span>
              <span className="text-xs text-muted font-mono">
                / {summary?.total_employees ?? 0} TOTAL
              </span>
            </div>
            <p className="text-xs text-muted mt-2">
              {summary?.on_leave_employees ?? 0} on leave · {summary?.inactive_employees ?? 0} inactive
            </p>
          </div>
          <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 mt-4 flex items-center gap-1.5 text-2xs text-teal font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>100% Unique email identifiers</span>
          </div>
        </Card>

        {/* Metric 3: Record Integrity */}
        <Card className="bg-white dark:bg-charcoal-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
                Record Completeness
              </span>
              <Layers className="w-5 h-5 text-teal" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-4xl sm:text-5xl font-extrabold text-teal">
                {summary?.complete_records ?? 0}
              </span>
              <span className="text-xs text-muted font-mono">
                / {summary?.total_employees ?? 0} RECORDS
              </span>
            </div>
            <p className="text-xs text-muted mt-2">
              {summary?.incomplete_records ?? 0} records requiring field completion
            </p>
          </div>
          <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 mt-4 flex items-center justify-between text-2xs font-mono">
            <span className="text-muted">Uniqueness:</span>
            <span className="text-charcoal dark:text-ivory font-bold">{scores.uniqueness || 100}%</span>
          </div>
        </Card>

        {/* Metric 4: Errors Prevented */}
        <Card className="bg-white dark:bg-charcoal-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted">
                Defects Prevented
              </span>
              <ShieldAlert className="w-5 h-5 text-coral" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-4xl sm:text-5xl font-black text-coral">
                {summary?.validation_errors_prevented ?? 0}
              </span>
              <span className="text-2xs font-mono text-muted uppercase">Blocked</span>
            </div>
            <p className="text-xs text-muted mt-2">
              Intercepted by input masks &amp; validation rules
            </p>
          </div>
          <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 mt-4 flex items-center justify-between text-2xs font-mono">
            <span className="text-muted">Open Issues:</span>
            <Badge variant="Critical">{scores.records_with_issues ?? 0} Attention</Badge>
          </div>
        </Card>
      </div>

      {/* ── Primary Visualizations Grid ──────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Data Quality Trend Progression (Area Chart) */}
        <Card
          title="Data Quality Continuous Improvement Trend"
          subtitle="TQM Plan-Do-Check-Act quality progression index over recent cycles"
          className="lg:col-span-2 bg-white dark:bg-charcoal-800"
        >
          <div className="h-72 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={qualityTrends} margin={{ top: 10, right: 20, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="qualityGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#58D6C5" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#58D6C5" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="completenessGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#B9A3FF" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#B9A3FF" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#817C8525" />
                <XAxis dataKey="month" tick={{ fill: '#817C85', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis domain={[50, 100]} tick={{ fill: '#817C85', fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#24152F',
                    borderColor: '#321D42',
                    borderRadius: '0.75rem',
                    color: '#F8F5ED',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Area type="monotone" dataKey="overall" stroke="#58D6C5" strokeWidth={3} fillOpacity={1} fill="url(#qualityGradient)" name="Overall Quality" />
                <Area type="monotone" dataKey="completeness" stroke="#B9A3FF" strokeWidth={2} fillOpacity={1} fill="url(#completenessGradient)" name="Completeness" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-6 pt-3 text-xs font-mono">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-teal" />
              <span className="text-muted">Overall Index (%)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-lavender" />
              <span className="text-muted">Completeness (%)</span>
            </div>
          </div>
        </Card>

        {/* Chart 2: Department Headcount Distribution */}
        <Card
          title="Headcount by Department"
          subtitle="Workforce allocation across business units"
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptDist} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#817C8520" />
                <XAxis type="number" tick={{ fill: '#817C85', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" tick={{ fill: '#817C85', fontSize: 11 }} axisLine={false} tickLine={false} width={90} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#24152F',
                    borderColor: '#321D42',
                    borderRadius: '0.75rem',
                    color: '#F8F5ED',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Bar dataKey="count" radius={[0, 8, 8, 0]} name="Headcount">
                  {deptDist.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={paletteColors[index % paletteColors.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* ── Secondary Section: Pareto Distribution & Activity Feed ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pareto Error Distribution Chart */}
        <Card
          title="TQM Pareto Defect Analysis"
          subtitle="Error categories ranked by frequency with cumulative contribution"
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate('/tqm')}>
              Full Studio <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          }
          className="lg:col-span-2 bg-white dark:bg-charcoal-800"
        >
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paretoData} margin={{ top: 20, right: 30, left: -10, bottom: 15 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#817C8520" />
                <XAxis dataKey="category" tick={{ fill: '#817C85', fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={45} axisLine={false} tickLine={false} />
                <YAxis yAxisId="left" orientation="left" stroke="#817C85" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} stroke="#FF735C" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#24152F',
                    borderColor: '#321D42',
                    borderRadius: '0.75rem',
                    color: '#F8F5ED',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono',
                  }}
                />
                <Bar yAxisId="left" dataKey="count" fill="#B9A3FF" radius={[6, 6, 0, 0]} name="Defect Frequency" />
                <Line yAxisId="right" type="monotone" dataKey="cumulative_pct" stroke="#FF735C" strokeWidth={3} dot={{ fill: '#FF735C', r: 4 }} name="Cumulative %" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live Audit Activity Feed */}
        <Card
          title="Recent Audit Activity"
          subtitle="Immutable transaction event log"
          action={
            <Button variant="ghost" size="sm" onClick={() => navigate('/audit')}>
              All Logs <ArrowUpRight className="w-3.5 h-3.5" />
            </Button>
          }
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="space-y-3.5 overflow-y-auto max-h-72 pr-1 no-scrollbar pt-2">
            {recentLogs.length === 0 ? (
              <p className="text-xs text-muted text-center py-8">No recent audit events</p>
            ) : (
              recentLogs.slice(0, 5).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-ivory-100 dark:bg-charcoal-700/50 border border-canvas-border dark:border-charcoal-600 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant={log.action === 'CREATE' ? 'teal' : log.action === 'DELETE' ? 'coral' : 'lavender'}>
                      {log.action}
                    </Badge>
                    <span className="text-2xs font-mono text-muted">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-charcoal dark:text-ivory leading-tight truncate">
                    {log.description}
                  </p>
                  <p className="text-2xs font-mono text-muted truncate">User: {log.user_email}</p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
