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
  Layers,
  FileSpreadsheet,
  FileBarChart2,
  Activity,
  History,
  Building,
  Check,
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
import { reportsAPI, qualityAPI, tqmAPI, employeesAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import MetricCard from '../components/ui/MetricCard';
import ChartCard from '../components/ui/ChartCard';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import EmptyState from '../components/ui/EmptyState';
import LoadingState from '../components/ui/LoadingState';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [deptDist, setDeptDist] = useState([]);
  const [qualityTrends, setQualityTrends] = useState([]);
  const [paretoData, setParetoData] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [recentEmployees, setRecentEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const { isDark } = useTheme();
  const toast = useToast();
  const navigate = useNavigate();

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [sumRes, deptRes, trendRes, paretoRes, auditRes, empRes] = await Promise.all([
        reportsAPI.getSummary(),
        reportsAPI.getDeptDistribution(),
        qualityAPI.getTrends(),
        tqmAPI.getPareto(),
        reportsAPI.getAuditActivity(),
        employeesAPI.getAll({ per_page: 5, sort_by: 'created_at', sort_dir: 'desc' }),
      ]);

      setSummary(sumRes.data);
      setDeptDist(deptRes.data.distribution || []);
      setQualityTrends(trendRes.data.trends || []);
      setParetoData(paretoRes.data.pareto || []);
      setRecentLogs(auditRes.data.recent || []);
      setRecentEmployees(empRes.data.employees || []);
    } catch {
      toast.error('Failed to load real dashboard metrics');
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

  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <LoadingState variant="cards" count={4} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <LoadingState variant="chart" className="lg:col-span-2" />
          <LoadingState variant="chart" />
        </div>
      </div>
    );
  }

  const totalEmployees = summary?.total_employees || 0;
  const scores = summary?.quality_scores || {};
  const overallScore = summary?.quality_score ?? 0;
  const completeRecords = summary?.complete_records || 0;
  const incompleteRecords = summary?.incomplete_records || 0;
  const openIssuesCount = scores.records_with_issues || 0;
  const errorsPrevented = summary?.validation_errors_prevented || 0;

  // Chart styling colors based on current theme
  const chartGridColor = isDark ? '#2E2A3D' : '#E8E2D2';
  const chartTickColor = isDark ? '#A19BAA' : '#736E7A';
  const tooltipBg = isDark ? '#181622' : '#24152F';
  const tooltipBorder = isDark ? '#2E2A3D' : '#321D42';
  const barColors = ['#58D6C5', '#B9A3FF', '#D7FF64', '#FF735C', '#321D42', '#817C85', '#E6C687'];

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Top Executive Action Header ─────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-[#170E20] via-plum-900 to-[#2E183E] text-ivory border border-[#341F48] shadow-plum-glow select-none">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-lime animate-pulse" />
            <span className="text-2xs font-mono text-lime uppercase tracking-widest font-bold">
              Total Quality Management Control Plane
            </span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-ivory tracking-tight">
            Workforce Quality Intelligence
          </h2>
          <p className="text-xs text-muted-light max-w-xl font-normal leading-relaxed">
            Continuous verification of completeness, validity, uniqueness, and consistency across live employee records.
          </p>
        </div>

        {/* Quick Actions (Add Employee, Import CSV, Run Validation, View Reports) */}
        <div className="flex flex-wrap items-center gap-2 pt-1 lg:pt-0">
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/employees?action=add')}
            icon={Plus}
          >
            Add Employee
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/employees?action=import')}
            icon={FileSpreadsheet}
            className="text-white border-plum-700 bg-plum-800/80 hover:bg-plum-800 hover:text-white"
          >
            Import CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleTriggerScan}
            loading={scanning}
            icon={RefreshCw}
          >
            Run Validation
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/reports')}
            icon={FileBarChart2}
            className="text-white border-plum-700 bg-plum-800/80 hover:bg-plum-800 hover:text-white"
          >
            Reports
          </Button>
        </div>
      </div>

      {/* ── Empty State Check ──────────────────────────────────── */}
      {totalEmployees === 0 ? (
        <EmptyState
          title="No Employee Records In Database"
          description="The persistent SQLite database currently contains no employee records. Create your first employee profile or import staff via CSV to initialize TQM data quality scoring."
          actionLabel="Add First Employee"
          onAction={() => navigate('/employees?action=add')}
        />
      ) : (
        <>
          {/* ── 4 Dense Metric Cards (Dual-Theme: Pastels in Light, Charcoal & Lime in Dark) ── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Metric 1: Total Employees */}
            <MetricCard
              title="Total Workforce"
              value={totalEmployees}
              subtitle={`${summary?.active_employees || 0} active · ${summary?.on_leave_employees || 0} on leave`}
              icon={Users}
              variant="yellow"
              badge="Persistent SQLite"
              trend={{ value: `${summary?.active_employees || 0} Active`, positive: true }}
              footer={
                <div className="flex items-center justify-between text-muted">
                  <span>Inactive: {summary?.inactive_employees || 0}</span>
                  <span className="font-bold text-charcoal-900 dark:text-ivory">
                    Terminated: {summary?.terminated_employees || 0}
                  </span>
                </div>
              }
            />

            {/* Metric 2: Valid Employee Records */}
            <MetricCard
              title="Valid Records"
              value={completeRecords}
              subtitle="Conforming to all 8 mandatory schema constraints"
              icon={ShieldCheck}
              variant="mint"
              badge={`${Math.round((completeRecords / (totalEmployees || 1)) * 100)}% Pass`}
              trend={{ value: `${scores.validity || 0}% Validity`, positive: true }}
              progress={{
                value: Math.round((completeRecords / (totalEmployees || 1)) * 100),
                label: 'Conformity Rate',
                color: 'bg-teal',
              }}
            />

            {/* Metric 3: Records Requiring Correction */}
            <MetricCard
              title="Requires Correction"
              value={incompleteRecords > 0 ? incompleteRecords : openIssuesCount}
              subtitle={
                incompleteRecords > 0
                  ? `${incompleteRecords} records missing required attributes`
                  : `${openIssuesCount} flagged data quality defect items`
              }
              icon={AlertTriangle}
              variant="coral"
              badge={openIssuesCount > 0 ? `${openIssuesCount} Open Issues` : 'Clean Schema'}
              trend={{
                value: `${errorsPrevented} Blocked`,
                positive: errorsPrevented > 0,
              }}
              footer={
                <div className="flex items-center justify-between">
                  <span className="text-muted">Defects Prevented:</span>
                  <Badge variant="coral">{errorsPrevented} Intercepted</Badge>
                </div>
              }
            />

            {/* Metric 4: Overall Data Quality Score */}
            <MetricCard
              title="Overall Quality Score"
              value={`${overallScore}%`}
              subtitle="Mathematically weighted TQM composite index"
              icon={Award}
              variant="lavender"
              badge="Target: 90%"
              trend={{
                value: `${scores.completeness || 0}% Complete`,
                positive: overallScore >= 80,
              }}
              footer={
                <div className="flex items-center justify-between text-muted">
                  <span>Uniqueness: {scores.uniqueness || 100}%</span>
                  <span className="text-teal font-bold">
                    Consistency: {scores.consistency || 100}%
                  </span>
                </div>
              }
            />
          </div>

          {/* ── Primary Visualizations Grid ────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart 1: Data-Quality Trend Progression (Area Chart) */}
            <ChartCard
              title="Data Quality Continuous Improvement Trend"
              subtitle="TQM Plan-Do-Check-Act progression tracking across operational periods"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/quality')}>
                  Scorecard <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              }
              className="lg:col-span-2"
            >
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={qualityTrends} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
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
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartGridColor} />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[50, 100]}
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '0.875rem',
                        color: '#F8F5ED',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono',
                        boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="overall"
                      stroke="#58D6C5"
                      strokeWidth={3}
                      fillOpacity={1}
                      fill="url(#qualityGradient)"
                      name="Overall Quality Score (%)"
                    />
                    <Area
                      type="monotone"
                      dataKey="completeness"
                      stroke="#B9A3FF"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#completenessGradient)"
                      name="Completeness (%)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center justify-center gap-6 pt-3 text-2xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-teal" />
                  <span className="text-muted">Overall Index (%)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-lavender" />
                  <span className="text-muted">Completeness (%)</span>
                </div>
              </div>
            </ChartCard>

            {/* Chart 2: Department Headcount Distribution */}
            <ChartCard
              title="Department Headcount Distribution"
              subtitle="Staff allocation across organizational business units"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/reports')}>
                  All Units <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              }
            >
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={deptDist}
                    layout="vertical"
                    margin={{ top: 5, right: 20, left: 15, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartGridColor} />
                    <XAxis
                      type="number"
                      tick={{ fill: chartTickColor, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      dataKey="name"
                      type="category"
                      tick={{ fill: chartTickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      width={90}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '0.875rem',
                        color: '#F8F5ED',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono',
                      }}
                    />
                    <Bar dataKey="count" radius={[0, 8, 8, 0]} name="Headcount">
                      {deptDist.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={barColors[index % barColors.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          </div>

          {/* ── Secondary Section: Validation Errors & Activity Feed ── */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart 3: Validation Error Breakdown (Pareto Defect Analysis) */}
            <ChartCard
              title="Validation Error Breakdown"
              subtitle="Ranked defect categories with cumulative impact curve (Pareto 80/20)"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/tqm')}>
                  TQM Studio <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              }
              className="lg:col-span-2"
            >
              <div className="h-72 w-full pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={paretoData}
                    margin={{ top: 20, right: 30, left: -10, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartGridColor} />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: chartTickColor, fontSize: 10 }}
                      interval={0}
                      angle={-15}
                      textAnchor="end"
                      height={45}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      orientation="left"
                      stroke={chartTickColor}
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 100]}
                      stroke="#FF735C"
                      tick={{ fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: tooltipBg,
                        borderColor: tooltipBorder,
                        borderRadius: '0.875rem',
                        color: '#F8F5ED',
                        fontSize: '12px',
                        fontFamily: 'JetBrains Mono',
                      }}
                    />
                    <Bar
                      yAxisId="left"
                      dataKey="count"
                      fill="#B9A3FF"
                      radius={[6, 6, 0, 0]}
                      name="Defect Occurrences"
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="cumulative_pct"
                      stroke="#FF735C"
                      strokeWidth={3}
                      dot={{ fill: '#FF735C', r: 4 }}
                      name="Cumulative %"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>

            {/* Feed: Recent Audit Activity */}
            <ChartCard
              title="Recent Audit Events"
              subtitle="Real transactions from the immutable ledger"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/audit')}>
                  Ledger <ArrowUpRight className="w-3.5 h-3.5" />
                </Button>
              }
            >
              <div className="space-y-3 overflow-y-auto max-h-72 pr-1 no-scrollbar pt-1">
                {recentLogs.length === 0 ? (
                  <p className="text-xs text-muted text-center py-10">No recent audit logs</p>
                ) : (
                  recentLogs.slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-ivory-100/70 dark:bg-[#201D2A] border border-canvas-border dark:border-[#2F2A3D] space-y-1.5 transition-all hover:border-lime/40"
                    >
                      <div className="flex items-center justify-between">
                        <Badge
                          variant={
                            log.action === 'CREATE'
                              ? 'teal'
                              : log.action === 'DELETE'
                              ? 'coral'
                              : 'lavender'
                          }
                        >
                          {log.action}
                        </Badge>
                        <span className="text-3xs font-mono text-muted">
                          {log.timestamp
                            ? new Date(log.timestamp).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Just now'}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-charcoal-900 dark:text-ivory truncate">
                        {log.description}
                      </p>
                      <p className="text-3xs font-mono text-muted truncate">
                        Actor: {log.user_email}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </ChartCard>
          </div>

          {/* ── Recent Employee Records Feed ────────────────────── */}
          <ChartCard
            title="Recent Employee Records"
            subtitle="Latest active profiles registered in the workforce database"
            action={
              <Button variant="ghost" size="sm" onClick={() => navigate('/employees')}>
                All Staff <ArrowUpRight className="w-3.5 h-3.5" />
              </Button>
            }
          >
            <div className="overflow-x-auto -mx-5 -mb-5">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-canvas-border dark:border-charcoal-700/80 bg-ivory-100/60 dark:bg-charcoal-900/40 font-mono text-3xs uppercase tracking-wider text-muted">
                    <th className="py-3 px-5">Employee</th>
                    <th className="py-3 px-4">Identifier</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Designation</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas-border/70 dark:divide-charcoal-700/60 font-sans">
                  {recentEmployees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="hover:bg-ivory-100/50 dark:hover:bg-charcoal-800/40 transition-colors"
                    >
                      <td className="py-3 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-plum-900 text-lime font-mono text-xs font-bold flex items-center justify-center flex-shrink-0">
                            {emp.full_name?.charAt(0) || 'E'}
                          </div>
                          <div>
                            <p className="font-bold text-xs text-charcoal-900 dark:text-ivory">
                              {emp.full_name}
                            </p>
                            <p className="text-2xs font-mono text-muted">{emp.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-charcoal-800 dark:text-ivory-200">
                        {emp.employee_id}
                      </td>
                      <td className="py-3 px-4 text-xs text-muted-dark dark:text-muted-light">
                        {emp.department_name}
                      </td>
                      <td className="py-3 px-4 text-xs text-charcoal-700 dark:text-ivory-200">
                        {emp.designation}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant={emp.status === 'Active' ? 'teal' : 'muted'}>
                          {emp.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/employees?search=${encodeURIComponent(emp.employee_id)}`)}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ChartCard>
        </>
      )}
    </div>
  );
}
