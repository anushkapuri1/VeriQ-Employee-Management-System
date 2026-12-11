import React, { useState, useEffect } from 'react';
import {
  Sliders,
  Briefcase,
  CheckCircle2,
  Save,
  Plus,
  Trash2,
  ShieldCheck,
  DollarSign,
  Layers,
} from 'lucide-react';
import { industryAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

const OPTIONAL_MODULES = [
  { key: 'locations', label: 'Locations / Stores / Sites / Branches' },
  { key: 'teams', label: 'Project Teams / Operational Crews' },
  { key: 'work_allocation', label: 'Work Allocation & Workload Overview' },
  { key: 'skills', label: 'Skills & Training Matrix' },
  { key: 'certifications', label: 'Certifications & Compliance Records' },
  { key: 'shifts', label: 'Shift Scheduling & Duty Rosters' },
  { key: 'attendance_leave', label: 'Attendance & Leave Management' },
  { key: 'overtime', label: 'Overtime Tracking' },
  { key: 'validation_lab', label: 'Validation Lab (15 Rules)' },
  { key: 'defects', label: 'Defect Management' },
  { key: 'payroll', label: 'Decimal-Safe Payroll & Payslips' },
  { key: 'tqm', label: 'TQM Studio (PDCA, Fishbone, Pareto)' },
  { key: 'reports', label: 'Reports & CSV Exports' },
];

export default function WorkspaceConfig() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [industryKey, setIndustryKey] = useState('it_software');
  const [enabledModules, setEnabledModules] = useState([]);
  const [terminology, setTerminology] = useState({});
  const [customFields, setCustomFields] = useState([]);
  const [payrollPolicy, setPayrollPolicy] = useState({});

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldRequired, setNewFieldRequired] = useState(false);

  const { refreshWorkspace } = useAuth();
  const toast = useToast();

  const loadConfig = async () => {
    try {
      setLoading(true);
      const res = await industryAPI.getWorkspace();
      const cfg = res.data.config || {};
      setTemplates(res.data.available_templates || []);
      setIndustryKey(cfg.industry_key || 'it_software');
      setEnabledModules(cfg.enabled_modules || []);
      setTerminology(cfg.terminology || {});
      setCustomFields(cfg.custom_fields || []);
      setPayrollPolicy(cfg.payroll_policy || {});
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load workspace configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const toggleModule = (modKey) => {
    setEnabledModules((prev) =>
      prev.includes(modKey) ? prev.filter((m) => m !== modKey) : [...prev, modKey]
    );
  };

  const handleAddCustomField = () => {
    const clean = newFieldLabel.trim();
    if (!clean) return;
    const key = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (customFields.some((f) => f.key === key)) {
      toast.warning('A custom field with this key already exists');
      return;
    }
    setCustomFields([...customFields, { key, label: clean, type: 'text', required: newFieldRequired }]);
    setNewFieldLabel('');
    setNewFieldRequired(false);
  };

  const handleRemoveCustomField = (key) => {
    setCustomFields(customFields.filter((f) => f.key !== key));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      await industryAPI.updateConfig({
        industry_key: industryKey,
        enabled_modules: enabledModules,
        terminology,
        custom_fields: customFields,
        payroll_policy: payrollPolicy,
      });
      await refreshWorkspace();
      await loadConfig();
      toast.success('Industry workspace configuration saved safely (zero data loss).');
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to update configuration');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading Industry Template Builder..." />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <Sliders className="w-6 h-6 text-brand-primary dark:text-brandDark-primary" />
            <span>Workspace Configuration &amp; Industry Template Builder</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Customize industry template, active modules, terminology, employee fields &amp; payroll rates safely without losing data
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={handleSave} loading={saving} icon={Save}>
          Save Workspace Template
        </Button>
      </div>

      {/* 1. Industry Template Selector */}
      <Card title="1. Selected Organization Industry Template" subtitle="Switching industry safely merges new modules & custom fields without deleting records">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
          {templates.map((tpl) => {
            const active = tpl.key === industryKey;
            return (
              <button
                key={tpl.key}
                type="button"
                onClick={() => setIndustryKey(tpl.key)}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  active
                    ? 'border-[#356AE6] bg-[#356AE6]/10 dark:bg-[#7AA2FF]/15 ring-2 ring-[#356AE6]/30'
                    : 'border-canvas-border dark:border-charcoal-700 hover:border-[#138A83]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <Briefcase className="w-4 h-4 text-[#138A83] dark:text-[#55C7BA]" />
                  {active && <CheckCircle2 className="w-4 h-4 text-[#356AE6] dark:text-[#7AA2FF]" />}
                </div>
                <div className="font-heading font-bold text-xs text-charcoal-900 dark:text-ivory">
                  {tpl.label}
                </div>
                <div className="text-[11px] text-muted mt-1 line-clamp-2">{tpl.description}</div>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2. Modules Enable / Disable */}
        <Card title="2. Enabled Workspace Modules" subtitle="Toggle optional modules visible in your workspace navigation">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            {OPTIONAL_MODULES.map((mod) => {
              const checked = enabledModules.includes(mod.key);
              return (
                <label
                  key={mod.key}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer text-xs transition-all ${
                    checked
                      ? 'border-[#138A83]/50 bg-[#138A83]/5 text-charcoal-900 dark:text-ivory font-semibold'
                      : 'border-canvas-border dark:border-charcoal-700 text-muted'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleModule(mod.key)}
                    className="rounded text-[#138A83]"
                  />
                  <span>{mod.label}</span>
                </label>
              );
            })}
          </div>
        </Card>

        {/* 3. Dynamic Industry Terminology */}
        <Card title="3. Industry Terminology Customization" subtitle="Customize module labels across your company workspace">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
            {[
              ['unit_plural', 'Operational Units Label'],
              ['department_label', 'Departments Label'],
              ['worker_label', 'Workforce Label'],
              ['team_label', 'Teams / Crews Label'],
              ['work_label', 'Work Allocation Label'],
              ['skills_label', 'Skills & Certs Label'],
              ['shift_label', 'Shifts & Attendance Label'],
            ].map(([k, lbl]) => (
              <div key={k} className="space-y-1">
                <label className="block text-[11px] font-mono uppercase text-muted">{lbl}</label>
                <input
                  type="text"
                  value={terminology[k] || ''}
                  onChange={(e) => setTerminology({ ...terminology, [k]: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory"
                />
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 4. Custom Employee Fields Schema */}
      <Card title="4. Industry-Specific Employee Custom Fields" subtitle="Define custom attributes captured on employee profiles & validation">
        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap gap-2 items-center">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="New field label (e.g. Medical License No, GitHub Handle)"
              className="flex-1 min-w-[240px] px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-xs text-charcoal-900 dark:text-ivory"
            />
            <label className="flex items-center gap-1.5 text-xs text-muted px-2">
              <input
                type="checkbox"
                checked={newFieldRequired}
                onChange={(e) => setNewFieldRequired(e.target.checked)}
              />
              Required
            </label>
            <Button size="sm" variant="outline" onClick={handleAddCustomField} icon={Plus}>
              Add Field
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {customFields.map((cf) => (
              <div
                key={cf.key}
                className="p-3 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-800/60 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-charcoal-900 dark:text-ivory">{cf.label}</div>
                  <div className="text-[11px] font-mono text-muted">
                    key: {cf.key} • {cf.required ? 'Required' : 'Optional'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCustomField(cf.key)}
                  className="p-1.5 text-coral hover:bg-coral/10 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* 5. Configurable Effective-Dated Payroll Policy */}
      <Card title="5. Configurable Payroll & Overtime Policy" subtitle="No hardcoded statutory percentages — configure effective company policy rules">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs">
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-muted">Effective From Date</label>
            <input
              type="date"
              value={payrollPolicy.effective_from || '2026-01-01'}
              onChange={(e) => setPayrollPolicy({ ...payrollPolicy, effective_from: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-[11px] font-mono uppercase text-muted">Overtime Rate Multiplier (x)</label>
            <input
              type="number"
              step="0.1"
              value={payrollPolicy.overtime_hourly_multiplier ?? 1.5}
              onChange={(e) => setPayrollPolicy({ ...payrollPolicy, overtime_hourly_multiplier: parseFloat(e.target.value) || 1.5 })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory"
            />
          </div>
          <div className="flex items-end">
            <div className="p-2.5 rounded-xl bg-teal/10 border border-teal/30 text-teal text-[11px] font-medium flex items-center gap-2 w-full">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Authorized confirmation always required before marking Paid.</span>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
