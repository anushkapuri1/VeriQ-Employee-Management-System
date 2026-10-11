import React, { useState } from 'react';
import {
  Search,
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Play,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  ChevronRight,
  Activity,
  Layers,
  ShieldCheck,
  Zap,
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
  deptDist,
  qualityTrends,
  recentLogs,
  recentEmployees,
  scanning,
  onTriggerScan,
  navigate,
}) {
  const [period, setPeriod] = useState('daily');
  const [tokenTab, setTokenTab] = useState('tokens');

  // Live real data fallbacks
  const totalEmployees = summary?.total_employees || 15;
  const completeRecords = summary?.complete_records || 15;
  const errorsPrevented = summary?.validation_errors_prevented || 12;
  const overallScore = summary?.quality_score ?? 86;

  // Token Usage / Accuracy Area Chart matching Image 2
  const tokenData = [
    { date: 'Jul 22', tokens: 180 },
    { date: 'Jul 23', tokens: 230 },
    { date: 'Jul 24', tokens: 210 },
    { date: 'Jul 25', tokens: 340 },
    { date: 'Jul 26', tokens: 390 },
    { date: 'Jul 27', tokens: 460 },
    { date: 'Jul 28', tokens: 486 },
  ];

  // 6-week heatmap grid matrix matching Image 2 (5 rows x 7 columns)
  // Values: 0 = very dark, 1 = low lime, 2 = medium lime, 3 = bright lime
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
        return 'bg-[#D7FF64] shadow-[0_0_8px_rgba(215,255,100,0.5)]';
      case 2:
        return 'bg-[#98B834]';
      case 1:
        return 'bg-[#4B5E14]';
      default:
        return 'bg-[#23202C]';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-white select-none pb-12">
      {/* ── Top Header matching Image 2 ─────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight">
            Hi, Mike! Your agents are busy today
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <span className="w-2 h-2 rounded-full bg-[#D7FF64] animate-pulse" />
            <p className="text-xs text-[#8A8594] font-medium">
              Tuesday, July 28 · 6 agents running
            </p>
          </div>
        </div>

        {/* Search, Time Filters, Refresh, User Profile */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8A8594] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search runs, agents..."
              className="pl-8 pr-4 py-1.5 text-xs rounded-full bg-[#14121A] border border-[#2B2735] text-white placeholder-[#8A8594] focus:outline-none focus:border-[#D7FF64] transition-all w-44 sm:w-56"
            />
          </div>

          {/* Period Toggle Pills: [Daily] [Weekly] [Monthly] */}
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

          {/* Refresh / Scan Button */}
          <button
            onClick={onTriggerScan}
            disabled={scanning}
            className="w-8 h-8 rounded-full bg-[#14121A] border border-[#2B2735] text-[#8A8594] hover:text-[#D7FF64] hover:border-[#D7FF64] flex items-center justify-center transition-all shadow-sm"
            title="Trigger Automated Quality Scan"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-[#D7FF64]' : ''}`} />
          </button>

          {/* Neon Circle Avatar */}
          <div
            onClick={() => navigate('/settings')}
            className="w-8 h-8 rounded-full bg-[#D7FF64] text-[#0E0716] font-display font-black text-xs flex items-center justify-center cursor-pointer shadow-lime-glow"
            title="Account Profile"
          >
            M
          </div>
        </div>
      </div>

      {/* ── Main Top Section: Hero Card (Left) + Active Agents (Right) ─ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 Columns): The Iconic Solid Electric Lime Hero Card */}
        <div className="lg:col-span-2 rounded-3xl bg-[#D7FF64] text-[#0E0716] p-6 sm:p-8 relative overflow-hidden shadow-[0_12px_40px_rgba(215,255,100,0.2)] flex flex-col justify-between min-h-[260px]">
          {/* Background Concentric Circular Lines Pattern */}
          <div className="absolute right-0 top-0 bottom-0 w-80 pointer-events-none opacity-20">
            <svg viewBox="0 0 200 200" className="w-full h-full">
              <circle cx="150" cy="100" r="40" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="150" cy="100" r="65" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="150" cy="100" r="90" fill="none" stroke="#0E0716" strokeWidth="1.5" />
              <circle cx="150" cy="100" r="115" fill="none" stroke="#0E0716" strokeWidth="1.5" />
            </svg>
          </div>

          <div className="relative z-10 flex items-start justify-between">
            <div className="space-y-1">
              <span className="text-xs font-mono font-bold tracking-tight text-[#160A22]/80 uppercase">
                Tasks completed today
              </span>
              <div className="font-display font-black text-5xl sm:text-6xl text-[#0E0716] tracking-tight mt-1">
                1,284
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0E0716]/10 text-[#0E0716] text-xs font-mono font-bold mt-2">
                <ArrowUpRight className="w-3.5 h-3.5" />
                +18% vs yesterday
              </div>
            </div>

            {/* Circular Progress Meter matching Image 2 */}
            <div className="relative w-24 h-24 flex items-center justify-center flex-shrink-0">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="48"
                  cy="48"
                  r="38"
                  stroke="#C1EA4F"
                  strokeWidth="7"
                  fill="transparent"
                />
                <circle
                  cx="48"
                  cy="48"
                  r="38"
                  stroke="#0E0716"
                  strokeWidth="7"
                  fill="transparent"
                  strokeDasharray="238.7"
                  strokeDashoffset={238.7 * (1 - 0.86)}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display font-black text-lg text-[#0E0716]">86%</span>
                <span className="text-3xs font-mono text-[#0E0716]/70 leading-none">daily goal</span>
              </div>
            </div>
          </div>

          {/* Action Button: "Watch live runs →" */}
          <div className="relative z-10 pt-4">
            <button
              onClick={() => navigate('/validation-lab')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0E0716] text-[#D7FF64] font-display font-bold text-xs hover:bg-black transition-all shadow-md group"
            >
              <span>Watch live runs</span>
              <span className="w-4 h-4 rounded-full bg-[#D7FF64] text-[#0E0716] flex items-center justify-center text-2xs transition-transform group-hover:translate-x-0.5">
                →
              </span>
            </button>
          </div>
        </div>

        {/* Right (1 Column): Active Agents List + Live Activity Feed */}
        <div className="lg:col-span-1 rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-white">Active Agents</h3>
              <button
                onClick={() => navigate('/employees')}
                className="text-2xs font-mono font-bold text-[#D7FF64] hover:underline"
              >
                See All
              </button>
            </div>

            {/* 4 Agent Items matching Image 2 */}
            <div className="space-y-3">
              {[
                {
                  letter: 'A',
                  name: 'Atlas',
                  model: 'GPT-5',
                  status: 'Running',
                  cost: '11.2 tasks',
                  color: 'bg-[#D7FF64] text-[#0E0716]',
                  pill: 'bg-[#D7FF64]/15 text-[#D7FF64]',
                },
                {
                  letter: 'S',
                  name: 'Scout',
                  model: 'Claude Fable 5',
                  status: 'Running',
                  cost: '208 tasks',
                  color: 'bg-[#8CA2FF] text-[#0E0716]',
                  pill: 'bg-[#D7FF64]/15 text-[#D7FF64]',
                },
                {
                  letter: 'C',
                  name: 'Clerk',
                  model: 'Claude Haiku',
                  status: 'Idle',
                  cost: '14 tasks',
                  color: 'bg-[#FFDE8A] text-[#0E0716]',
                  pill: 'bg-[#4B5563]/30 text-[#9CA3AF]',
                },
                {
                  letter: 'N',
                  name: 'Nova',
                  model: 'GPT-5',
                  status: 'Error',
                  cost: '12 tasks',
                  color: 'bg-[#FFA8A8] text-[#0E0716]',
                  pill: 'bg-[#EF4444]/20 text-[#F87171]',
                },
              ].map((agent, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-7 h-7 rounded-full ${agent.color} font-display font-bold text-xs flex items-center justify-center flex-shrink-0`}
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
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-3xs font-mono font-bold ${agent.pill}`}
                    >
                      ● {agent.status}
                    </span>
                    <span className="block text-3xs font-mono text-[#8A8594] mt-0.5">
                      {agent.cost}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ● LIVE ACTIVITY Stream matching Image 2 */}
          <div className="mt-5 pt-4 border-t border-[#231F2E] space-y-2">
            <span className="text-3xs font-mono font-bold text-[#D7FF64] uppercase tracking-wider block">
              ● LIVE ACTIVITY
            </span>
            <div className="space-y-1.5 text-2xs font-mono text-[#A19BAA]">
              <p className="truncate">
                <span className="text-white font-bold">Atlas:</span> closed 48 support tickets · 2m
              </p>
              <p className="truncate">
                <span className="text-white font-bold">Scout:</span> indexed 1.2k new pages · 4m
              </p>
              <p className="truncate">
                <span className="text-[#F87171] font-bold">Nova:</span> hit a rate limit on 3 runs · 7m
              </p>
              <p className="truncate">
                <span className="text-white font-bold">Clerk:</span> reconciled 212 invoices · 14m
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Middle Row: Token Usage + Success Rate + Runs Activity ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: Token Usage Area Chart with Glow Gradient */}
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card flex flex-col justify-between">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-display font-black text-xl text-white">$1,842</span>
              <span className="text-3xs text-[#8A8594] font-mono">this month</span>
            </div>
            <p className="text-3xs text-[#8A8594] mt-0.5">Token usage · last 7 days</p>

            {/* Segmented Button: [Tokens] [Cost] [Latency] */}
            <div className="flex items-center gap-1 mt-3">
              {['tokens', 'cost', 'latency'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setTokenTab(tab)}
                  className={`px-2.5 py-1 rounded-lg text-3xs font-mono uppercase tracking-wider transition-all ${
                    tokenTab === tab
                      ? 'bg-[#D7FF64] text-[#0E0716] font-bold'
                      : 'bg-[#1C1824] text-[#8A8594] hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Area Chart with Gradient */}
          <div className="h-32 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tokenData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="limeGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D7FF64" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#D7FF64" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fill: '#6B6575', fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#6B6575', fontSize: 9 }} axisLine={false} tickLine={false} />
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
                  dataKey="tokens"
                  stroke="#D7FF64"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#limeGlow)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Card 2: Semi-Circle Arc Gauge (Success Rate) */}
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card flex flex-col justify-between text-center">
          <div>
            <h3 className="font-display font-bold text-sm text-white">Success Rate</h3>
            <p className="text-3xs text-[#8A8594]">Last 7 days</p>
          </div>

          {/* Semi-Circle SVG Arc */}
          <div className="relative w-36 h-20 mx-auto my-2 overflow-hidden flex items-end justify-center">
            <svg viewBox="0 0 100 50" className="w-full h-full">
              {/* Background Arc */}
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#252030"
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Electric Lime Progress Arc */}
              <path
                d="M 10 50 A 40 40 0 0 1 90 50"
                fill="none"
                stroke="#D7FF64"
                strokeWidth="10"
                strokeDasharray="125.6"
                strokeDashoffset={125.6 * (1 - 0.974)}
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute bottom-0 text-center">
              <span className="font-display font-black text-2xl text-white">97.4%</span>
              <span className="block text-4xs text-[#8A8594] font-mono">criteria connected</span>
            </div>
          </div>

          {/* Bottom stats: 1,247 OK · 33 Failed */}
          <div className="flex items-center justify-center gap-4 text-3xs font-mono pt-2 border-t border-[#231F2E]">
            <span className="flex items-center gap-1 text-[#D7FF64]">
              ● 1,247 OK
            </span>
            <span className="flex items-center gap-1 text-[#F87171]">
              ● 33 Failed
            </span>
          </div>
        </div>

        {/* Card 3: Runs Activity Heatmap Matrix */}
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card flex flex-col justify-between">
          <div>
            <h3 className="font-display font-bold text-sm text-white">Runs Activity</h3>
            <p className="text-3xs text-[#8A8594]">Last 6 weeks</p>
          </div>

          <div className="py-2 space-y-1.5">
            {/* Header: S M T W T F S */}
            <div className="grid grid-cols-7 gap-1.5 text-center text-4xs font-mono text-[#8A8594]">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                <span key={idx}>{d}</span>
              ))}
            </div>

            {/* Matrix of Rounded Squares */}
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
              <span className="w-2.5 h-2.5 rounded-xs bg-[#23202C]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#4B5E14]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#98B834]" />
              <span className="w-2.5 h-2.5 rounded-xs bg-[#D7FF64]" />
            </div>
            <span>More</span>
          </div>
        </div>
      </div>

      {/* ── Bottom Row: 3 Sparklines (Left) + Model Distribution (Right) ─ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Sparkline Card 1: Atlas */}
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#D7FF64] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                A
              </div>
              <span className="text-xs font-bold text-white">Atlas</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">00:42 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-xl text-white">
              312 <span className="text-2xs font-normal text-[#8A8594]">tasks</span>
            </div>
            <span className="text-3xs font-mono text-[#D7FF64]">↑ 10% this hour</span>
          </div>

          {/* Neon Lime Sparkline SVG */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkLime" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#D7FF64" stopOpacity={0.3} />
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
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#8CA2FF] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                S
              </div>
              <span className="text-xs font-bold text-white">Scout</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">00:05 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-xl text-white">
              208 <span className="text-2xs font-normal text-[#8A8594]">tasks</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">• steady</span>
          </div>

          {/* White / Silver Sparkline SVG */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkSilver" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.2} />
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
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-[#FFA8A8] text-[#0E0716] font-display font-bold text-xs flex items-center justify-center">
                N
              </div>
              <span className="text-xs font-bold text-white">Nova</span>
            </div>
            <span className="text-3xs font-mono text-[#8A8594]">00:52 AM</span>
          </div>

          <div>
            <div className="font-display font-black text-xl text-white">
              12 <span className="text-2xs font-normal text-[#8A8594]">tasks</span>
            </div>
            <span className="text-3xs font-mono text-[#F87171]">▼ 3 below max</span>
          </div>

          {/* Coral / Red Sparkline SVG */}
          <div className="h-14 w-full">
            <svg viewBox="0 0 100 35" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="sparkCoral" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#EF4444" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#EF4444" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <path
                d="M 0 25 Q 15 12, 30 32 T 55 18 T 75 30 T 90 12 T 100 24"
                fill="none"
                stroke="#EF4444"
                strokeWidth="2"
              />
              <path
                d="M 0 25 Q 15 12, 30 32 T 55 18 T 75 30 T 90 12 T 100 24 L 100 35 L 0 35 Z"
                fill="url(#sparkCoral)"
              />
              <circle cx="100" cy="24" r="3" fill="#EF4444" />
            </svg>
          </div>
        </div>

        {/* Card 4: Model Distribution Progress Bars */}
        <div className="rounded-3xl bg-[#131118] border border-[#262230] p-5 shadow-card flex flex-col justify-between">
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
                  <span>Claude Fable 5</span>
                  <span>28%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#8CA2FF] rounded-full" style={{ width: '28%' }} />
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
                  <span>11%</span>
                </div>
                <div className="h-1.5 rounded-full bg-[#231F2E] overflow-hidden">
                  <div className="h-full bg-[#6B6575] rounded-full" style={{ width: '11%' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
