import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Building2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  DollarSign,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Send,
  Lock,
  AlertCircle,
  Activity,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { employeesAPI, workspaceAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import TrustProfileDrawer from '../../components/employees/TrustProfileDrawer';

export default function EmployeeProfile() {
  const [employee, setEmployee] = useState(null);
  const [trustProfile, setTrustProfile] = useState(null);
  const [skills, setSkills] = useState([]);
  const [certs, setCerts] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [trustDrawerOpen, setTrustDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  const loadExtendedProfile = async (empId) => {
    if (!empId) return;
    const [sk, ct, dc] = await Promise.all([
      workspaceAPI.getEmployeeSkills({ employee_id: empId }).catch(() => ({ data: { employee_skills: [] } })),
      workspaceAPI.getCertifications({ employee_id: empId }).catch(() => ({ data: { certifications: [] } })),
      employeesAPI.getDocuments(empId).catch(() => ({ data: { documents: [] } })),
    ]);
    setSkills(sk.data.employee_skills || []);
    setCerts(ct.data.certifications || []);
    setDocuments(dc.data.documents || []);
  };

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        const [empRes, trustRes] = await Promise.all([
          employeesAPI.getMyProfile(),
          employeesAPI.getMyTrustProfile().catch(() => ({ data: null }))
        ]);
        const emp = empRes.data.employee;
        setEmployee(emp);
        if (trustRes?.data) {
          setTrustProfile(trustRes.data);
        }
        if (emp?.id) {
          await loadExtendedProfile(emp.id);
        }
      } catch (err) {
        console.error('Failed to load profile:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, []);

  const handleUploadDoc = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !employee?.id) return;
    const fd = new FormData();
    fd.append('file', file);
    fd.append('doc_type', 'Employee_Document');
    try {
      setUploadingDoc(true);
      await employeesAPI.uploadDocument(employee.id, fd);
      toast.success('Document uploaded securely.');
      await loadExtendedProfile(employee.id);
    } catch (err) {
      toast.error(err.formattedMessage || 'Document upload failed');
    } finally {
      setUploadingDoc(false);
    }
  };

  if (loading) {
    return <LoadingState message="Fetching official workforce record..." />;
  }

  const handleRequestChange = (field) => {
    navigate('/my-requests', { state: { targetField: field } });
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto animate-fade-in">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-3xl bg-white dark:bg-[#15131C] border border-canvas-border dark:border-[#2B2738] shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-plum-900 text-lime font-display font-black text-2xl flex items-center justify-center border border-lime/30 shadow-md">
            {employee?.full_name?.charAt(0) || 'E'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-extrabold text-xl sm:text-2xl text-charcoal-900 dark:text-ivory">
                {employee?.full_name}
              </h1>
              <Badge variant="success" size="sm">
                {employee?.status || 'Active'}
              </Badge>
            </div>
            <p className="text-xs font-mono text-muted mt-1 flex items-center gap-2">
              <span>{employee?.employee_id}</span>
              <span>•</span>
              <span>{employee?.designation}</span>
              <span>•</span>
              <span>{employee?.department_name}</span>
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={() => navigate('/my-requests')}
          className="flex items-center gap-2 bg-lime text-charcoal-900 font-bold self-start sm:self-center"
        >
          <Send className="w-4 h-4" />
          <span>Request Data Correction</span>
        </Button>
      </div>

      {/* Security & Regulatory Notice */}
      <div className="p-4 rounded-2xl bg-lavender/10 border border-lavender/30 text-xs font-sans text-charcoal-800 dark:text-ivory-200 flex items-start gap-3">
        <Shield className="w-5 h-5 text-lavender flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-charcoal-900 dark:text-ivory">
            Total Quality Management (TQM) Identity Integrity Governance
          </p>
          <p className="text-muted leading-relaxed">
            In compliance with workforce accuracy protocols, modifications to personal and contact information require formal verification by Human Resources before applying to the core database. Direct modification of payroll parameters and identifier codes is restricted.
          </p>
        </div>
      </div>

      {/* VeriQ Data Trust Profile Summary Card */}
      <Card className="p-6 bg-gradient-to-br from-white via-white to-ivory-50 dark:from-[#15131C] dark:via-[#181622] dark:to-[#1F1C2B] border-plum-900/10 dark:border-plum-800/30">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 pb-6 border-b border-canvas-border dark:border-charcoal-700/60">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-plum-900 text-lime flex items-center justify-center border border-lime/30 shadow-md">
              <ShieldCheck className="w-8 h-8 text-lime" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-extrabold text-lg text-charcoal-900 dark:text-ivory">
                  Official Record Data Trust Profile
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-2xs font-mono font-bold bg-lime/20 text-charcoal-900 dark:text-lime border border-lime/40">
                  <Sparkles className="w-3 h-3 text-lime" />
                  Live Audited
                </span>
              </div>
              <p className="text-xs font-sans text-muted mt-0.5">
                Continuous field-level verification against enterprise RFC syntax, uniqueness, and corporate schema constraints.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-2xs font-mono uppercase tracking-wider text-muted">Trust Index</div>
              <div className="text-2xl font-mono font-extrabold text-charcoal-900 dark:text-ivory flex items-center gap-1.5">
                <span>{trustProfile ? `${trustProfile.trust_score}%` : '100%'}</span>
                {(!trustProfile || trustProfile.trust_score >= 90) ? (
                  <CheckCircle2 className="w-5 h-5 text-teal" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-coral" />
                )}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTrustDrawerOpen(true)}
              className="flex items-center gap-2 border-plum-900/30 dark:border-plum-700 font-semibold"
            >
              <Activity className="w-4 h-4 text-teal" />
              <span>Inspect Rules</span>
            </Button>
          </div>
        </div>

        {/* 4 Trust Pillars Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6">
          <div className="p-3.5 rounded-2xl bg-ivory-100/60 dark:bg-charcoal-800/40 border border-canvas-border dark:border-charcoal-700/60">
            <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Completeness (35%)</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono font-bold text-base text-charcoal-900 dark:text-ivory">
                {trustProfile?.metrics?.completeness ?? 100}%
              </span>
              <span className="text-2xs font-mono text-teal">Mandatory Fields</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-ivory-100/60 dark:bg-charcoal-800/40 border border-canvas-border dark:border-charcoal-700/60">
            <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Validity (30%)</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono font-bold text-base text-charcoal-900 dark:text-ivory">
                {trustProfile?.metrics?.validity ?? 100}%
              </span>
              <span className="text-2xs font-mono text-lime">RFC Syntax</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-ivory-100/60 dark:bg-charcoal-800/40 border border-canvas-border dark:border-charcoal-700/60">
            <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Uniqueness (20%)</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono font-bold text-base text-charcoal-900 dark:text-ivory">
                {trustProfile?.metrics?.uniqueness ?? 100}%
              </span>
              <span className="text-2xs font-mono text-lavender">Distinct Identity</span>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-ivory-100/60 dark:bg-charcoal-800/40 border border-canvas-border dark:border-charcoal-700/60">
            <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Consistency (15%)</span>
            <div className="flex items-baseline justify-between mt-1">
              <span className="font-mono font-bold text-base text-charcoal-900 dark:text-ivory">
                {trustProfile?.metrics?.consistency ?? 100}%
              </span>
              <span className="text-2xs font-mono text-teal">Dept Foreign Key</span>
            </div>
          </div>
        </div>

        {/* Active Issues Warning Banner if any */}
        {trustProfile && trustProfile.active_defects && trustProfile.active_defects.length > 0 && (
          <div className="mt-4 p-3.5 rounded-xl bg-coral/10 border border-coral/30 flex items-center justify-between text-xs text-charcoal-900 dark:text-ivory">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-coral flex-shrink-0" />
              <span>
                <strong>{trustProfile.active_defects.length} active data quality item(s)</strong> flagged on your record.
              </span>
            </div>
            <button
              onClick={() => navigate('/my-requests')}
              className="text-2xs font-bold text-coral hover:underline flex items-center gap-1"
            >
              <span>Submit correction</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        )}
      </Card>

      {/* Profile Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Contact & Identity Information */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
              <User className="w-4 h-4 text-lime" />
              <span>Contact & Identity</span>
            </h2>
            <span className="text-2xs font-mono text-muted">Self-Service Modifiable</span>
          </div>

          <div className="space-y-4 text-xs">
            {/* Full Name */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <div>
                <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Legal Full Name</span>
                <span className="font-bold text-sm text-charcoal-900 dark:text-ivory mt-0.5 block">
                  {employee?.full_name}
                </span>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleRequestChange('full_name')}
                className="font-mono text-2xs"
              >
                Change
              </Button>
            </div>

            {/* Email */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <div>
                <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Registered Email</span>
                <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-muted" />
                  {employee?.email}
                </span>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleRequestChange('email')}
                className="font-mono text-2xs"
              >
                Change
              </Button>
            </div>

            {/* Phone */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <div>
                <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Contact Phone</span>
                <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-muted" />
                  {employee?.phone}
                </span>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleRequestChange('phone')}
                className="font-mono text-2xs"
              >
                Change
              </Button>
            </div>

            {/* Country */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <div>
                <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Primary Residence / Jurisdiction</span>
                <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-muted" />
                  {employee?.country || 'India'}
                </span>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => handleRequestChange('country')}
                className="font-mono text-2xs"
              >
                Change
              </Button>
            </div>
          </div>
        </Card>

        {/* 2. Employment & Compensation Details */}
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-lime" />
              <span>Employment & Governance</span>
            </h2>
            <span className="text-2xs font-mono text-muted flex items-center gap-1">
              <Lock className="w-3 h-3 text-muted" />
              <span>HR Administered</span>
            </span>
          </div>

          <div className="space-y-4 text-xs">
            {/* Employee ID */}
            <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Assigned Employee Code</span>
              <span className="font-mono font-bold text-sm text-charcoal-900 dark:text-ivory mt-0.5 block">
                {employee?.employee_id}
              </span>
            </div>

            {/* Department */}
            <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Organizational Department</span>
              <span className="font-medium text-charcoal-900 dark:text-ivory mt-0.5 block flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-muted" />
                {employee?.department_name}
              </span>
            </div>

            {/* Designation */}
            <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Corporate Title</span>
              <span className="font-medium text-charcoal-900 dark:text-ivory mt-0.5 block">
                {employee?.designation}
              </span>
            </div>

            {/* Joining Date */}
            <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Service Commencement Date</span>
              <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-muted" />
                {employee?.joining_date}
              </span>
            </div>

            {/* Remuneration Parameters */}
            <div className="p-3 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 border border-canvas-border dark:border-charcoal-700/60">
              <span className="text-2xs font-mono uppercase tracking-wider text-muted block">Compensation Currency & Schedule</span>
              <span className="font-mono text-charcoal-800 dark:text-ivory-200 mt-0.5 block flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-muted" />
                <span>Currency: {employee?.salary_currency || 'INR'} • Frequency: {employee?.salary_period || 'Annual'}</span>
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Skills, Certifications & Secure Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
            Verified Skills &amp; Certifications
          </h2>
          {skills.length === 0 && certs.length === 0 ? (
            <p className="text-xs text-muted">No skills or certifications assigned to your profile yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {skills.map((s) => (
                <div key={s.id} className="p-2.5 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 flex items-center justify-between">
                  <span className="font-bold">{s.skill_name} ({s.skill_category})</span>
                  <span className="font-mono text-teal">Level {s.proficiency_level}/5</span>
                </div>
              ))}
              {certs.map((c) => (
                <div key={c.id} className="p-2.5 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 flex items-center justify-between">
                  <span>{c.title} • {c.issuing_authority}</span>
                  <span className="font-mono uppercase text-[11px]">{c.verification_status}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
              My Documents
            </h2>
            <label className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#356AE6] text-white cursor-pointer hover:opacity-90">
              {uploadingDoc ? 'Uploading...' : 'Upload PDF/Image'}
              <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.txt" onChange={handleUploadDoc} disabled={uploadingDoc} />
            </label>
          </div>
          {documents.length === 0 ? (
            <p className="text-xs text-muted">No documents uploaded yet. Allowed: PDF, PNG, JPG, DOC/DOCX, TXT (max 5 MB).</p>
          ) : (
            <div className="space-y-2 text-xs">
              {documents.map((d) => (
                <div key={d.id} className="p-2.5 rounded-xl bg-ivory-100/60 dark:bg-charcoal-800/50 flex items-center justify-between">
                  <span className="font-semibold truncate">{d.file_name}</span>
                  <span className="font-mono text-[11px] text-teal uppercase">{d.verification_status}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Full Data Trust Profile Modal Drawer */}
      <TrustProfileDrawer
        isOpen={trustDrawerOpen}
        onClose={() => setTrustDrawerOpen(false)}
        employeeId={employee?.id}
        isSelfService={true}
      />
    </div>
  );
}
