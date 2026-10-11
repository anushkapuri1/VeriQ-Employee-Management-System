import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Building,
  ShieldCheck,
  Target,
  User,
  Sun,
  Moon,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
} from 'lucide-react';
import { settingsAPI, departmentsAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import Skeleton from '../components/ui/Skeleton';

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [qualityTargets, setQualityTargets] = useState({});
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Profile fields
  const [profileName, setProfileName] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // New Department modal
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');
  const [deptSubmitting, setDeptSubmitting] = useState(false);
  const [deptToDelete, setDeptToDelete] = useState(null);

  const { user, checkAuth } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const [settingsRes, deptRes] = await Promise.all([
        settingsAPI.getSettings(),
        departmentsAPI.getAll(),
      ]);
      setSettings(settingsRes.data.settings || {});
      setQualityTargets(settingsRes.data.quality_targets || {});
      setDepartments(deptRes.data.departments || []);
      if (user) {
        setProfileName(user.full_name || '');
      }
    } catch {
      toast.error('Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      const payload = {
        validation_rules: settings.validation_rules,
        quality_targets: qualityTargets,
        profile: {
          full_name: profileName,
          password: newPassword || undefined,
        },
      };
      await settingsAPI.updateSettings(payload);
      toast.success('Configuration and quality targets saved');
      setNewPassword('');
      checkAuth();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!newDeptName.trim()) {
      toast.warning('Department name is required');
      return;
    }
    try {
      setDeptSubmitting(true);
      await departmentsAPI.create({ name: newDeptName.trim(), code: newDeptCode.trim() });
      toast.success(`Department '${newDeptName}' created`);
      setNewDeptName('');
      setNewDeptCode('');
      setDeptModalOpen(false);
      departmentsAPI.getAll().then((res) => setDepartments(res.data.departments || []));
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to create department');
    } finally {
      setDeptSubmitting(false);
    }
  };

  const handleDeleteDepartment = async () => {
    if (!deptToDelete) return;
    try {
      await departmentsAPI.delete(deptToDelete.id);
      toast.success(`Department '${deptToDelete.name}' deactivated`);
      setDeptToDelete(null);
      departmentsAPI.getAll().then((res) => setDepartments(res.data.departments || []));
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to delete department');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton variant="card" count={3} />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory">
            System &amp; Quality Settings
          </h2>
          <p className="text-[13.5px] text-muted mt-1">
            Configure validation thresholds, TQM benchmarks, departments, and operator security
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={handleSaveSettings} loading={saving} icon={Save}>
          Save Configuration
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── Section 1: Validation Rules Configuration ───────── */}
        <Card
          title="Server-Side Validation Enforcement Rules"
          subtitle="Toggle automated validation interceptors for employee ingestion"
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="space-y-4 pt-2">
            {[
              {
                key: 'require_phone',
                label: 'Enforce Phone Bounds (7-15 Digits)',
                desc: 'Blocks employee entry with invalid or missing contact digits',
              },
              {
                key: 'require_designation',
                label: 'Mandatory Role / Designation',
                desc: 'Requires every staff member to have an assigned job title',
              },
              {
                key: 'prevent_future_dates',
                label: 'Anti-Future Date Constraint',
                desc: 'Rejects joining dates set ahead of the current calendar date',
              },
              {
                key: 'enforce_positive_salary',
                label: 'Positive Remuneration Range',
                desc: 'Ensures compensation figures are strictly numerical and positive',
              },
            ].map((rule) => (
              <div
                key={rule.key}
                className="flex items-center justify-between p-3.5 rounded-xl bg-ivory-50 dark:bg-charcoal-700/40 border border-canvas-border dark:border-charcoal-600"
              >
                <div>
                  <p className="font-bold text-[14px] text-charcoal-900 dark:text-ivory">
                    {rule.label}
                  </p>
                  <p className="text-[13px] text-muted mt-0.5">{rule.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={!!settings?.validation_rules?.[rule.key]}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      validation_rules: {
                        ...settings.validation_rules,
                        [rule.key]: e.target.checked,
                      },
                    })
                  }
                  className="w-4.5 h-4.5 rounded text-lime focus:ring-lime cursor-pointer"
                />
              </div>
            ))}
          </div>
        </Card>

        {/* ── Section 2: Quality Targets Configuration ────────── */}
        <Card
          title="TQM Benchmark Quality Targets"
          subtitle="Set organizational percentage goals across quality dimensions"
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="space-y-3.5 pt-2 font-mono">
            {[
              'Overall Quality Score',
              'Completeness',
              'Validity',
              'Uniqueness',
              'Consistency',
            ].map((metric) => (
              <div
                key={metric}
                className="flex items-center justify-between p-3.5 rounded-xl bg-ivory-50 dark:bg-charcoal-700/40 border border-canvas-border dark:border-charcoal-600"
              >
                <span className="text-[13.5px] font-semibold text-charcoal-800 dark:text-ivory-100">
                  {metric} Target (%)
                </span>
                <input
                  type="number"
                  step="0.5"
                  min="50"
                  max="100"
                  value={qualityTargets[metric] ?? 90}
                  onChange={(e) =>
                    setQualityTargets({
                      ...qualityTargets,
                      [metric]: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-24 form-input text-[14px] text-center font-bold py-1.5 text-teal"
                />
              </div>
            ))}
          </div>
        </Card>

        {/* ── Section 3: Department Management ─────────────────── */}
        <Card
          title="Department Architecture"
          subtitle="Manage active company business units and organizational codes"
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDeptModalOpen(true)}
              icon={Plus}
            >
              Add Department
            </Button>
          }
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="space-y-2 pt-2 max-h-60 overflow-y-auto pr-1 no-scrollbar">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className="flex items-center justify-between p-3.5 rounded-xl bg-ivory-50 dark:bg-charcoal-700/40 border border-canvas-border dark:border-charcoal-600 text-[13.5px]"
              >
                <div>
                  <span className="font-bold text-charcoal-900 dark:text-ivory text-[13.5px]">
                    {dept.name}
                  </span>
                  <span className="text-[12.5px] font-mono text-muted ml-2">
                    [{dept.code || 'NO-CODE'}]
                  </span>
                  <span className="text-[12.5px] font-mono text-muted ml-2">
                    ({dept.employee_count} staff)
                  </span>
                </div>
                <button
                  onClick={() => setDeptToDelete(dept)}
                  className="p-1.5 text-muted hover:text-coral transition-colors"
                  title="Deactivate department"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Section 4: Profile & Appearance ─────────────────── */}
        <Card
          title="Operator Profile &amp; Interface"
          subtitle="Update account information and workspace appearance theme"
          className="bg-white dark:bg-charcoal-800"
        >
          <div className="space-y-4 pt-2">
            <Input
              label="Operator Full Name"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Administrator Name"
            />
            <Input
              label="Update Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              helperText="Min. 6 characters if updating"
              mono
            />

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-ivory-50 dark:bg-charcoal-700/40 border border-canvas-border dark:border-charcoal-600">
              <div>
                <p className="font-bold text-[14px] text-charcoal-900 dark:text-ivory">
                  Color Theme Palette
                </p>
                <p className="text-[13px] text-muted mt-0.5">
                  Currently active: {isDark ? 'Deep Charcoal' : 'Warm Ivory Canvas'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={toggleTheme}
                icon={isDark ? Sun : Moon}
              >
                {isDark ? 'Warm Ivory' : 'Dark Mode'}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* ── Add Department Modal ─────────────────────────────── */}
      <Modal
        isOpen={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title="Add Business Department"
        subtitle="Create a new department unit for staff categorization"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateDepartment} className="space-y-4">
          <Input
            label="Department Name"
            value={newDeptName}
            onChange={(e) => setNewDeptName(e.target.value)}
            placeholder="e.g. Legal & Compliance"
            required
          />
          <Input
            label="Department Code"
            value={newDeptCode}
            onChange={(e) => setNewDeptCode(e.target.value)}
            placeholder="e.g. LEG"
            helperText="Short uppercase code"
            mono
          />

          <div className="flex justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setDeptModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={deptSubmitting}>
              Create Department
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Deactivate Department Confirmation ───────────────── */}
      <ConfirmationModal
        isOpen={!!deptToDelete}
        onClose={() => setDeptToDelete(null)}
        onConfirm={handleDeleteDepartment}
        title="Deactivate Business Department"
        message={`Are you sure you want to deactivate department '${deptToDelete?.name}'? Active employee records will remain preserved.`}
        confirmText="Deactivate Department"
        cancelText="Cancel"
        isDanger={true}
      />
    </div>
  );
}
