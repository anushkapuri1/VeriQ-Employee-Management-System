import React, { useState, useEffect } from 'react';
import {
  Award,
  RotateCw,
  GitPullRequest,
  CheckCircle2,
  TrendingUp,
  Target,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { tqmAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import Card from '../components/ui/Card';
import MetricCard from '../components/ui/MetricCard';
import ChartCard from '../components/ui/ChartCard';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Skeleton from '../components/ui/Skeleton';

export default function TqmStudio() {
  const [activeTab, setActiveTab] = useState('pdca'); // 'pdca' | 'fishbone' | 'pareto' | 'improvement'
  const [pdcaStages, setPdcaStages] = useState([]);
  const [paretoData, setParetoData] = useState([]);
  const [improvementData, setImprovementData] = useState(null);
  const [selectedStage, setSelectedStage] = useState(0);
  const [loading, setLoading] = useState(true);

  const { isDark } = useTheme();
  const toast = useToast();

  const chartGridColor = isDark ? '#2E2A3D' : '#E8E2D2';
  const chartTickColor = isDark ? '#A19BAA' : '#736E7A';
  const tooltipBg = isDark ? '#181622' : '#24152F';
  const tooltipBorder = isDark ? '#2E2A3D' : '#321D42';

  useEffect(() => {
    const loadTqm = async () => {
      try {
        setLoading(true);
        const [pdcaRes, paretoRes, impRes] = await Promise.all([
          tqmAPI.getPdca(),
          tqmAPI.getPareto(),
          tqmAPI.getImprovement(),
        ]);
        setPdcaStages(pdcaRes.data.stages || []);
        setParetoData(paretoRes.data.pareto || []);
        setImprovementData(impRes.data);
      } catch {
        toast.error('Failed to load TQM analytics');
      } finally {
        setLoading(false);
      }
    };
    loadTqm();
  }, [toast]);

  if (loading && !improvementData) {
    return (
      <div className="space-y-6">
        <Skeleton variant="card" count={3} />
      </div>
    );
  }

  // Fishbone Root Cause Analysis Data Structure
  const fishboneCategories = [
    {
      category: 'People / Operators',
      color: '#B9A3FF',
      causes: [
        'Fatigue during repetitive bulk entry',
        'Lack of formal data governance training',
        'Typographical errors in complex email domains',
      ],
    },
    {
      category: 'Methods / Process',
      color: '#58D6C5',
      causes: [
        'Absence of mandatory pre-commit verification gates',
        'Unstandardized department naming across branches',
        'Undefined format mask standards for legacy records',
      ],
    },
    {
      category: 'Technology / Infrastructure',
      color: '#D7FF64',
      causes: [
        'Permissive database column constraints in legacy systems',
        'No client-side real-time regex matching feedback',
        'Lack of automated nightly anomaly detection sweeps',
      ],
    },
    {
      category: 'Inputs / Data Feeds',
      color: '#FF735C',
      causes: [
        'Dirty third-party CSV spreadsheet imports',
        'Duplicate records from disparate legacy databases',
        'Future dated records entered during anticipatory hiring',
      ],
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory">
            Total Quality Management (TQM) Studio
          </h2>
          <p className="text-[13.5px] text-muted mt-1">
            Operational quality engineering frameworks applying Deming's Continuous Improvement principles to workforce data
          </p>
        </div>

        {/* Studio Sub-Navigation Tabs */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm">
          {[
            { id: 'pdca', label: 'PDCA Cycle' },
            { id: 'fishbone', label: 'Root Cause (Fishbone)' },
            { id: 'pareto', label: 'Pareto Analysis' },
            { id: 'improvement', label: 'Continuous Improvement' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-xl font-display text-[13.5px] font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-plum-900 text-lime shadow-sm'
                  : 'text-muted hover:text-charcoal dark:hover:text-ivory'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── MODULE A: PDCA Deming Cycle ──────────────────────── */}
      {activeTab === 'pdca' && (
        <div className="space-y-6">
          <Card
            title="The Plan-Do-Check-Act (PDCA) Operational Cycle"
            subtitle="Iterative four-stage management framework implemented across VeriQ workflows"
            className="bg-white dark:bg-charcoal-800"
          >
            {/* Interactive Connected Steps / Quadrants */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
              {pdcaStages.map((stage, idx) => {
                const isSelected = selectedStage === idx;
                return (
                  <button
                    key={stage.stage}
                    onClick={() => setSelectedStage(idx)}
                    className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-plum-900 text-ivory border-lime shadow-lime-glow -translate-y-1'
                        : 'bg-ivory-50 dark:bg-charcoal-700/50 border-canvas-border dark:border-charcoal-600 hover:border-plum-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className="font-mono text-[12px] font-extrabold px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: isSelected ? '#D7FF64' : stage.color,
                            color: '#24152F',
                          }}
                        >
                          STAGE {idx + 1}: {stage.stage}
                        </span>
                        <RotateCw
                          className={`w-4 h-4 ${
                            isSelected ? 'text-lime animate-spin' : 'text-muted'
                          }`}
                        />
                      </div>
                      <h4
                        className={`font-display font-bold text-[15px] ${
                          isSelected ? 'text-ivory' : 'text-charcoal-900 dark:text-ivory'
                        }`}
                      >
                        {stage.name}
                      </h4>
                    </div>
                    <div
                      className={`text-[12px] font-mono mt-4 pt-3 border-t ${
                        isSelected
                          ? 'border-plum-800 text-muted-light'
                          : 'border-canvas-border dark:border-charcoal-600 text-muted'
                      }`}
                    >
                      Click to inspect VeriQ mapping →
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Stage Detail Panel */}
            {pdcaStages[selectedStage] && (
              <div className="mt-6 p-6 rounded-2xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 space-y-4 animate-scale-up">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-plum-900 text-lime font-mono text-base font-bold flex items-center justify-center">
                    {pdcaStages[selectedStage].stage[0]}
                  </div>
                  <div>
                    <h4 className="font-display font-bold text-[17px] text-charcoal-900 dark:text-ivory">
                      {pdcaStages[selectedStage].stage} Phase: {pdcaStages[selectedStage].name}
                    </h4>
                    <p className="text-[13px] text-muted mt-0.5">
                      {pdcaStages[selectedStage].description}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1.5">
                  <span className="font-mono text-[12px] uppercase text-teal font-bold tracking-wider">
                    Operational Implementation in VeriQ
                  </span>
                  <p className="text-[13.5px] text-charcoal-800 dark:text-ivory-100 font-medium leading-relaxed">
                    {pdcaStages[selectedStage].veri_q_implementation}
                  </p>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── MODULE B: Root Cause Fishbone Diagram ────────────── */}
      {activeTab === 'fishbone' && (
        <Card
          title="Ishikawa (Fishbone) Root Cause Defect Breakdown"
          subtitle="Systematic categorization of causal factors introducing errors into employee records"
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            {fishboneCategories.map((cat, idx) => (
              <div
                key={idx}
                className="p-5 rounded-2xl border border-canvas-border dark:border-charcoal-700 bg-ivory-50 dark:bg-charcoal-700/40 space-y-3"
              >
                <div className="flex items-center gap-2.5 pb-2 border-b border-canvas-border dark:border-charcoal-600">
                  <div
                    className="w-3.5 h-3.5 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <h4 className="font-display font-bold text-[15px] text-charcoal-900 dark:text-ivory">
                    {cat.category}
                  </h4>
                </div>

                <ul className="space-y-2 text-[13.5px]">
                  {cat.causes.map((cause, cIdx) => (
                    <li
                      key={cIdx}
                      className="flex items-start gap-2 text-charcoal-700 dark:text-ivory-200"
                    >
                      <span className="font-mono text-muted mt-0.5">•</span>
                      <span className="leading-relaxed">{cause}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 rounded-xl bg-plum-900 text-ivory text-[13px] flex items-center justify-between gap-4">
            <span className="font-medium text-ivory-200 leading-relaxed">
              VeriQ Countermeasure Strategy: Implement fail-safe validation barriers to prevent all 4 causal pathways from reaching database persistence.
            </span>
            <Badge variant="teal">TQM Aligned</Badge>
          </div>
        </Card>
      )}

      {/* ── MODULE C: Pareto Analysis ────────────────────────── */}
      {activeTab === 'pareto' && (
        <ChartCard
          title="Pareto 80/20 Defect Analysis"
          subtitle="Distinguishing the 'Vital Few' quality issues from the 'Trivial Many'"
          className="bg-white dark:bg-charcoal-800"
          headerExtra={<Badge variant="lime">TQM 80/20 Rule</Badge>}
        >
          <div className="h-80 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paretoData} margin={{ top: 20, right: 30, left: -10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartGridColor} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: chartTickColor, fontSize: 12 }}
                  interval={0}
                  angle={-10}
                  textAnchor="end"
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  stroke={chartTickColor}
                  tick={{ fill: chartTickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  stroke="#FF735C"
                  tick={{ fill: chartTickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.75rem',
                    color: '#F8F5ED',
                    fontSize: '12.5px',
                    fontFamily: 'JetBrains Mono',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
                  }}
                  itemStyle={{ color: '#F8F5ED' }}
                  labelStyle={{ color: '#D7FF64', fontWeight: 'bold' }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="count"
                  fill="#B9A3FF"
                  radius={[8, 8, 0, 0]}
                  name="Defect Occurrences"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cumulative_pct"
                  stroke="#FF735C"
                  strokeWidth={3}
                  dot={{ fill: '#FF735C', r: 5 }}
                  name="Cumulative Contribution (%)"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 text-[13.5px] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="font-bold text-charcoal dark:text-ivory">80/20 Rule Interpretation:</span>
              <p className="text-muted text-[13px] mt-0.5">
                Targeting Missing Fields and Email Syntax eliminates ~78% of all data defects across the enterprise.
              </p>
            </div>
            <Badge variant="lime">Vital Few Priority</Badge>
          </div>
        </ChartCard>
      )}

      {/* ── MODULE D: Continuous Improvement Roadmap ─────────── */}
      {activeTab === 'improvement' && improvementData && (
        <div className="space-y-6">
          {/* Target vs Actual Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Object.entries(improvementData.targets || {}).map(([metric, targetVal]) => {
              const lower = metric.toLowerCase();
              let variant = 'default';
              if (lower.includes('completeness')) variant = 'lavender';
              else if (lower.includes('validity')) variant = 'mint';
              else if (lower.includes('uniqueness')) variant = 'yellow';
              else if (lower.includes('consistency')) variant = 'coral';

              return (
                <MetricCard
                  key={metric}
                  title={metric}
                  value={`${targetVal}%`}
                  subtitle="TQM Baseline Target"
                  variant={variant}
                  icon={Target}
                  badge={{ label: 'Standard', variant: 'teal' }}
                />
              );
            })}
          </div>

          {/* Improvement Initiatives Table */}
          <Card
            title="Active Quality Initiatives Roadmap"
            subtitle="Prioritized corrective actions driving continuous precision"
            noPadding
            className="bg-white dark:bg-charcoal-800 overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13.5px] border-collapse">
                <thead>
                  <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] uppercase tracking-wider text-muted font-bold">
                    <th className="py-3.5 px-4 font-bold">Initiative</th>
                    <th className="py-3.5 px-4 font-bold">PDCA Phase</th>
                    <th className="py-3.5 px-4 font-bold">Category</th>
                    <th className="py-3.5 px-4 font-bold">Measured Impact</th>
                    <th className="py-3.5 px-4 font-bold">Deployment Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60">
                  {improvementData.improvements?.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-bold text-[13.5px] text-charcoal-900 dark:text-ivory">
                        {item.title}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant="lime">{item.phase}</Badge>
                      </td>
                      <td className="py-3.5 px-4 text-muted font-medium text-[13px]">{item.category}</td>
                      <td className="py-3.5 px-4 text-teal-dark dark:text-teal font-semibold text-[13.5px]">
                        {item.impact}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={item.status === 'Implemented' ? 'teal' : 'lavender'}>
                          {item.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
