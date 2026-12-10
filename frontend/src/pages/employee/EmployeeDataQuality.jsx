import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Send,
  Sparkles,
  Check,
  XCircle,
  FileQuestion,
  HelpCircle,
  RefreshCw,
  Info,
  History,
  Lock,
  ChevronRight
} from 'lucide-react';
import { employeesAPI } from '../../services/api';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';

export default function EmployeeDataQuality() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const loadDataQuality = async () => {
    try {
      setLoading(true);
      const res = await employeesAPI.getMyTrustProfile();
      setProfile(res.data);
    } catch (err) {
      console.error('Failed to load employee quality data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDataQuality();
  }, []);

  if (loading) {
    return <LoadingState message="Conducting real-time workforce validation audit..." />;
  }

  const trustScore = profile?.trust_score ?? 100;
  const metrics = profile?.metrics || {};
  const fields = profile?.fields || [];
  const issues = profile?.active_defects || [];
  const timeline = profile?.change_timeline || [];

  const handleFixDefect = (issue) => {
    let field = 'phone';
    if (issue.category?.toLowerCase().includes('email')) field = 'email';
    else if (issue.category?.toLowerCase().includes('name')) field = 'full_name';
    else if (issue.category?.toLowerCase().includes('country')) field = 'country';

    navigate('/my-requests', { state: { targetField: field, defectReason: issue.description } });
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Validated':
        return <Badge variant="success" size="sm">Validated</Badge>;
      case 'Invalid':
        return <Badge variant="danger" size="sm">Invalid</Badge>;
      case 'Missing':
        return <Badge variant="warning" size="sm">Missing</Badge>;
      case 'Duplicate':
        return <Badge variant="danger" size="sm">Duplicate</Badge>;
      case 'Pending Verification':
        return <Badge variant="info" size="sm">Pending HR Review</Badge>;
      default:
        return <Badge variant="neutral" size="sm">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Top Quality Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#15131C] border border-canvas-border dark:border-[#2B2738] shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal font-mono text-xs font-bold tracking-wider">
            <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
            <span>PERSONAL DATA TRUST PROFILE</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl text-charcoal-900 dark:text-ivory">
            Personal Record Trust Index
          </h1>
          <p className="text-xs text-muted max-w-xl leading-relaxed">
            VeriQ continuously tests your employment record against four precision metrics: Completeness, Validity, Uniqueness, and Consistency.
          </p>
        </div>

        <div className="flex items-center gap-4 p-4 rounded-2xl bg-ivory-100/80 dark:bg-charcoal-800/80 border border-canvas-border dark:border-charcoal-700">
          <div className="text-right">
            <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Trust Score</span>
            <span className="font-display font-black text-3xl text-charcoal-900 dark:text-ivory">
              {trustScore}%
            </span>
          </div>
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
              issues.length === 0 ? 'bg-teal text-white shadow-teal-glow' : 'bg-coral text-white'
            }`}
          >
            {issues.length === 0 ? <Check className="w-6 h-6 stroke-[3]" /> : issues.length}
          </div>
        </div>
      </div>

      {/* 4 Pillars Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4 text-center space-y-1">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Completeness (35%)</span>
          <span className="font-display font-extrabold text-xl text-charcoal-900 dark:text-ivory">
            {metrics.completeness}%
          </span>
          <span className="text-[11px] text-muted block">Required fields populated</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Validity (30%)</span>
          <span className="font-display font-extrabold text-xl text-charcoal-900 dark:text-ivory">
            {metrics.validity}%
          </span>
          <span className="text-[11px] text-muted block">Format rules satisfied</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Uniqueness (20%)</span>
          <span className="font-display font-extrabold text-xl text-charcoal-900 dark:text-ivory">
            {metrics.uniqueness}%
          </span>
          <span className="text-[11px] text-muted block">Identifier & email unique</span>
        </Card>

        <Card className="p-4 text-center space-y-1">
          <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Consistency (15%)</span>
          <span className="font-display font-extrabold text-xl text-charcoal-900 dark:text-ivory">
            {metrics.consistency}%
          </span>
          <span className="text-[11px] text-muted block">Active department link</span>
        </Card>
      </div>

      {/* Zero Defect Celebration or Defect Notice */}
      {issues.length === 0 ? (
        <Card className="p-6 bg-gradient-to-r from-teal/10 via-lime/5 to-transparent border-teal/30 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-teal/20 text-teal flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-6 h-6 text-teal" />
          </div>
          <div>
            <h3 className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
              Zero Active Defects Detected
            </h3>
            <p className="text-xs text-muted mt-0.5">
              Your employee record satisfies all organizational validation constraints, phone numbering ITU conventions, and RFC email syntax rules.
            </p>
          </div>
        </Card>
      ) : (
        <Card className="p-6 bg-coral/5 border-coral/30 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-coral flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-display font-bold text-sm text-charcoal-900 dark:text-ivory">
                {issues.length} Data Quality Anomaly Detected
              </h3>
              <p className="text-xs text-muted mt-0.5">
                The database quality scanner flagged issues in your record. Review the remediation suggestions below and submit a correction request to update your details.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="p-4 rounded-xl border border-coral/20 bg-white dark:bg-charcoal-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="danger" size="sm">
                      {issue.category}
                    </Badge>
                    <span className="text-2xs font-mono text-muted">Rule: {issue.rule_name || issue.category}</span>
                  </div>
                  <p className="text-xs font-semibold text-charcoal-900 dark:text-ivory mt-1">
                    {issue.description}
                  </p>
                  {issue.suggested_correction && (
                    <p className="text-2xs text-teal font-mono">
                      Remediation: {issue.suggested_correction}
                    </p>
                  )}
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleFixDefect(issue)}
                  className="flex items-center gap-1.5 bg-lime text-charcoal-900 font-bold self-start sm:self-center"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Fix with Request</span>
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Field-by-Field Verification Breakdown */}
      <Card className="p-6 space-y-4">
        <div className="border-b border-canvas-border dark:border-charcoal-700 pb-3 flex items-center justify-between">
          <div>
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
              Attribute Validation Status
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Field-level verification status with explainable rules
            </p>
          </div>
          <Button
            variant="outline"
            size="xs"
            onClick={() => navigate('/my-requests')}
            className="text-xs font-bold"
          >
            Submit Correction Request
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {fields.map((f) => (
            <div
              key={f.field}
              className="p-3.5 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/60 border border-canvas-border dark:border-charcoal-700/60 flex flex-col justify-between space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-wider text-muted block">
                    {f.label}
                  </span>
                  <span className="font-bold text-xs text-charcoal-900 dark:text-ivory block mt-0.5">
                    {f.value || <span className="text-coral italic font-mono">[Missing]</span>}
                  </span>
                </div>
                <div>{getStatusBadge(f.status)}</div>
              </div>

              <div className="pt-2 border-t border-canvas-border/50 dark:border-charcoal-700/50 flex items-center justify-between">
                <span className="text-[10.5px] font-mono text-muted truncate max-w-[240px]">
                  {f.rule_name}
                </span>
                {f.is_modifiable_by_employee && (
                  <button
                    onClick={() => navigate('/my-requests', { state: { targetField: f.field } })}
                    className="text-[11px] font-bold text-lime-dark dark:text-lime hover:underline"
                  >
                    Edit
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Change History Timeline */}
      {timeline.length > 0 && (
        <Card className="p-6 space-y-4">
          <div className="border-b border-canvas-border dark:border-charcoal-700 pb-3 flex items-center justify-between">
            <div>
              <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
                <History className="w-4 h-4 text-lavender" />
                <span>Personal Data Change Timeline</span>
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Audit history of changes recorded for your employment record
              </p>
            </div>
          </div>

          <div className="relative pl-6 space-y-3 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-canvas-border dark:before:bg-charcoal-700">
            {timeline.slice(0, 5).map((evt, idx) => (
              <div key={evt.id || idx} className="relative space-y-1">
                <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-white dark:bg-charcoal-900 border-2 border-lime" />
                <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/60 border border-canvas-border dark:border-charcoal-700 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-lime-dark dark:text-lime">
                      {evt.action}
                    </span>
                    <span className="text-[10.5px] font-mono text-muted">
                      {new Date(evt.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-charcoal-800 dark:text-ivory-200">
                    {evt.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Formula & Legal Disclaimer Note */}
      <div className="p-4 rounded-2xl bg-ivory-100/60 dark:bg-charcoal-800/60 border border-canvas-border dark:border-charcoal-700 text-2xs text-muted space-y-1">
        <div className="flex items-center gap-1.5 text-charcoal-800 dark:text-ivory font-mono font-bold">
          <Info className="w-3.5 h-3.5 text-lime" />
          <span>Trust Calculation & Disclaimer:</span>
        </div>
        <p>
          Trust Score = (Completeness × 35%) + (Validity × 30%) + (Uniqueness × 20%) + (Consistency × 15%)
        </p>
        <p className="text-muted-foreground italic leading-relaxed">
          Format and schema validation verifies that attributes conform to structural standards (such as RFC-5322 email syntax and E.164 telecommunication protocols). It does not certify legal identity proofing or third-party mailbox ownership.
        </p>
      </div>
    </div>
  );
}
