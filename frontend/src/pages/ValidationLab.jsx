import React, { useState, useEffect } from 'react';
import {
  FlaskConical,
  ShieldCheck,
  ShieldAlert,
  Play,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Info,
} from 'lucide-react';
import { validationAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';

export default function ValidationLab() {
  const [testForm, setTestForm] = useState({
    field: 'all',
    employee_id: '',
    email: '',
    phone: '',
    salary: '',
    joining_date: '',
    full_name: '',
  });
  const [results, setResults] = useState([]);
  const [stats, setStats] = useState(null);
  const [running, setRunning] = useState(false);

  const toast = useToast();

  const loadStats = async () => {
    try {
      const res = await validationAPI.getStats();
      setStats(res.data);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    loadStats();
    // Execute default baseline test on initial page visit so user sees live diagnostics immediately
    runTest({
      field: 'all',
      employee_id: 'VRQ-09999',
      full_name: 'Dr. Jane Goodall',
      email: 'jane.goodall@veriq.demo',
      phone: '+1 (555) 432-8765',
      salary: '135000',
      joining_date: '2023-01-15',
    });
  }, []);

  const runTest = async (payload) => {
    try {
      setRunning(true);
      const reqData = payload || testForm;
      const res = await validationAPI.test(reqData);
      setResults(res.data.results || []);
      toast.success(
        `Tested ${res.data.summary.total_tested} checks: ${res.data.summary.passed} Passed, ${res.data.summary.failed} Blocked`
      );
      loadStats();
    } catch (err) {
      toast.error('Validation test execution failed');
    } finally {
      setRunning(false);
    }
  };

  // Test Presets
  const presets = [
    {
      title: 'Duplicate Employee ID Collision',
      desc: 'Attempting to register existing ID VRQ-00001 (Arjun Sharma)',
      data: {
        field: 'employee_id',
        employee_id: 'VRQ-00001',
        value: 'VRQ-00001',
      },
      tag: 'Primary Key Collision',
    },
    {
      title: 'Invalid Email Syntax',
      desc: 'RFC-5322 violation without domain or @ symbol',
      data: {
        field: 'email',
        email: 'marcus.vance-at-veriq',
        value: 'marcus.vance-at-veriq',
      },
      tag: 'Format Violation',
    },
    {
      title: 'Duplicate Email Conflict',
      desc: 'Attempting to re-register an existing employee email',
      data: {
        field: 'email',
        email: 'arjun.sharma@veriq.demo',
        value: 'arjun.sharma@veriq.demo',
      },
      tag: 'Uniqueness Violation',
    },
    {
      title: 'Invalid Phone Number',
      desc: 'Too short / improper digit length (less than 7 digits)',
      data: {
        field: 'phone',
        phone: '12345',
        value: '12345',
      },
      tag: 'Length Violation',
    },
    {
      title: 'Negative Remuneration',
      desc: 'Non-positive compensation amount',
      data: {
        field: 'salary',
        salary: '-75000',
        value: '-75000',
      },
      tag: 'Range Violation',
    },
    {
      title: 'Future Joining Date',
      desc: 'Joining date scheduled in the future',
      data: {
        field: 'date',
        joining_date: '2099-12-31',
        value: '2099-12-31',
      },
      tag: 'Temporal Violation',
    },
    {
      title: 'Missing Required Name',
      desc: 'Submitting a single character or empty employee name',
      data: {
        field: 'full_name',
        full_name: 'A',
        value: 'A',
      },
      tag: 'Completeness Violation',
    },
    {
      title: 'Valid Employee Specimen',
      desc: 'Fully compliant specimen adhering to all schema constraints',
      data: {
        field: 'all',
        employee_id: 'VRQ-09999',
        full_name: 'Dr. Jane Goodall',
        email: 'jane.goodall@veriq.demo',
        phone: '+1 (555) 432-8765',
        salary: '135000',
        joining_date: '2023-01-15',
      },
      tag: 'Fully Compliant',
    },
  ];

  const handleApplyPreset = (preset) => {
    const updated = {
      field: preset.data.field || 'all',
      employee_id: preset.data.employee_id || '',
      full_name: preset.data.full_name || '',
      email: preset.data.email || '',
      phone: preset.data.phone || '',
      salary: preset.data.salary || '',
      joining_date: preset.data.joining_date || '',
    };
    setTestForm(updated);
    runTest(preset.data);
  };

  const handleReset = () => {
    setTestForm({
      field: 'all',
      employee_id: '',
      full_name: '',
      email: '',
      phone: '',
      salary: '',
      joining_date: '',
    });
    setResults([]);
  };

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold veriq-page-title text-charcoal-900 dark:text-ivory">
            Interactive Validation Lab
          </h2>
          <p className="text-[13.5px] text-muted mt-1">
            Real-time dry-run testing environment for data validation rules and anomaly prevention
          </p>
        </div>

        {/* Prevention Counter Banner */}
        <div className="flex items-center gap-3 p-3 px-4 rounded-2xl bg-plum-900 text-ivory border border-plum-800">
          <ShieldAlert className="w-6 h-6 text-coral" />
          <div className="leading-tight">
            <span className="font-mono text-[22px] font-black text-lime leading-tight">
              {stats?.errors_prevented || 0}
            </span>
            <span className="text-[11.5px] text-muted-light block font-mono tracking-wider font-semibold">
              DEFECTS PREVENTED
            </span>
          </div>
        </div>
      </div>

      {/* ── Quick Test Scenario Presets ──────────────────────── */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-lime-dark" />
          <h3 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-ivory">
            One-Click Test Scenarios
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {presets.map((preset, idx) => (
            <button
              key={idx}
              onClick={() => handleApplyPreset(preset)}
              className="text-left p-3.5 rounded-2xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 hover:border-lime dark:hover:border-lime shadow-card hover:shadow-card-hover transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Badge variant={preset.tag.includes('Compliant') ? 'teal' : 'coral'}>
                    {preset.tag}
                  </Badge>
                  <Play className="w-3.5 h-3.5 text-muted group-hover:text-plum-900 dark:group-hover:text-lime transition-transform group-hover:translate-x-0.5" />
                </div>
                <h4 className="font-display font-bold text-[13.5px] text-charcoal-900 dark:text-ivory">
                  {preset.title}
                </h4>
                <p className="text-[12.5px] text-muted mt-1 leading-relaxed">
                  {preset.desc}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ── Custom Testing Workbench ─────────────────────────── */}
      <Card
        title="Custom Attribute Validation Workbench"
        subtitle="Simulate incoming employee payload against server-side validation models without altering persistent records"
        className="bg-white dark:bg-charcoal-800"
      >
        <div className="space-y-4 pt-1">
          {/* Validation Scope Selector */}
          <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-canvas-border dark:border-charcoal-700/60">
            <span className="text-[12px] font-mono font-bold text-muted uppercase tracking-wider mr-1">
              Target Scope:
            </span>
            {[
              { id: 'all', label: 'All Attributes' },
              { id: 'employee_id', label: 'Employee ID' },
              { id: 'full_name', label: 'Full Name' },
              { id: 'email', label: 'Email' },
              { id: 'phone', label: 'Phone' },
              { id: 'salary', label: 'Salary' },
              { id: 'date', label: 'Joining Date' },
            ].map((scope) => (
              <button
                key={scope.id}
                type="button"
                onClick={() => setTestForm({ ...testForm, field: scope.id })}
                className={`px-3 py-1.5 text-[13px] rounded-lg font-mono transition-all ${
                  testForm.field === scope.id
                    ? 'bg-plum-900 text-lime font-bold shadow-sm dark:bg-lime dark:text-plum-950'
                    : 'bg-ivory-200 dark:bg-charcoal-700 text-charcoal-700 dark:text-ivory-200 hover:bg-ivory-300 dark:hover:bg-charcoal-600'
                }`}
              >
                {scope.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Employee ID Specimen"
              value={testForm.employee_id}
              onChange={(e) => setTestForm({ ...testForm, employee_id: e.target.value })}
              placeholder="e.g. VRQ-00001"
              mono
            />
            <Input
              label="Full Name Specimen"
              value={testForm.full_name}
              onChange={(e) => setTestForm({ ...testForm, full_name: e.target.value })}
              placeholder="e.g. Dr. Jane Goodall"
            />
            <Input
              label="Email Specimen"
              value={testForm.email}
              onChange={(e) => setTestForm({ ...testForm, email: e.target.value })}
              placeholder="e.g. invalid-format-test"
            />
            <Input
              label="Phone Specimen"
              value={testForm.phone}
              onChange={(e) => setTestForm({ ...testForm, phone: e.target.value })}
              placeholder="e.g. 123"
            />
            <Input
              label="Salary Specimen"
              value={testForm.salary}
              onChange={(e) => setTestForm({ ...testForm, salary: e.target.value })}
              placeholder="e.g. -5000"
              mono
            />
            <Input
              label="Joining Date Specimen"
              type="date"
              value={testForm.joining_date}
              onChange={(e) => setTestForm({ ...testForm, joining_date: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700/60">
            <Button
              variant="outline"
              onClick={handleReset}
              icon={RotateCcw}
              title="Reset Form and Clear Diagnostics"
            >
              Reset Specimen
            </Button>
            <Button
              variant="primary"
              onClick={() => runTest()}
              loading={running}
              icon={Play}
            >
              Execute Diagnostic Check
            </Button>
          </div>
        </div>
      </Card>

      {/* ── Test Diagnostics Output Table or Empty State ────── */}
      {results.length > 0 ? (
        <Card
          title="Diagnostic Validation Report"
          subtitle="Real-time evaluation response with failure diagnosis and recommended corrective actions"
          noPadding
          className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] uppercase tracking-wider text-muted font-bold">
                  <th className="py-3.5 px-4 font-bold">Field</th>
                  <th className="py-3.5 px-4 font-bold">Submitted Value</th>
                  <th className="py-3.5 px-4 font-bold">Result</th>
                  <th className="py-3.5 px-4 font-bold">Rule Triggered</th>
                  <th className="py-3.5 px-4 font-bold">Diagnostic Reason</th>
                  <th className="py-3.5 px-4 font-bold">Suggested Correction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {results.map((res, i) => {
                  const isPass = res.result === 'pass';
                  return (
                    <tr
                      key={i}
                      className={
                        isPass
                          ? 'bg-teal/5 dark:bg-teal/10'
                          : 'bg-coral/5 dark:bg-coral/10'
                      }
                    >
                      <td className="py-3.5 px-4 font-bold text-[13.5px] text-charcoal-900 dark:text-ivory">
                        {res.field}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[13px] max-w-xs truncate">
                        {res.submitted_value || '<empty>'}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge variant={isPass ? 'teal' : 'coral'}>
                          {isPass ? 'PASS' : 'FAIL'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted font-medium">
                        {res.rule_triggered}
                      </td>
                      <td
                        className={`py-3.5 px-4 font-medium leading-relaxed text-[13px] ${
                          isPass ? 'text-teal' : 'text-coral'
                        }`}
                      >
                        {res.reason}
                      </td>
                      <td className="py-3.5 px-4 text-[13px] text-charcoal-700 dark:text-ivory-200">
                        {res.suggestion || 'Adheres to schema guidelines'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card className="bg-white dark:bg-charcoal-800 text-center py-10 shadow-card">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-plum-900/10 dark:bg-plum-900/40 text-plum-900 dark:text-lime flex items-center justify-center mx-auto">
              <FlaskConical className="w-6 h-6" />
            </div>
            <h4 className="font-display font-bold text-[16px] text-charcoal-900 dark:text-ivory">
              No Diagnostics Run Yet
            </h4>
            <p className="text-[13.5px] text-muted leading-relaxed">
              Select one of the 7 one-click scenario presets above or enter custom specimen values in the workbench to execute server-side validation rules.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
}
