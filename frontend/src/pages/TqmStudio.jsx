import React, { useState, useEffect, useCallback } from 'react';
import {
  RotateCw,
  Target,
  TrendingUp,
  Award,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Plus,
  Trash2,
  Edit3,
  Filter,
  Sparkles,
  Search,
  BarChart3,
  ListTodo,
  Info,
  ExternalLink,
  AlertTriangle,
  Check,
  X,
  Calendar,
  User,
  Clock,
  Layers,
  Activity,
  FileCheck2,
  GitPullRequest,
  RefreshCw,
  ChevronRight,
  AlertCircle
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
  Cell,
  Legend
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
import Modal from '../components/ui/Modal';
import Input from '../components/ui/Input';

export default function TqmStudio() {
  const [activeTab, setActiveTab] = useState('pdca'); // 'pdca' | 'fishbone' | 'pareto' | 'improvement'
  
  // Data states
  const [overview, setOverview] = useState(null);
  const [pdcaStages, setPdcaStages] = useState([]);
  const [selectedStageIndex, setSelectedStageIndex] = useState(0);
  const [fishboneData, setFishboneData] = useState({ categories: {}, total_causes: 0, conclusion: '', available_defects: [] });
  const [paretoData, setParetoData] = useState({ pareto: [], total_defects: 0, vital_few_categories: [] });
  const [initiativesData, setInitiativesData] = useState({ initiatives: [], counts: { all: 0, proposed: 0, in_progress: 0, under_review: 0, completed: 0 } });
  
  // Filter & Modals
  const [initStatusFilter, setInitStatusFilter] = useState('');
  const [initSearch, setInitSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Cause modal
  const [causeModalOpen, setCauseModalOpen] = useState(false);
  const [causeCategory, setCauseCategory] = useState('People');
  const [causeText, setCauseText] = useState('');
  const [causeDefectId, setCauseDefectId] = useState('');
  const [submittingCause, setSubmittingCause] = useState(false);

  // Conclusion modal
  const [conclusionModalOpen, setConclusionModalOpen] = useState(false);
  const [conclusionText, setConclusionText] = useState('');
  const [savingConclusion, setSavingConclusion] = useState(false);

  // Initiative modal
  const [initModalOpen, setInitModalOpen] = useState(false);
  const [editingInit, setEditingInit] = useState(null);
  const [initForm, setInitForm] = useState({
    title: '',
    problem_statement: '',
    root_cause: '',
    proposed_action: '',
    responsible_person: '',
    target_date: '',
    status: 'Proposed',
    expected_outcome: '',
    actual_outcome: '',
    pdca_phase: 'Plan',
    category: 'Data Accuracy'
  });
  const [submittingInit, setSubmittingInit] = useState(false);

  const { isDark } = useTheme();
  const toast = useToast();

  const chartGridColor = isDark ? '#2E2A3D' : '#E8E2D2';
  const chartTickColor = isDark ? '#A19BAA' : '#736E7A';
  const tooltipBg = isDark ? '#181622' : '#24152F';
  const tooltipBorder = isDark ? '#2E2A3D' : '#321D42';

  // Load all TQM data
  const loadAllTqmData = useCallback(async (showToast = false) => {
    try {
      setLoading(true);
      setError(null);
      const [ovRes, pdcaRes, fishRes, paretoRes, initRes] = await Promise.all([
        tqmAPI.getOverview(),
        tqmAPI.getPdca(),
        tqmAPI.getFishbone(),
        tqmAPI.getPareto(),
        tqmAPI.getInitiatives({
          status: initStatusFilter || undefined,
          search: initSearch || undefined,
        })
      ]);

      setOverview(ovRes.data);
      setPdcaStages(pdcaRes.data.stages || []);
      setFishboneData(fishRes.data || { categories: {}, total_causes: 0, conclusion: '', available_defects: [] });
      setConclusionText(fishRes.data.conclusion || '');
      setParetoData(paretoRes.data || { pareto: [], total_defects: 0, vital_few_categories: [] });
      setInitiativesData(initRes.data || { initiatives: [], counts: {} });

      if (showToast) {
        toast.success('TQM Workspace refreshed with latest database records');
      }
    } catch (err) {
      const msg = err?.response?.data?.error || err.message || 'Failed to connect to TQM analytics services';
      setError(msg);
      toast.error('Unable to load TQM analytics');
    } finally {
      setLoading(false);
    }
  }, [initStatusFilter, initSearch]);

  useEffect(() => {
    loadAllTqmData();
  }, [loadAllTqmData]);

  // Handle adding fishbone cause
  const handleAddCause = async (e) => {
    e.preventDefault();
    if (!causeText.trim()) {
      toast.error('Please enter a cause description');
      return;
    }
    try {
      setSubmittingCause(true);
      await tqmAPI.addFishboneCause({
        category: causeCategory,
        cause: causeText.trim(),
        defect_id: causeDefectId ? parseInt(causeDefectId, 10) : undefined
      });
      toast.success(`Causal factor added under ${causeCategory}`);
      setCauseText('');
      setCauseDefectId('');
      setCauseModalOpen(false);
      // Refresh fishbone
      const res = await tqmAPI.getFishbone();
      setFishboneData(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to record causal factor');
    } finally {
      setSubmittingCause(false);
    }
  };

  // Handle deleting fishbone cause
  const handleDeleteCause = async (id) => {
    try {
      await tqmAPI.deleteFishboneCause(id);
      toast.success('Causal factor removed');
      const res = await tqmAPI.getFishbone();
      setFishboneData(res.data);
    } catch {
      toast.error('Failed to remove causal factor');
    }
  };

  // Handle saving root cause conclusion
  const handleSaveConclusion = async (e) => {
    e.preventDefault();
    if (!conclusionText.trim()) {
      toast.error('Conclusion text is required');
      return;
    }
    try {
      setSavingConclusion(true);
      await tqmAPI.saveFishboneConclusion({ conclusion: conclusionText.trim() });
      toast.success('Root cause conclusion persisted');
      setConclusionModalOpen(false);
      const res = await tqmAPI.getFishbone();
      setFishboneData(res.data);
    } catch {
      toast.error('Failed to save conclusion');
    } finally {
      setSavingConclusion(false);
    }
  };

  // Handle opening Initiative form modal
  const openNewInitiativeModal = () => {
    setEditingInit(null);
    setInitForm({
      title: '',
      problem_statement: '',
      root_cause: '',
      proposed_action: '',
      responsible_person: '',
      target_date: '',
      status: 'Proposed',
      expected_outcome: '',
      actual_outcome: '',
      pdca_phase: 'Plan',
      category: 'Data Accuracy'
    });
    setInitModalOpen(true);
  };

  const openEditInitiativeModal = (init) => {
    setEditingInit(init);
    setInitForm({
      title: init.title || '',
      problem_statement: init.problem_statement || '',
      root_cause: init.root_cause || '',
      proposed_action: init.proposed_action || '',
      responsible_person: init.responsible_person || '',
      target_date: init.target_date || '',
      status: init.status || 'Proposed',
      expected_outcome: init.expected_outcome || '',
      actual_outcome: init.actual_outcome || '',
      pdca_phase: init.pdca_phase || 'Plan',
      category: init.category || 'Data Accuracy'
    });
    setInitModalOpen(true);
  };

  // Handle submitting initiative form (Create or Update)
  const handleSubmitInitiative = async (e) => {
    e.preventDefault();
    if (!initForm.title.trim() || !initForm.problem_statement.trim() || !initForm.proposed_action.trim()) {
      toast.error('Title, problem statement, and proposed action are required');
      return;
    }
    try {
      setSubmittingInit(true);
      if (editingInit) {
        await tqmAPI.updateInitiative(editingInit.id, initForm);
        toast.success(`Initiative '${initForm.title}' updated successfully`);
      } else {
        await tqmAPI.createInitiative(initForm);
        toast.success(`New initiative '${initForm.title}' registered`);
      }
      setInitModalOpen(false);
      const res = await tqmAPI.getInitiatives({ status: initStatusFilter || undefined });
      setInitiativesData(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to save improvement initiative');
    } finally {
      setSubmittingInit(false);
    }
  };

  // Handle deleting initiative
  const handleDeleteInitiative = async (id, title) => {
    if (!window.confirm(`Delete initiative '${title}'? This action is tracked in the audit trail.`)) return;
    try {
      await tqmAPI.deleteInitiative(id);
      toast.success(`Initiative removed`);
      const res = await tqmAPI.getInitiatives({ status: initStatusFilter || undefined });
      setInitiativesData(res.data);
    } catch {
      toast.error('Failed to delete initiative');
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <Skeleton variant="card" count={4} />
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="p-8 text-center bg-white dark:bg-charcoal-800 rounded-2xl border border-canvas-border dark:border-charcoal-700 shadow-card max-w-xl mx-auto my-12 space-y-4">
        <div className="w-12 h-12 rounded-xl bg-coral/10 text-coral flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="font-display font-bold text-lg text-charcoal-900 dark:text-ivory">Unable to load TQM analytics</h3>
        <p className="text-sm text-muted">{error}</p>
        <Button variant="primary" onClick={() => loadAllTqmData(true)} icon={RefreshCw}>
          Retry Connection
        </Button>
      </div>
    );
  }

  const selectedStage = pdcaStages[selectedStageIndex] || pdcaStages[0];

  return (
    <div className="space-y-7 animate-fade-in pb-16">
      {/* ── 1. PROFESSIONAL PAGE HEADER ──────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-canvas-border dark:border-charcoal-700/80 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono text-[11.5px] uppercase tracking-wider text-muted font-bold">
              VERIQ / CONTINUOUS IMPROVEMENT
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-lime/20 text-plum-900 dark:text-lime border border-lime/40">
              CONTINUOUS IMPROVEMENT
            </span>
          </div>
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory leading-tight">
            TQM Studio
          </h2>
          <p className="text-[13.5px] text-muted max-w-2xl mt-1 leading-relaxed">
            Identify root causes, measure quality gaps, and turn employee data issues into measurable improvements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start md:self-center">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadAllTqmData(true)}
            icon={RefreshCw}
          >
            Sync Database
          </Button>
          {activeTab === 'improvement' && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={openNewInitiativeModal}
            >
              New Initiative
            </Button>
          )}
          {activeTab === 'fishbone' && (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => {
                setCauseCategory('People');
                setCauseText('');
                setCauseDefectId('');
                setCauseModalOpen(true);
              }}
            >
              Add Causal Factor
            </Button>
          )}
        </div>
      </div>

      {/* ── 2. QUALITY IMPROVEMENT OVERVIEW CARDS ─────────────── */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Overall Quality Score */}
          <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[12px] font-bold text-muted uppercase tracking-wider">
                1. Composite Quality
              </span>
              <span className="p-2 rounded-xl bg-lime/15 text-plum-950 dark:text-lime">
                <Activity className="w-4 h-4" />
              </span>
            </div>
            <div className="my-3">
              <div className="text-[32px] font-black font-mono text-charcoal-900 dark:text-lime leading-none">
                {overview.overall_score}%
              </div>
              <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
                Weighted index across completeness, validity, uniqueness &amp; consistency.
              </p>
            </div>
            <div className="pt-2.5 border-t border-canvas-border dark:border-charcoal-700/60 flex items-center justify-between text-[11.5px] font-mono">
              <span className="text-muted">Target: ≥90.0%</span>
              <Badge variant={overview.overall_score >= 90 ? 'lime' : 'coral'}>
                {overview.overall_score >= 90 ? 'Compliant' : 'Target Deficit'}
              </Badge>
            </div>
          </div>

          {/* Card 2: Open Quality Defects */}
          <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[12px] font-bold text-muted uppercase tracking-wider">
                2. Open Quality Defects
              </span>
              <span className="p-2 rounded-xl bg-coral/15 text-coral">
                <AlertTriangle className="w-4 h-4" />
              </span>
            </div>
            <div className="my-3">
              <div className="text-[32px] font-black font-mono text-coral leading-none">
                {overview.open_defects}
              </div>
              <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
                Active issues in SQLite requiring triage, investigation, or field remediation.
              </p>
            </div>
            <div className="pt-2.5 border-t border-canvas-border dark:border-charcoal-700/60 flex items-center justify-between text-[11.5px] font-mono">
              <span className="text-muted">Reviewed: {overview.reviewed_defects}</span>
              <Badge variant={overview.open_defects === 0 ? 'teal' : 'coral'}>
                {overview.open_defects === 0 ? 'Registry Flawless' : `${overview.open_defects} Pending`}
              </Badge>
            </div>
          </div>

          {/* Card 3: Validation Pass Rate */}
          <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[12px] font-bold text-muted uppercase tracking-wider">
                3. Validation Pass Rate
              </span>
              <span className="p-2 rounded-xl bg-teal/15 text-teal">
                <FileCheck2 className="w-4 h-4" />
              </span>
            </div>
            <div className="my-3">
              <div className="text-[32px] font-black font-mono text-charcoal-900 dark:text-teal leading-none">
                {overview.validation_pass_rate !== null ? `${overview.validation_pass_rate}%` : 'Data Unavailable'}
              </div>
              <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
                Pre-commit test gate outcomes across {overview.validation_events_total} evaluation events.
              </p>
            </div>
            <div className="pt-2.5 border-t border-canvas-border dark:border-charcoal-700/60 flex items-center justify-between text-[11.5px] font-mono">
              <span className="text-muted">Quality Gates</span>
              <Badge variant="teal">6 Enforced</Badge>
            </div>
          </div>

          {/* Card 4: Resolved Defects */}
          <div className="p-5 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 shadow-sm flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[12px] font-bold text-muted uppercase tracking-wider">
                4. Resolved Defects
              </span>
              <span className="p-2 rounded-xl bg-lavender/15 text-lavender-dark dark:text-lavender">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="my-3">
              <div className="text-[32px] font-black font-mono text-charcoal-900 dark:text-ivory leading-none">
                {overview.resolved_defects}
              </div>
              <p className="text-[12.5px] text-muted mt-1.5 leading-snug">
                Anomalies verified and remediated out of {overview.total_defects} total tracked defects.
              </p>
            </div>
            <div className="pt-2.5 border-t border-canvas-border dark:border-charcoal-700/60 flex items-center justify-between text-[11.5px] font-mono">
              <span className="text-muted">Initiatives</span>
              <Badge variant="lavender">{overview.active_initiatives} Active</Badge>
            </div>
          </div>
        </div>
      )}

      {/* ── 3. METHODOLOGY SEGMENTED CONTROL ──────────────────── */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-ivory-100 dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700 overflow-x-auto shadow-inner">
        {[
          { id: 'pdca', label: 'PDCA Cycle', icon: RotateCw, desc: 'Operational Continuous Loop' },
          { id: 'fishbone', label: 'Root Cause (Fishbone)', icon: Target, desc: '6-Pillar Ishikawa Analysis' },
          { id: 'pareto', label: 'Pareto Analysis', icon: TrendingUp, desc: '80/20 Vital Few Prioritization' },
          { id: 'improvement', label: 'Continuous Improvement', icon: Award, desc: 'Action Roadmap & Auditing' },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 min-w-[180px] flex items-center gap-3 px-4 py-2.5 rounded-xl font-display text-[13.5px] font-bold transition-all text-left ${
                isActive
                  ? 'bg-plum-900 text-ivory dark:bg-lime dark:text-plum-950 shadow-md scale-[1.01]'
                  : 'text-muted hover:text-charcoal-900 dark:hover:text-ivory hover:bg-white/40 dark:hover:bg-charcoal-800/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  isActive
                    ? 'bg-lime/20 text-lime dark:bg-plum-950/20 dark:text-plum-950'
                    : 'bg-ivory-200 dark:bg-charcoal-800 text-muted'
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <div className="truncate">
                <span className="block leading-tight">{tab.label}</span>
                <span
                  className={`text-[11px] font-mono font-normal truncate block mt-0.5 ${
                    isActive ? 'text-ivory-300 dark:text-plum-900' : 'text-muted'
                  }`}
                >
                  {tab.desc}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* ── 4. METHODOLOGY CONTENT PANELS ─────────────────────── */}

      {/* MODULE A: PDCA CYCLE ─────────────────────────────────── */}
      {activeTab === 'pdca' && (
        <div className="space-y-6 animate-fade-in">
          <Card
            title="Plan-Do-Check-Act (PDCA) Continuous Operational Cycle"
            subtitle="Iterative four-stage Deming management framework driving data accuracy across VeriQ"
            className="bg-white dark:bg-charcoal-800 shadow-card"
          >
            {/* 4 Connected Stage Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
              {pdcaStages.map((stage, idx) => {
                const isSelected = selectedStageIndex === idx;
                return (
                  <button
                    key={stage.id || stage.stage}
                    onClick={() => setSelectedStageIndex(idx)}
                    className={`relative text-left p-5 rounded-2xl border transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-plum-900 text-ivory border-lime shadow-lime-glow -translate-y-1 ring-1 ring-lime/50'
                        : 'bg-ivory-50 dark:bg-charcoal-700/40 border-canvas-border dark:border-charcoal-600 hover:border-plum-800 dark:hover:border-lime/40 hover:bg-white dark:hover:bg-charcoal-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className="font-mono text-[11.5px] font-extrabold px-2.5 py-1 rounded-lg"
                          style={{
                            backgroundColor: isSelected ? '#D7FF64' : stage.color,
                            color: '#24152F',
                          }}
                        >
                          STAGE {stage.number || `0${idx + 1}`}: {stage.stage}
                        </span>
                        <span
                          className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-plum-800 text-lime font-bold'
                              : 'bg-ivory-200 dark:bg-charcoal-600 text-muted'
                          }`}
                        >
                          {stage.status_indicator || 'Active'}
                        </span>
                      </div>
                      <h4
                        className={`font-display font-bold text-[16px] leading-snug ${
                          isSelected ? 'text-ivory' : 'text-charcoal-900 dark:text-ivory'
                        }`}
                      >
                        {stage.name}
                      </h4>
                      <p
                        className={`text-[12.5px] mt-2 line-clamp-2 leading-relaxed ${
                          isSelected ? 'text-ivory-200' : 'text-muted'
                        }`}
                      >
                        {stage.description}
                      </p>
                    </div>

                    <div
                      className={`text-[11.5px] font-mono mt-4 pt-3 border-t flex items-center justify-between ${
                        isSelected
                          ? 'border-plum-800 text-lime'
                          : 'border-canvas-border dark:border-charcoal-600 text-muted'
                      }`}
                    >
                      <span>Inspect Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Stage Detail Panel */}
            {selectedStage && (
              <div className="mt-6 p-6 rounded-2xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 space-y-5 animate-scale-up">
                {/* Stage Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-canvas-border dark:border-charcoal-600">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-xl text-plum-950 font-mono text-lg font-black flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: selectedStage.color }}
                    >
                      {selectedStage.number}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-muted font-bold">
                          Phase {selectedStage.number} • {selectedStage.stage}
                        </span>
                        <Badge variant="lime">Verified in Production</Badge>
                      </div>
                      <h4 className="font-display font-bold text-[18px] text-charcoal-900 dark:text-ivory">
                        {selectedStage.name}
                      </h4>
                    </div>
                  </div>
                </div>

                {/* Objective & Implementation Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1.5">
                    <span className="font-mono text-[11.5px] uppercase font-bold text-lavender-dark dark:text-lavender tracking-wider flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5" /> Stage Objective
                    </span>
                    <p className="text-[13.5px] text-charcoal-800 dark:text-ivory leading-relaxed">
                      {selectedStage.objective || selectedStage.description}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-1.5">
                    <span className="font-mono text-[11.5px] uppercase font-bold text-teal tracking-wider flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" /> Operational VeriQ Implementation
                    </span>
                    <p className="text-[13.5px] text-charcoal-800 dark:text-ivory leading-relaxed font-medium">
                      {selectedStage.veri_q_implementation}
                    </p>
                  </div>
                </div>

                {/* Related Live Metrics */}
                {selectedStage.related_metrics && selectedStage.related_metrics.length > 0 && (
                  <div className="p-4 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 space-y-2">
                    <span className="font-mono text-[11.5px] uppercase font-bold text-muted tracking-wider block">
                      Associated Real-Time Indicators
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {selectedStage.related_metrics.map((m, mIdx) => (
                        <div key={mIdx} className="p-3 rounded-lg bg-ivory-50 dark:bg-charcoal-700/40 border border-canvas-border dark:border-charcoal-600">
                          <span className="text-[11.5px] text-muted block">{m.label}</span>
                          <span className="font-mono text-[17px] font-bold text-charcoal-900 dark:text-lime">
                            {m.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Practical Next Actions */}
                {selectedStage.next_actions && (
                  <div className="p-4 rounded-xl bg-plum-900 text-ivory flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <span className="font-mono text-[11.5px] uppercase font-bold text-lime block tracking-wider">
                        TQM Continuous Action Item
                      </span>
                      <p className="text-[13px] text-ivory-200">
                        {selectedStage.next_actions[0]}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setActiveTab(selectedStageIndex === 2 ? 'pareto' : selectedStageIndex === 3 ? 'improvement' : 'fishbone')}
                      icon={ArrowRight}
                    >
                      Execute Next Step
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* MODULE B: ROOT CAUSE FISHBONE ANALYSIS ───────────────── */}
      {activeTab === 'fishbone' && (
        <div className="space-y-6 animate-fade-in">
          <Card
            title="Ishikawa (Fishbone) Cause-and-Effect Defect Breakdown"
            subtitle="Structured root-cause investigation across the 6 Quality Engineering dimensions"
            action={
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onClick={() => {
                  setCauseCategory('People');
                  setCauseText('');
                  setCauseDefectId('');
                  setCauseModalOpen(true);
                }}
              >
                Add Causal Factor
              </Button>
            }
            className="bg-white dark:bg-charcoal-800 shadow-card"
          >
            {/* 6 Category Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {[
                { name: 'People', color: '#B9A3FF', title: 'People / Operators', icon: User },
                { name: 'Process', color: '#58D6C5', title: 'Process / Workflow', icon: Layers },
                { name: 'Technology', color: '#D7FF64', title: 'Technology / Systems', icon: RotateCw },
                { name: 'Data Entry', color: '#FF735C', title: 'Data Entry / Inputs', icon: AlertCircle },
                { name: 'Policies', color: '#A19BAA', title: 'Policies & Governance', icon: ShieldCheck },
                { name: 'Measurement', color: '#FBBF24', title: 'Measurement & Audits', icon: Activity },
              ].map((catDef) => {
                const causesList = fishboneData.categories[catDef.name] || [];
                const CatIcon = catDef.icon;
                return (
                  <div
                    key={catDef.name}
                    className="p-5 rounded-2xl border border-canvas-border dark:border-charcoal-700 bg-ivory-50 dark:bg-charcoal-700/40 space-y-3 flex flex-col justify-between"
                  >
                    <div>
                      {/* Category Header */}
                      <div className="flex items-center justify-between pb-2.5 border-b border-canvas-border dark:border-charcoal-600">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: catDef.color }}
                          />
                          <h4 className="font-display font-bold text-[15px] text-charcoal-900 dark:text-ivory">
                            {catDef.title}
                          </h4>
                        </div>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-ivory-200 dark:bg-charcoal-600 text-muted">
                          {causesList.length}
                        </span>
                      </div>

                      {/* Causes List */}
                      <ul className="space-y-2.5 pt-2">
                        {causesList.length === 0 ? (
                          <li className="text-[12.5px] text-muted italic py-2">
                            No suspected causes recorded yet.
                          </li>
                        ) : (
                          causesList.map((item) => (
                            <li
                              key={item.id}
                              className="group p-2.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700/80 text-[13px] flex items-start justify-between gap-2 transition-all hover:border-plum-700 dark:hover:border-charcoal-500"
                            >
                              <div className="space-y-1">
                                <p className="text-charcoal-800 dark:text-ivory-100 leading-snug">
                                  {item.cause}
                                </p>
                                {item.defect_category && (
                                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-coral bg-coral/10 px-2 py-0.5 rounded">
                                    Linked Defect: {item.defect_category} ({item.defect_employee || 'Staff'})
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => handleDeleteCause(item.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-coral transition-opacity"
                                title="Remove causal factor"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    </div>

                    <div className="pt-2">
                      <button
                        onClick={() => {
                          setCauseCategory(catDef.name);
                          setCauseText('');
                          setCauseDefectId('');
                          setCauseModalOpen(true);
                        }}
                        className="w-full py-1.5 px-3 rounded-lg text-[12px] font-mono font-semibold border border-canvas-border dark:border-charcoal-600 text-muted hover:text-charcoal-900 dark:hover:text-ivory hover:bg-white dark:hover:bg-charcoal-800 transition-colors flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add to {catDef.name}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Root Cause Conclusion Card */}
            <div className="mt-6 p-5 rounded-2xl bg-plum-900 text-ivory border border-plum-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-3xl">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11px] uppercase font-bold text-lime tracking-wider">
                    Root Cause Analysis Conclusion
                  </span>
                  <Badge variant="teal">Persisted in SQLite</Badge>
                </div>
                <p className="text-[13.5px] text-ivory-100 font-medium leading-relaxed">
                  {fishboneData.conclusion}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                icon={Edit3}
                onClick={() => setConclusionModalOpen(true)}
              >
                Edit Conclusion
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* MODULE C: PARETO 80/20 ANALYSIS ──────────────────────── */}
      {activeTab === 'pareto' && (
        <div className="space-y-6 animate-fade-in">
          <ChartCard
            title="Pareto 80/20 Defect Analysis"
            subtitle="Distinguishing the 'Vital Few' workforce quality issues from the 'Trivial Many' (Calculated from SQLite)"
            className="bg-white dark:bg-charcoal-800 shadow-card"
            headerExtra={
              <div className="flex items-center gap-2">
                <Badge variant="lime">TQM 80/20 Rule</Badge>
                <Badge variant="outline">
                  {paretoData.total_defects} Total Tracked Defects
                </Badge>
              </div>
            }
          >
            {paretoData.pareto.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal/15 text-teal flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-[16px] text-charcoal-900 dark:text-ivory">
                  No Defect Data in Registry
                </h4>
                <p className="text-[13.5px] text-muted max-w-md mx-auto">
                  All employee records currently satisfy validation constraints. Pareto chart will automatically populate when defects are detected.
                </p>
              </div>
            ) : (
              <>
                {/* Pareto Chart Container */}
                <div className="h-80 w-full pt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={paretoData.pareto}
                      margin={{ top: 20, right: 30, left: 0, bottom: 25 }}
                    >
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
                        label={{ value: 'Defect Frequency', angle: -90, position: 'insideLeft', fill: chartTickColor, fontSize: 11 }}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={[0, 100]}
                        stroke="#FF735C"
                        tick={{ fill: chartTickColor, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                        label={{ value: 'Cumulative %', angle: 90, position: 'insideRight', fill: '#FF735C', fontSize: 11 }}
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
                      <Legend verticalAlign="top" height={36} />
                      <Bar
                        yAxisId="left"
                        dataKey="count"
                        fill="#B9A3FF"
                        radius={[8, 8, 0, 0]}
                        name="Defect Occurrences"
                      >
                        {paretoData.pareto.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.is_vital_few ? '#D7FF64' : '#B9A3FF'}
                          />
                        ))}
                      </Bar>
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

                {/* Structured Pareto Breakdown Table */}
                <div className="mt-6 overflow-x-auto border-t border-canvas-border dark:border-charcoal-700/80 pt-5">
                  <h4 className="font-display font-bold text-[15px] text-charcoal-900 dark:text-ivory mb-3">
                    Pareto Cumulative Defect Distribution Table
                  </h4>
                  <table className="w-full text-left text-[13px] border-collapse">
                    <thead>
                      <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12px] uppercase tracking-wider text-muted font-bold">
                        <th className="py-2.5 px-3">Defect Category</th>
                        <th className="py-2.5 px-3 text-right">Frequency (Count)</th>
                        <th className="py-2.5 px-3 text-right">Percentage of Total</th>
                        <th className="py-2.5 px-3 text-right">Cumulative %</th>
                        <th className="py-2.5 px-3 text-center">TQM Priority</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60">
                      {paretoData.pareto.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                        >
                          <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">
                            {row.category}
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-charcoal-900 dark:text-lime">
                            {row.count}
                          </td>
                          <td className="py-3 px-3 text-right font-mono text-muted">
                            {row.percentage}%
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-bold text-coral">
                            {row.cumulative_pct}%
                          </td>
                          <td className="py-3 px-3 text-center">
                            <Badge variant={row.is_vital_few ? 'lime' : 'outline'}>
                              {row.is_vital_few ? 'Vital Few (Top 80%)' : 'Trivial Many'}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pareto Insight Footer */}
                <div className="mt-4 p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 text-[13px] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-bold text-charcoal-900 dark:text-ivory">
                      TQM 80/20 Interpretation:
                    </span>
                    <p className="text-muted leading-relaxed">
                      Remediating the Vital Few categories ({paretoData.vital_few_categories.join(', ') || 'top defects'}) eliminates the dominant majority of data errors across the organization.
                    </p>
                  </div>
                  <Badge variant="lime">High Priority Focus</Badge>
                </div>
              </>
            )}
          </ChartCard>
        </div>
      )}

      {/* MODULE D: CONTINUOUS IMPROVEMENT WORKSPACE ────────────── */}
      {activeTab === 'improvement' && (
        <div className="space-y-6 animate-fade-in">
          <Card
            title="Continuous Improvement Action Initiatives"
            subtitle="Deming Kaizen roadmap tracking problem statements, root causes, corrective actions, and outcomes"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {/* Status Filter Buttons */}
                <div className="inline-flex p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-900 border border-canvas-border dark:border-charcoal-700 text-[12px] font-mono">
                  {[
                    { id: '', label: `All (${initiativesData.counts.all || 0})` },
                    { id: 'Proposed', label: `Proposed (${initiativesData.counts.proposed || 0})` },
                    { id: 'In Progress', label: `In Progress (${initiativesData.counts.in_progress || 0})` },
                    { id: 'Under Review', label: `Review (${initiativesData.counts.under_review || 0})` },
                    { id: 'Completed', label: `Completed (${initiativesData.counts.completed || 0})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setInitStatusFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        initStatusFilter === f.id
                          ? 'bg-plum-900 text-lime dark:bg-lime dark:text-plum-950 shadow-sm'
                          : 'text-muted hover:text-charcoal-900 dark:hover:text-ivory'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {/* Real-time Initiatives Search with Clear Button */}
                <div className="relative min-w-[200px]">
                  <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted pointer-events-none" />
                  <input
                    type="text"
                    value={initSearch}
                    onChange={(e) => setInitSearch(e.target.value)}
                    placeholder="Search initiatives, causes..."
                    className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-1 focus:ring-lime font-sans"
                  />
                  {initSearch && (
                    <button
                      type="button"
                      onClick={() => setInitSearch('')}
                      className="absolute right-2 top-2 text-muted hover:text-charcoal-900 dark:hover:text-ivory"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  icon={Plus}
                  onClick={openNewInitiativeModal}
                >
                  New Initiative
                </Button>
              </div>
            }
            noPadding
            className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card"
          >
            {initiativesData.initiatives.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-ivory-200 dark:bg-charcoal-700 text-muted flex items-center justify-center mx-auto">
                  <ListTodo className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-[16px] text-charcoal-900 dark:text-ivory">
                  No Improvement Initiatives Found
                </h4>
                <p className="text-[13.5px] text-muted max-w-md mx-auto">
                  {initStatusFilter ? `No initiatives match the '${initStatusFilter}' filter.` : 'Register your first continuous quality improvement project to track corrective outcomes.'}
                </p>
                <Button variant="primary" size="sm" onClick={openNewInitiativeModal}>
                  Create Initiative
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px] border-collapse">
                  <thead>
                    <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12px] uppercase tracking-wider text-muted font-bold">
                      <th className="py-3.5 px-4">Initiative &amp; Problem</th>
                      <th className="py-3.5 px-4">PDCA Phase</th>
                      <th className="py-3.5 px-4">Proposed Corrective Action</th>
                      <th className="py-3.5 px-4">Owner &amp; Target</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60">
                    {initiativesData.initiatives.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                      >
                        {/* Title & Problem Statement */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <h5 className="font-bold text-[14px] text-charcoal-900 dark:text-ivory">
                            {item.title}
                          </h5>
                          <p className="text-[12.5px] text-muted line-clamp-2 mt-0.5 leading-snug">
                            {item.problem_statement}
                          </p>
                          <span className="font-mono text-[11px] text-teal block mt-1">
                            Category: {item.category}
                          </span>
                        </td>

                        {/* PDCA Phase */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-mono text-[11.5px] font-bold px-2 py-0.5 rounded bg-lime/20 text-plum-950 dark:text-lime border border-lime/40">
                            {item.pdca_phase}
                          </span>
                        </td>

                        {/* Proposed Action & Outcomes */}
                        <td className="py-3.5 px-4 max-w-sm">
                          <p className="text-[13px] text-charcoal-800 dark:text-ivory-100 font-medium leading-snug">
                            {item.proposed_action}
                          </p>
                          {item.actual_outcome && (
                            <p className="text-[12px] text-teal-dark dark:text-teal font-mono mt-1">
                              Outcome: {item.actual_outcome}
                            </p>
                          )}
                        </td>

                        {/* Owner & Target Date */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="text-[13px] font-semibold text-charcoal-900 dark:text-ivory block">
                            {item.responsible_person || 'Unassigned'}
                          </span>
                          <span className="font-mono text-[11.5px] text-muted flex items-center gap-1 mt-0.5">
                            <Calendar className="w-3 h-3" /> {item.target_date || 'No deadline'}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <Badge
                            variant={
                              item.status === 'Completed'
                                ? 'teal'
                                : item.status === 'In Progress'
                                ? 'lime'
                                : item.status === 'Under Review'
                                ? 'lavender'
                                : 'outline'
                            }
                          >
                            {item.status}
                          </Badge>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => openEditInitiativeModal(item)}
                              className="p-1.5 rounded-lg text-muted hover:text-plum-900 dark:hover:text-lime hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                              title="Edit initiative details"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteInitiative(item.id, item.title)}
                              className="p-1.5 rounded-lg text-muted hover:text-coral hover:bg-coral/10 transition-colors"
                              title="Delete initiative"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ── MODAL 1: ADD CAUSAL FACTOR (FISHBONE) ─────────────── */}
      <Modal
        isOpen={causeModalOpen}
        onClose={() => setCauseModalOpen(false)}
        title="Record Suspected Causal Factor"
        subtitle="Contribute to the Ishikawa Root Cause Analysis diagram"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddCause} className="space-y-4 text-[13.5px]">
          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Fishbone Pillar Category
            </label>
            <select
              value={causeCategory}
              onChange={(e) => setCauseCategory(e.target.value)}
              className="form-input w-full text-[13.5px]"
            >
              <option value="People">People / Operators</option>
              <option value="Process">Process / Workflow</option>
              <option value="Technology">Technology / Systems</option>
              <option value="Data Entry">Data Entry / Inputs</option>
              <option value="Policies">Policies &amp; Governance</option>
              <option value="Measurement">Measurement &amp; Audits</option>
            </select>
          </div>

          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Causal Description *
            </label>
            <textarea
              value={causeText}
              onChange={(e) => setCauseText(e.target.value)}
              placeholder="e.g., Absence of format mask in mobile entry portal..."
              rows={3}
              required
              className="form-input w-full text-[13.5px]"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Associate with Known Defect (Optional)
            </label>
            <select
              value={causeDefectId}
              onChange={(e) => setCauseDefectId(e.target.value)}
              className="form-input w-full text-[13px]"
            >
              <option value="">None (General Causal Factor)</option>
              {fishboneData.available_defects.map((d) => (
                <option key={d.id} value={d.id}>
                  Defect #{d.id}: {d.category} — {d.employee_name || 'Staff'} ({d.employee_id})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-canvas-border dark:border-charcoal-700">
            <Button variant="outline" size="sm" type="button" onClick={() => setCauseModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submittingCause}>
              Save Causal Factor
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── MODAL 2: EDIT ROOT CAUSE CONCLUSION ──────────────── */}
      <Modal
        isOpen={conclusionModalOpen}
        onClose={() => setConclusionModalOpen(false)}
        title="Edit Root Cause Conclusion"
        subtitle="Formalize the team's diagnostic finding to guide corrective countermeasures"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveConclusion} className="space-y-4 text-[13.5px]">
          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Root Cause Finding &amp; Core Vulnerability *
            </label>
            <textarea
              value={conclusionText}
              onChange={(e) => setConclusionText(e.target.value)}
              rows={4}
              required
              placeholder="Summarize the core reason data defects bypass validation..."
              className="form-input w-full text-[13.5px]"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-canvas-border dark:border-charcoal-700">
            <Button variant="outline" size="sm" type="button" onClick={() => setConclusionModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={savingConclusion}>
              Save Conclusion
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── MODAL 3: INITIATIVE CREATE / EDIT MODAL ───────────── */}
      <Modal
        isOpen={initModalOpen}
        onClose={() => setInitModalOpen(false)}
        title={editingInit ? `Edit Initiative: ${editingInit.title}` : 'Register Continuous Improvement Initiative'}
        subtitle="Structured TQM action item to eliminate root causes and elevate data quality"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSubmitInitiative} className="space-y-4 text-[13.5px]">
          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Initiative Title *
            </label>
            <input
              type="text"
              value={initForm.title}
              onChange={(e) => setInitForm({ ...initForm, title: e.target.value })}
              placeholder="e.g., Deploy Automatic Phone Sanitization Mask"
              required
              className="form-input w-full text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                PDCA Phase
              </label>
              <select
                value={initForm.pdca_phase}
                onChange={(e) => setInitForm({ ...initForm, pdca_phase: e.target.value })}
                className="form-input w-full text-[13.5px]"
              >
                <option value="Plan">Plan</option>
                <option value="Do">Do</option>
                <option value="Check">Check</option>
                <option value="Act">Act</option>
              </select>
            </div>
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                Status
              </label>
              <select
                value={initForm.status}
                onChange={(e) => setInitForm({ ...initForm, status: e.target.value })}
                className="form-input w-full text-[13.5px]"
              >
                <option value="Proposed">Proposed</option>
                <option value="In Progress">In Progress</option>
                <option value="Under Review">Under Review</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Problem Statement *
            </label>
            <textarea
              value={initForm.problem_statement}
              onChange={(e) => setInitForm({ ...initForm, problem_statement: e.target.value })}
              placeholder="What specific workforce data discrepancy is being addressed?"
              rows={2}
              required
              className="form-input w-full text-[13px]"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Investigated Root Cause
            </label>
            <textarea
              value={initForm.root_cause}
              onChange={(e) => setInitForm({ ...initForm, root_cause: e.target.value })}
              placeholder="Underlying reason identified through 5 Whys or Fishbone..."
              rows={2}
              className="form-input w-full text-[13px]"
            />
          </div>

          <div>
            <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
              Proposed Corrective Action *
            </label>
            <textarea
              value={initForm.proposed_action}
              onChange={(e) => setInitForm({ ...initForm, proposed_action: e.target.value })}
              placeholder="Concrete process or technical remedy..."
              rows={2}
              required
              className="form-input w-full text-[13px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                Responsible Owner
              </label>
              <input
                type="text"
                value={initForm.responsible_person}
                onChange={(e) => setInitForm({ ...initForm, responsible_person: e.target.value })}
                placeholder="e.g., Elena Rostova (TQM Lead)"
                className="form-input w-full text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                Target Date
              </label>
              <input
                type="date"
                value={initForm.target_date}
                onChange={(e) => setInitForm({ ...initForm, target_date: e.target.value })}
                className="form-input w-full text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                Expected Outcome
              </label>
              <input
                type="text"
                value={initForm.expected_outcome}
                onChange={(e) => setInitForm({ ...initForm, expected_outcome: e.target.value })}
                placeholder="e.g., Zero syntax errors on submission"
                className="form-input w-full text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12.5px] font-mono font-bold uppercase text-muted mb-1">
                Actual Outcome (if completed)
              </label>
              <input
                type="text"
                value={initForm.actual_outcome}
                onChange={(e) => setInitForm({ ...initForm, actual_outcome: e.target.value })}
                placeholder="e.g., 100% validity achieved"
                className="form-input w-full text-[13px]"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-canvas-border dark:border-charcoal-700">
            <Button variant="outline" size="sm" type="button" onClick={() => setInitModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" loading={submittingInit}>
              {editingInit ? 'Update Initiative' : 'Register Initiative'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
