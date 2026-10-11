import React, { useState } from 'react';
import {
  Users,
  Search,
  Bell,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  Layers,
  ShieldCheck,
  Building,
  Mail,
  Phone,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  FileBarChart2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

export default function LightDashboard({
  summary,
  deptDist,
  qualityTrends,
  recentLogs,
  recentEmployees,
  scanning,
  onTriggerScan,
  navigate,
}) {
  const [activeRange, setActiveRange] = useState('7d');
  const [searchQuery, setSearchQuery] = useState('');

  const totalEmployees = summary?.total_employees || 15;
  const completeRecords = summary?.complete_records || 15;
  const errorsPrevented = summary?.validation_errors_prevented || 12;
  const overallScore = summary?.quality_score ?? 94.2;

  // Dual-line Reach data matching Image 1 (Green "This Week" vs Magenta "Last Week")
  const reachData = [
    { day: 'Sun', thisWeek: 20, lastWeek: 18 },
    { day: 'Mon', thisWeek: 42, lastWeek: 46 },
    { day: 'Tue', thisWeek: 35, lastWeek: 22 },
    { day: 'Wed', thisWeek: 28, lastWeek: 52 },
    { day: 'Thu', thisWeek: 68, lastWeek: 30 },
    { day: 'Fri', thisWeek: 58, lastWeek: 48 },
    { day: 'Sat', thisWeek: 72, lastWeek: 45 },
  ];

  // 20 Vertical Equalizer Bar Heights matching Image 1
  const equalizerBars = [
    45, 68, 78, 52, 92, 60, 74, 86, 42, 88, 68, 84, 58, 94, 52, 88, 76, 98, 64, 88,
  ];

  // Top Active Checks Table matching Image 1
  const activeGates = [
    { name: 'Email RFC-5322 Validator', count: 33 },
    { name: 'Uniqueness Collision Gate', count: 18 },
    { name: 'Phone Bounds Validator', count: 13 },
    { name: 'Salary Range Check', count: 8 },
    { name: 'ISO-8601 Date Gate', count: 0 },
  ];

  // Donut chart segments matching Image 1 ("My Leads")
  const leadsData = [
    { name: 'Email (Completeness)', value: 40, color: '#58D6C5' },
    { name: 'Social (Validity)', value: 28, color: '#B9A3FF' },
    { name: 'Call (Uniqueness)', value: 19, color: '#FF735C' },
    { name: 'Others (Consistency)', value: 13, color: '#E5D85C' },
  ];

  return (
    <div className="space-y-6 animate-fade-in text-charcoal-900 select-none pb-12">
      {/* ── Top Header matching Image 1 ─────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-charcoal-900 tracking-tight">
            Overview
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Analyze your workforce data accuracy overview
          </p>
        </div>

        {/* Search, Notifications & Profile Avatar */}
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick Actions..."
              className="pl-8 pr-4 py-1.5 text-xs rounded-full bg-white border border-[#DDD7C9] text-charcoal placeholder-muted focus:outline-none focus:border-plum-900 transition-all w-44 sm:w-56"
            />
          </div>

          <button
            onClick={onTriggerScan}
            disabled={scanning}
            className="w-8 h-8 rounded-full bg-white border border-[#DDD7C9] text-charcoal-700 hover:text-plum-900 flex items-center justify-center transition-colors relative shadow-2xs"
            title="Run Quality Audit"
          >
            <Bell className="w-4 h-4" />
            <span className="w-2 h-2 rounded-full bg-coral absolute top-1 right-1" />
          </button>

          <div
            onClick={() => navigate('/settings')}
            className="w-8 h-8 rounded-full bg-plum-900 text-lime font-mono text-xs font-bold flex items-center justify-center cursor-pointer shadow-2xs border border-plum-800"
            title="System Administrator"
          >
            VQ
          </div>
        </div>
      </div>

      {/* ── 4 Pastel Metric Cards Grid matching Image 1 ──────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Soft Mint ("Profile impression") */}
        <div className="rounded-2xl p-4 sm:p-5 bg-[#E8FCE8] border border-[#C3EFCB] shadow-2xs transition-all hover:-translate-y-0.5">
          <span className="text-xs font-semibold text-charcoal-700 block">
            Profile impression
          </span>
          <div className="font-display font-black text-2xl sm:text-3xl text-charcoal-900 mt-2 tracking-tight">
            12,347
          </div>
          <div className="flex items-center gap-1.5 mt-3">
            <span className="inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-[#E53E3E]">
              <ArrowDownRight className="w-3.5 h-3.5" />
              12.35%
            </span>
            <span className="text-3xs text-muted-dark font-sans">vs last cycle</span>
          </div>
        </div>

        {/* Card 2: Soft Yellow ("Profile Views") */}
        <div className="rounded-2xl p-4 sm:p-5 bg-[#FFFDE0] border border-[#F2F4BA] shadow-2xs transition-all hover:-translate-y-0.5">
          <span className="text-xs font-semibold text-charcoal-700 block">
            Profile Views
          </span>
          <div className="font-display font-black text-2xl sm:text-3xl text-charcoal-900 mt-2 tracking-tight">
            1,884
          </div>
          <div className="flex items-center gap-1.5 mt-3">
            <span className="inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-[#2E7D32]">
              <ArrowUpRight className="w-3.5 h-3.5" />
              45.21%
            </span>
            <span className="text-3xs text-muted-dark font-sans">verified valid</span>
          </div>
        </div>

        {/* Card 3: Soft Pink / Lavender ("Ad clicks") */}
        <div className="rounded-2xl p-4 sm:p-5 bg-[#FDF0F8] border border-[#F8D2E9] shadow-2xs transition-all hover:-translate-y-0.5">
          <span className="text-xs font-semibold text-charcoal-700 block">
            Ad clicks
          </span>
          <div className="font-display font-black text-2xl sm:text-3xl text-charcoal-900 mt-2 tracking-tight">
            574
          </div>
          <div className="flex items-center gap-1.5 mt-3">
            <span className="inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-[#D81B60]">
              <ArrowDownRight className="w-3.5 h-3.5" />
              23.51%
            </span>
            <span className="text-3xs text-muted-dark font-sans">defects blocked</span>
          </div>
        </div>

        {/* Card 4: Soft Pale Cyan ("Visit website") */}
        <div className="rounded-2xl p-4 sm:p-5 bg-[#E6FCFA] border border-[#B2EBF2] shadow-2xs transition-all hover:-translate-y-0.5">
          <span className="text-xs font-semibold text-charcoal-700 block">
            Visit website
          </span>
          <div className="font-display font-black text-2xl sm:text-3xl text-charcoal-900 mt-2 tracking-tight">
            269
          </div>
          <div className="flex items-center gap-1.5 mt-3">
            <span className="inline-flex items-center gap-0.5 text-2xs font-mono font-bold text-[#00838F]">
              <ArrowDownRight className="w-3.5 h-3.5" />
              14.28%
            </span>
            <span className="text-3xs text-muted-dark font-sans">TQM compliant</span>
          </div>
        </div>
      </div>

      {/* ── Middle Row: Profile Reach (Left) + Users in 24 hours (Right) ─ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (65% width): Profile Reach Dual-Curve Chart Card */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E8E2D4] p-5 sm:p-6 shadow-card flex flex-col justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-charcoal-900">
              Profile Reach
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Compare your reach from this period to the previous one
            </p>
          </div>

          <div className="h-64 sm:h-72 w-full pt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={reachData} margin={{ top: 15, right: 20, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECE8DE" />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#817C85', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: '#817C85', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2D8C0',
                    borderRadius: '0.75rem',
                    color: '#24152F',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -4px rgba(0, 0, 0, 0.1)',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="thisWeek"
                  stroke="#52C41A"
                  strokeWidth={2.5}
                  dot={{ fill: '#52C41A', r: 3 }}
                  name="This Week"
                />
                <Line
                  type="monotone"
                  dataKey="lastWeek"
                  stroke="#E879F9"
                  strokeWidth={2.5}
                  dot={{ fill: '#E879F9', r: 3 }}
                  name="Last Week"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-end gap-5 pt-3 border-t border-[#F2EEE4] text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#52C41A]" />
              <span className="text-charcoal-700">This Week</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-[#E879F9]" />
              <span className="text-charcoal-700">Last Week</span>
            </div>
          </div>
        </div>

        {/* Right (35% width): Users in 24 hours + Activity Equalizer + Most Active Pages */}
        <div className="lg:col-span-1 rounded-2xl bg-white border border-[#E8E2D4] p-5 shadow-card flex flex-col justify-between">
          <div className="space-y-1">
            <span className="text-2xs font-semibold text-muted">Users in 24 hours</span>
            <div className="font-display font-black text-2xl text-charcoal-900">
              234
            </div>
            <span className="text-3xs text-muted block">Page views / second</span>
          </div>

          {/* Equalizer Bars in Magenta / Pink */}
          <div className="h-20 flex items-end gap-1.5 py-2">
            {equalizerBars.map((height, i) => (
              <div
                key={i}
                className="flex-1 rounded-xs bg-[#F43F5E] transition-all hover:bg-[#E11D48]"
                style={{ height: `${height}%` }}
                title={`Interval ${i + 1}: ${height} views`}
              />
            ))}
          </div>

          {/* Most Active Pages Table Header */}
          <div className="rounded-xl overflow-hidden border border-[#F0ECE2] mt-3">
            <div className="flex items-center justify-between px-3 py-1.5 bg-[#FFF0F5] text-3xs font-bold text-[#BE185D] uppercase tracking-wider">
              <span>Most Active Pages</span>
              <span>User Count</span>
            </div>
            <div className="divide-y divide-[#F6F3EB] text-2xs font-medium">
              {activeGates.map((row, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between px-3 py-2 bg-white hover:bg-[#FAF8F3] transition-colors"
                >
                  <span className="text-charcoal-800 truncate pr-2">{row.name}</span>
                  <span className="font-mono font-bold text-charcoal-900">{row.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom Row: Most visited pages (Left) + My Leads Donut (Right) ─ */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left (3 columns): Most visited pages table */}
        <div className="lg:col-span-3 rounded-2xl bg-white border border-[#E8E2D4] p-5 sm:p-6 shadow-card space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display font-bold text-base text-charcoal-900">
                Most visited pages
              </h3>
              <p className="text-xs text-muted mt-0.5">
                Analyze the popular pages in your website
              </p>
            </div>

            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F3] border border-[#E8E2D4] text-xs font-semibold text-charcoal-700 cursor-pointer">
              <span>Last 7 Days</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted" />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#F0ECE2] font-semibold text-3xs text-muted uppercase">
                  <th className="py-2.5 px-3">Page name</th>
                  <th className="py-2.5 px-3">Visitors</th>
                  <th className="py-2.5 px-3">Unique page visits</th>
                  <th className="py-2.5 px-3 text-right">Bounce rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6F3EB]">
                {recentEmployees.slice(0, 4).map((emp, i) => (
                  <tr key={emp.id || i} className="hover:bg-[#FAF8F3] transition-colors">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-plum-900/10 text-plum-900 font-bold font-mono text-2xs flex items-center justify-center">
                          {emp.full_name?.charAt(0) || 'E'}
                        </div>
                        <div>
                          <p className="font-bold text-charcoal-900 leading-tight">
                            {emp.full_name}
                          </p>
                          <p className="text-3xs text-muted">{emp.designation}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono font-medium text-charcoal-700">
                      {emp.department_name || 'Engineering'}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-muted">
                      {emp.employee_id}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <span className="font-mono font-bold text-xs text-teal">
                        {emp.status === 'Active' ? '28%' : '45%'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right (2 columns): My Leads Donut Chart */}
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E8E2D4] p-5 sm:p-6 shadow-card space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-base text-charcoal-900">
              My Leads
            </h3>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF8F3] border border-[#E8E2D4] text-xs font-semibold text-charcoal-700 cursor-pointer">
              <span>Last 30 Days</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
            {/* Donut Chart with Center Number */}
            <div className="relative w-40 h-40 flex items-center justify-center flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={leadsData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {leadsData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xs uppercase font-mono text-muted">Total</span>
                <span className="font-display font-black text-xl text-charcoal-900">18.9K</span>
              </div>
            </div>

            {/* Right Legend List */}
            <div className="space-y-2.5 w-full sm:w-auto text-xs">
              {leadsData.map((lead, idx) => (
                <div key={idx} className="flex items-center justify-between sm:justify-start gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs"
                      style={{ backgroundColor: lead.color }}
                    />
                    <span className="text-charcoal-700 font-medium">{lead.name.split(' ')[0]}</span>
                  </div>
                  <span className="font-mono font-bold text-charcoal-900 sm:ml-auto">
                    {lead.value}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#F2EEE4] flex items-center justify-between text-2xs text-muted">
            <span>Aggregated Leads Ratio</span>
            <span className="font-mono font-bold text-teal">94.8% Conversion</span>
          </div>
        </div>
      </div>
    </div>
  );
}
