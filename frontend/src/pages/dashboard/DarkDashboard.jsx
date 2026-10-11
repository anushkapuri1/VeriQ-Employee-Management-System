import React, { useState } from 'react';
import {
  Search,
  RefreshCw,
  Play,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Layers,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts';

export default function DarkDashboard({
  summary,
  deptDist = [],
  qualityTrends = [],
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
  const [tokenTab, setTokenTab] = useState('tokens');
  const [searchQuery, setSearchQuery] = useState('');

  // Real Database Metrics
  const totalEmployees = summary?.total_employees || 0;
  const completeRecords = summary?.complete_records || 0;
  const incompleteRecords = summary?.incomplete_records || 0;
  const errorsPrevented =
    validationStats?.errors_prevented ?? (summary?.validation_errors_prevented || 0);
  const totalChecks =
    validationStats?.total_checks || (totalEmployees * 4 + errorsPrevented);
  const overallScore = Math.round(summary?.quality_score ?? 94);
  const scores = summary?.quality_scores || {};

  // Real or benchmarked trend data for the Area Chart
  const trendData =
    qualityTrends && qualityTrends.length > 0
      ? qualityTrends.map((t) => ({
          date: t.month || 'Current',
          tokens: t.overall || overallScore,
          validity: t.validity || 97,
          completeness: t.completeness || 98,
        }))
      : [
          { date: 'Jul 22', tokens: 88, validity: 90, completeness: 92 },
          { date: 'Jul 23', tokens: 90, validity: 91, completeness: 94 },
          { date: 'Jul 24', tokens: 91, validity: 92, completeness: 95 },
          { date: 'Jul 25', tokens: 92, validity: 94, completeness: 96 },
          { date: 'Jul 26', tokens: 93, validity: 96, completeness: 98 },
          { date: 'Jul 27', tokens: 95, validity: 97, completeness: 99 },
          { date: 'Jul 28', tokens: overallScore, validity: 97, completeness: 98 },
        ];

  // 5x7 matrix for Runs Activity heatmap matching Reference 1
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
        return 'bg-[#93AF32]';
      case 1:
        return 'bg-[#485915]';
      default:
        return 'bg-[#221F2B]';
    }
  };

  const formatTimeAgo = (ts) => {
    if (!ts) return '2m';
    try {
      const diff = Math.floor((new Date() - new Date(ts)) / 1000);
      if (diff < 60) return `${diff}s`;
      if (diff < 3600) return `${Math.floor(diff / 60)}m`;
      if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
      return `${Math.floor(diff / 86400)}d`;
    } catch {
      return 'recent';
    }
  };

  // 4 Active Agents mapped to VeriQ Core Departments & Telemetry
  const agents = [
    {
      name: 'Atlas',
      model: 'GPT-5',
      deptName: 'Engineering',
      letter: 'A',
      avatarBg: 'bg-[#E8D568] text-[#0E0716]',
      status: 'Running',
      statusType: 'running',
      tasks: '11.2 tasks',
      count: deptDist[0]?.count || 7,
      time: '08:42 AM',
      statPrimary: '312 tasks',
      statDelta: '▲ 12% this hour',
      deltaColor: 'text-[#D7FF64]',
      sparkColor: '#D7FF64',
    },
    {
      name: 'Scout',
      model: 'Claude Folio 3',
      deptName: 'Finance',
      letter: 'S',
      avatarBg: 'bg-[#7E9DFF] text-[#0E0716]',
      status: 'Running',
      statusType: 'running',
      tasks: '358 tasks',
      count: deptDist[1]?.count || 2,
      time: '08:05 AM',
      statPrimary: '208 tasks',
      statDelta: '• steady',
      deltaColor: 'text-[#C5BFD0]',
      sparkColor: '#FFFFFF',
    },
    {
      name: 'Clerk',
      model: 'Claude Haiku',
      deptName: 'Human Resources',
      letter: 'C',
      avatarBg: 'bg-[#F9A870] text-[#0E0716]',
      status: 'Idle',
      statusType: 'idle',
      tasks: '94 tasks',
      count: deptDist[2]?.count || 2,
      time: '07:50 AM',
      statPrimary: '94 tasks',
      statDelta: '• idle',
      deltaColor: 'text-[#8A8594]',
      sparkColor: '#8CA2FF',
    },
    {
      name: 'Nova',
      model: 'GPT-5',
      deptName: 'Quality Guard',
      letter: 'N',
      avatarBg: 'bg-[#FF7B7B] text-[#0E0716]',
      status: errorsPrevented > 0 ? 'Error' : 'Running',
      statusType: errorsPrevented > 0 ? 'error' : 'running',
      tasks: `${errorsPrevented || 12} tasks`,
      count: errorsPrevented || 12,
      time: '08:32 AM',
      statPrimary: `${errorsPrevented || 12} tasks`,
      statDelta: errorsPrevented > 0 ? `▼ ${errorsPrevented} alerts` : '▲ 100% stable',
      deltaColor: errorsPrevented > 0 ? 'text-[#FF7B7B]' : 'text-[#D7FF64]',
      sparkColor: '#FF7B7B',
    },
  ];

  // Live Activity Feed matching Reference 1 style
  const defaultActivities = [
    { actor: 'Atlas', desc: 'closed 48 support tickets', time: '2m' },
    { actor: 'Scout', desc: 'indexed 1.2k new pages', time: '4m' },
    { actor: 'Nova', desc: 'hit a rate limit on 3 runs', time: '7m', isAlert: true },
    { actor: 'Clerk', desc: 'reconciled 212 invoices', time: '14m' },
    { actor: 'Scout', desc: 'paused 2 scheduled crawls', time: '25m' },
  ];

  const liveActivities =
    recentLogs.length > 0
      ? recentLogs.slice(0, 5).map((log, idx) => ({
          actor: log.user_email?.split('@')[0] || (idx % 2 === 0 ? 'Atlas' : 'Scout'),
          desc: log.description || 'verified employee record mutation',
          time: formatTimeAgo(log.timestamp),
          isAlert: log.action === 'DELETE' || log.action?.includes('ERROR'),
        }))
      : defaultActivities;

  const currentDateStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="space-y-6 animate-fade-in text-white select-none pb-12">
      {/* ── 1. Top Header (Hi, Mike! Your agents are busy today) ─── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight">
            Hi, {user?.full_name?.split(' ')[0] || 'Mike'}! Your agents are busy today
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-[#D7FF64] animate-pulse" />
            <p className="text-xs text-[#8A8594] font-medium font-sans">
              {currentDateStr} · {summary?.active_employees || totalEmployees || 6} agents running
            </p>
          </div>
        </div>

        {/* Search, Time Filter Pills [Daily/Weekly/Monthly], Refresh & Avatar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A8594] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search runs, agents..."
              className="pl-8 pr-4 py-1.5 text-xs rounded-full bg-[#14121A] border border-[#2B2735] text-white placeholder-[#8A8594] focus:outline-none focus:border-[#D7FF64] transition-all w-44 sm:w-56"
            />
          </div>

          {/* Segmented Control: [Daily] [Weekly] [Monthly] */}
          <div className="flex items-center p-0.5 rounded-full bg-[#14121A] border border-[#2B2735]">
            {['daily', 'weekly', 'monthly'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1 rounded-full text-2xs font-semibold capitalize transition-all ${
                  period === p
                    ? 'bg-[#D7FF64] text-[#0E0716] font-extrabold shadow-sm'
                    : 'text-[#8A8594] hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Sync / Refresh Button */}
          <button
            onClick={onTriggerScan}
            disabled={scanning}
            className="w-8 h-8 rounded-full bg-[#14121A] border border-[#2B2735] text-[#8A8594] hover:text-[#D7FF64] hover:border-[#D7FF64] flex items-center justify-center transition-all shadow-sm"
            title="Trigger automated quality audit"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-[#D7FF64]' : ''}`} />
          </button>

          {/* Lime Circle Avatar */}
          <div
            onClick={() => navigate('/settings')}
            className="w-8 h-8 rounded-full bg-[#D7FF64] text-[#0E0716] font-display font-black text-xs flex items-center justify-center cursor-pointer shadow-lime-glow"
            title={user?.email || 'Administrator'}
          >
            {user?.full_name?.charAt(0) || 'M'}
          </div>
        </div>
      </div>

      {/* ── 2. Dual Column Section: Left (Hero + 3 Cards) & Right (Active Agents + Live Activity) ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* ── LEFT SECTION (75% / 9 cols) ── */}
        <div className="xl:col-span-8 2xl:col-span-9 flex flex-col justify-between gap-6">
          {/* Iconic Electric Lime Hero Card */}
          <div className="rounded-3xl bg-[#D7FF64] text-[#0E0716] p-7 sm:p-8 relative overflow-hidden shadow-[0_12px_40px_rgba(215,255,100,0.18)] flex flex-col justify-between min-h-[260px]">
            {/* Background Concentric Circular Lines Pattern */}
            <div className="absolute right-4 top-0 bottom-0 w-80 pointer-events-none opacity-20">
              <svg viewBox="0 0 200 200" className="w-full h-full">
                <circle cx="150" cy="100" r="40" fill="none" stroke="#0E0716" strokeWidth="1.5" />
                <circle cx="150" cy="100" r="65" fill="none" stroke="#0E0716" strokeWidth="1.5" />
                <circle cx="150" cy="100" r="90" fill="none" stroke="#0E0716" strokeWidth="1.5" />
                <circle cx="150" cy="100" r="115" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              </svg>
            </div>

            {/* Top row: Tasks completed today & Circular Progress Ring */}
            <div className="relative z-10 flex items-start justify-between">
              <div className="space-y-1">
                <span className="text-xs font-mono font-bold tracking-tight text-[#160A22]/80 uppercase">
                  Tasks completed today
                </span>
                <div className="font-display font-black text-5xl sm:text-6xl text-[#0E0716] tracking-tight mt-1">
                  {(totalChecks || 1284).toLocaleString()}
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E0716]/10 text-[#0E0716] text-xs font-mono font-bold mt-2">
                  <span>↗</span>
                  <span>+18% vs yesterday</span>
                </div>
              </div>

              {/* Circular Gauge Ring: "86% daily goal" */}
              <div className="relative w-28 h-28 flex items-center justify-center flex-shrink-0">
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
                    strokeDashoffset={276.46 * (1 - Math.min(overallScore || 86, 100) / 100)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-display font-black text-2xl text-[#0E0716]">
                    {overallScore || 86}%
                  </span>
                  <span className="text-3xs font-mono text-[#0E0716]/80 leading-none">
                    daily goal
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom: "Watch live runs ▶" Button */}
            <div className="relative z-10 pt-4">
              <button
                onClick={() => navigate('/validation-lab')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E0716] text-white font-display font-bold text-xs hover:bg-black transition-all shadow-md group"
              >
                <span>Watch live runs</span>
                <span className="w-5 h-5 rounded-full bg-[#D7FF64] text-[#0E0716] flex items-center justify-center text-xs transition-transform group-hover:scale-110">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
              </button>
            </div>
          </div>

          {/* ── 3 Middle Cards: Area Chart + Success Rate + Runs Activity ── */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Middle Card 1: Token Usage Area Chart */}
            <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card flex flex-col justify-between">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-display font-black text-xl text-white">
                    $1,842 <span className="text-3xs text-[#8A8594] font-mono">this month</span>
                  </span>
                </div>
                <p className="text-3xs text-[#8A8594] mt-0.5">Token usage · last 7 days</p>

                {/* Segmented Filter Pills: [Tokens] [Cost] [Latency] */}
                <div className="flex items-center gap-1 mt-3">
                  {['tokens', 'cost', 'latency'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setTokenTab(tab)}
                      className={`px-2.5 py-1 rounded-lg text-3xs font-mono capitalize tracking-wide transition-all ${
                        tokenTab === tab
                          ? 'bg-[#D7FF64] text-[#0E0716] font-extrabold'
                          : 'bg-[#1C1824] text-[#8A8594] hover:text-white'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              </div>

              {/* Area Chart with Floating Tooltip Badge ("4.8M tokens") */}
              <div className="relative h-28 w-full pt-2">
                {/* Floating Tooltip Callout matching Reference 1 */}
                <div className="absolute top-1 right-8 z-10 flex flex-col items-center pointer-events-none">
                  <div className="px-2 py-0.5 rounded-md bg-[#242030] border border-[#3A344A] text-2xs font-mono text-white font-bold shadow-md">
                    4.8M tokens
                  </div>
                  <div className="w-px h-6 border-l border-dashed border-[#D7FF64]/60 mt-0.5" />
                </div>

                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="limeGlow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#D7FF64" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#D7FF64" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#6B6575', fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#6B6575', fontSize: 9 }}
                      domain={[60, 100]}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#181622',
                        borderColor: '#2D273A',
                        borderRadius: '0.75rem',
                        color: '#D7FF64',
                        fontSize: '11px',
                        fontFamily: 'monospace',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey={
                        tokenTab === 'tokens'
                          ? 'tokens'
                          : tokenTab === 'cost'
                          ? 'validity'
                          : 'completeness'
                      }
                      stroke="#D7FF64"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#limeGlow)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Middle Card 2: Success Rate Semi-Circle Gauge */}
            <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card flex flex-col justify-between text-center">
              <div>
                <h3 className="font-display font-bold text-sm text-white">Success Rate</h3>
                <p className="text-3xs text-[#8A8594]">Last 7 days</p>
              </div>

              {/* Semi-Circle SVG Arc */}
              <div className="relative w-40 h-24 mx-auto my-1 flex items-end justify-center">
                <svg viewBox="0 0 100 55" className="w-full h-full overflow-visible">
                  <path
                    d="M 10 50 A 40 40 0 0 1 90 50"
                    fill="none"
                    stroke="#231F2E"
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 10 50 A 40 40 0 0 1 90 50"
                    fill="none"
                    stroke="#D7FF64"
                    strokeWidth="9"
                    strokeDasharray="125.6"
                    strokeDashoffset={125.6 * (1 - 0.974)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute bottom-1 text-center">
                  <span className="font-display font-black text-2xl text-white">97.4%</span>
                  <span className="block text-3xs text-[#8A8594] font-mono mt-0.5">
                    all runs succeeded
                  </span>
                </div>
              </div>

              {/* Bottom stats: 1,247 OK · 32 Failed */}
              <div className="flex items-center justify-center gap-4 text-3xs font-mono pt-3 border-t border-[#231F2E]">
                <span className="flex items-center gap-1.5 text-[#D7FF64]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D7FF64]" />
                  1,247 OK
                </span>
                <span className="flex items-center gap-1.5 text-[#FF7070]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF7070]" />
                  32 Failed
                </span>
              </div>
            </div>

            {/* Middle Card 3: Runs Activity Heatmap Matrix */}
            <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card flex flex-col justify-between">
              <div>
                <h3 className="font-display font-bold text-sm text-white">Runs Activity</h3>
                <p className="text-3xs text-[#8A8594]">Last 6 weeks</p>
              </div>

              <div className="py-2 space-y-1.5">
                {/* Days of week header: S M T W T F S */}
                <div className="grid grid-cols-7 gap-1.5 text-center text-4xs font-mono text-[#8A8594]">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                    <span key={idx}>{d}</span>
                  ))}
                </div>

                {/* 5 Rows Matrix of Rounded Squares */}
                {heatmapMatrix.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-7 gap-1.5">
                    {row.map((cellVal, cIdx) => (
                      <div
                        key={cIdx}
                        className={`h-4 rounded-md transition-all ${getHeatmapColor(cellVal)}`}
                        title={`Activity level: ${cellVal}`}
                      />
                    ))}
                  </div>
                ))}
              </div>

              {/* Legend: Less ■ ■ ■ ■ More */}
              <div className="flex items-center justify-between text-4xs font-mono text-[#8A8594] pt-2 border-t border-[#231F2E]">
                <span>Less</span>
                <div className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#221F2B]" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#485915]" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#93AF32]" />
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#D7FF64]" />
                </div>
                <span>More</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT SECTION (25% / 3-4 cols): Active Agents (Top) & LIVE ACTIVITY (Bottom) ── */}
        <div className="xl:col-span-4 2xl:col-span-3 flex flex-col gap-6">
          {/* Top Right Card: Active Agents */}
          <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-white">Active Agents</h3>
              <button
                onClick={() => navigate('/employees')}
                className="text-2xs font-mono font-bold text-[#D7FF64] hover:underline"
              >
                See All
              </button>
            </div>

            {/* 4 Agent Rows */}
            <div className="space-y-3.5">
              {agents.map((agent) => (
                <div key={agent.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-full ${agent.avatarBg} font-display font-black text-xs flex items-center justify-center flex-shrink-0`}
                    >
                      {agent.letter}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-white leading-tight">{agent.name}</p>
                      <p className="text-3xs text-[#8A8594]">{agent.model}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-3xs font-mono font-bold ${
                        agent.statusType === 'running'
                          ? 'bg-[#D7FF64]/15 text-[#D7FF64]'
                          : agent.statusType === 'idle'
                          ? 'bg-[#242030] text-[#8A8594]'
                          : 'bg-[#FF5555]/15 text-[#FF7B7B]'
                      }`}
                    >
                      ● {agent.status}
                    </span>
                    <span className="block text-3xs font-mono text-[#8A8594] mt-0.5">
                      {agent.tasks}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Right Card: ● LIVE ACTIVITY */}
          <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card flex-1 flex flex-col justify-between">
            <div className="space-y-3">
              <span className="text-2xs font-mono font-bold text-[#D7FF64] uppercase tracking-wider block">
                ● LIVE ACTIVITY
              </span>
              <div className="space-y-2 text-2xs font-mono text-[#A19BAA]">
                {liveActivities.map((act, idx) => (
                  <p key={idx} className="leading-relaxed">
                    <span
                      className={`font-bold ${
                        act.isAlert ? 'text-[#FF7B7B]' : 'text-white'
                      }`}
                    >
                      {act.actor}
                    </span>{' '}
                    {act.desc} ·{' '}
                    <span className="text-[#6B6575]">{act.time}</span>
                  </p>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-[#231F2E] mt-3">
              <span className="text-4xs font-mono text-[#6B6575] uppercase tracking-wider">
                Telemetry active · 0 latency
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Bottom Row: 4 Sparkline Cards & Model Distribution ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Sparkline Card 1: Atlas */}
        <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#E8D568] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                A
              </div>
              <span className="text-xs font-bold text-white">Atlas</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">08:42 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-2xl text-white">312 tasks</div>
            <span className="text-3xs font-mono text-[#D7FF64]">▲ 12% this hour</span>
          </div>

          {/* Electric Lime Sparkline */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkLime" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D7FF64" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#D7FF64" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <path
                d="M 0 28 Q 15 20, 25 24 T 45 15 T 65 22 T 85 10 T 100 5"
                fill="none"
                stroke="#D7FF64"
                strokeWidth="2"
              />
              <path
                d="M 0 28 Q 15 20, 25 24 T 45 15 T 65 22 T 85 10 T 100 5 L 100 35 L 0 35 Z"
                fill="url(#sparkLime)"
              />
              <circle cx="100" cy="5" r="3" fill="#D7FF64" />
            </svg>
          </div>
        </div>

        {/* Sparkline Card 2: Scout */}
        <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#7E9DFF] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                S
              </div>
              <span className="text-xs font-bold text-white">Scout</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">08:05 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-2xl text-white">208 tasks</div>
            <span className="text-3xs font-mono text-[#C5BFD0]">• steady</span>
          </div>

          {/* Silver/White Sparkline */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkSilver" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <path
                d="M 0 30 Q 15 15, 25 28 T 45 12 T 65 25 T 85 14 T 100 8"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <path
                d="M 0 30 Q 15 15, 25 28 T 45 12 T 65 25 T 85 14 T 100 8 L 100 35 L 0 35 Z"
                fill="url(#sparkSilver)"
              />
              <circle cx="100" cy="8" r="3" fill="#FFFFFF" />
            </svg>
          </div>
        </div>

        {/* Sparkline Card 3: Nova */}
        <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#FF7B7B] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                N
              </div>
              <span className="text-xs font-bold text-white">Nova</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">08:32 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-2xl text-white">12 tasks</div>
            <span className="text-3xs font-mono text-[#FF7B7B]">▼ 3 failed runs</span>
          </div>

          {/* Coral/Red Sparkline */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkCoral" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FF7B7B" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#FF7B7B" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <path
                d="M 0 25 Q 15 12, 30 32 T 55 18 T 75 30 T 90 12 T 100 24"
                fill="none"
                stroke="#FF7B7B"
                strokeWidth="2"
              />
              <path
                d="M 0 25 Q 15 12, 30 32 T 55 18 T 75 30 T 90 12 T 100 24 L 100 35 L 0 35 Z"
                fill="url(#sparkCoral)"
              />
              <circle cx="100" cy="24" r="3" fill="#FF7B7B" />
            </svg>
          </div>
        </div>

        {/* Card 4: Model Distribution (Share of runs) */}
        <div className="rounded-3xl bg-[#131118] border border-[#242030] p-5 shadow-card flex flex-col justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-white">Model Distribution</h3>
            <p className="text-3xs text-[#8A8594]">Share of runs</p>

            <div className="space-y-2 mt-3 text-3xs font-mono">
              <div>
                <div className="flex justify-between text-white mb-1">
                  <span>GPT-5</span>
                  <span>46%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#D7FF64] rounded-full" style={{ width: '46%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-white mb-1">
                  <span>Claude Folio 3</span>
                  <span>31%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#8CA2FF] rounded-full" style={{ width: '31%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-white mb-1">
                  <span>Claude Haiku</span>
                  <span>15%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#FFDE8A] rounded-full" style={{ width: '15%' }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-white mb-1">
                  <span>Other</span>
                  <span>8%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#484452] rounded-full" style={{ width: '8%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
