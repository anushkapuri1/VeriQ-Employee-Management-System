import React, { useState, useEffect } from 'react';
import { Cpu, Award, Plus, CheckCircle2, Trash2, ShieldCheck } from 'lucide-react';
import { workspaceAPI, employeesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function SkillsAndCerts() {
  const [tab, setTab] = useState('matrix'); // 'matrix' | 'catalogue' | 'certs'
  const [skills, setSkills] = useState([]);
  const [empSkills, setEmpSkills] = useState([]);
  const [certs, setCerts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [skillModal, setSkillModal] = useState(false);
  const [skillForm, setSkillForm] = useState({ name: '', category: 'Technical', description: '' });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ employee_id: '', skill_id: '', proficiency_level: 3, years_experience: 1, is_verified: true });

  const [certModal, setCertModal] = useState(false);
  const [certForm, setCertForm] = useState({
    employee_id: '', title: '', issuing_authority: '', credential_id: '', category: 'Technical', issued_date: '', expiry_date: '', verified: true
  });

  const { industryConfig, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('skills.manage');
  const titleLabel = industryConfig?.terminology?.skills_label || 'Skills & Certifications';

  const loadAll = async () => {
    try {
      setLoading(true);
      const [skRes, esRes, ctRes, eRes] = await Promise.all([
        workspaceAPI.getSkills(),
        workspaceAPI.getEmployeeSkills(),
        workspaceAPI.getCertifications(),
        hasPermission('employees.view') ? employeesAPI.getAll({ per_page: 100 }) : Promise.resolve({ data: { employees: [] } }),
      ]);
      setSkills(skRes.data.skills || []);
      setEmpSkills(esRes.data.employee_skills || []);
      setCerts(ctRes.data.certifications || []);
      setEmployees(eRes.data.employees || []);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load skills data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateSkill = async (e) => {
    e.preventDefault();
    try {
      await workspaceAPI.createSkill(skillForm);
      toast.success('Skill added to catalogue.');
      setSkillModal(false);
      setSkillForm({ name: '', category: 'Technical', description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to add skill');
    }
  };

  const handleAssignSkill = async (e) => {
    e.preventDefault();
    try {
      await workspaceAPI.assignEmployeeSkill({
        ...assignForm,
        employee_id: Number(assignForm.employee_id),
        skill_id: Number(assignForm.skill_id),
        proficiency_level: Number(assignForm.proficiency_level),
        years_experience: Number(assignForm.years_experience),
      });
      toast.success('Employee skill recorded.');
      setAssignModal(false);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Assignment failed');
    }
  };

  const handleCreateCert = async (e) => {
    e.preventDefault();
    try {
      await workspaceAPI.createCertification({
        ...certForm,
        employee_id: Number(certForm.employee_id),
      });
      toast.success('Certification recorded.');
      setCertModal(false);
      setCertForm({ employee_id: '', title: '', issuing_authority: '', credential_id: '', category: 'Technical', issued_date: '', expiry_date: '', verified: true });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to record certification');
    }
  };

  if (loading) return <LoadingState message={`Loading ${titleLabel}...`} />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <Cpu className="w-6 h-6 text-[#138A83]" />
            <span>{titleLabel}</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Track workforce skills catalogue, proficiency levels (1-5), and verified industry certifications
          </p>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setSkillModal(true)} icon={Plus}>
              Add Skill
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAssignModal(true)} icon={Cpu}>
              Tag Employee Skill
            </Button>
            <Button variant="primary" size="sm" onClick={() => setCertModal(true)} icon={Award}>
              Add Certification
            </Button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 w-fit text-xs font-mono">
        {[
          ['matrix', `Skill Matrix (${empSkills.length})`],
          ['catalogue', `Catalogue (${skills.length})`],
          ['certs', `Certifications (${certs.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-1.5 rounded-lg font-bold transition-all ${
              tab === k ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs' : 'text-muted'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'matrix' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Skill</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Proficiency</th>
                <th className="py-2.5 px-3">Experience</th>
                <th className="py-2.5 px-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {empSkills.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-muted">No employee skills tagged yet.</td></tr>
              ) : (
                empSkills.map((es) => (
                  <tr key={es.id}>
                    <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">{es.employee_name}</td>
                    <td className="py-3 px-3 font-semibold text-[#356AE6] dark:text-[#7AA2FF]">{es.skill_name}</td>
                    <td className="py-3 px-3 font-mono text-muted">{es.skill_category}</td>
                    <td className="py-3 px-3 font-mono font-bold">Level {es.proficiency_level} / 5</td>
                    <td className="py-3 px-3 font-mono">{es.years_experience} yrs</td>
                    <td className="py-3 px-3">
                      {es.is_verified ? (
                        <span className="inline-flex items-center gap-1 text-teal font-mono font-bold text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : canManage ? (
                        <button
                          onClick={() => workspaceAPI.verifyEmployeeSkill(es.id).then(loadAll)}
                          className="text-[11px] font-mono text-amber-500 underline"
                        >
                          Verify Now
                        </button>
                      ) : (
                        <span className="text-muted">Pending</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'catalogue' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {skills.map((sk) => (
            <Card key={sk.id} className="p-3.5 flex items-center justify-between">
              <div>
                <div className="font-heading font-bold text-sm text-charcoal-900 dark:text-ivory">{sk.name}</div>
                <div className="text-[11px] font-mono text-muted">{sk.category} • {sk.employee_count || 0} staff</div>
              </div>
              {canManage && (
                <button
                  onClick={() => workspaceAPI.deleteSkill(sk.id).then(loadAll)}
                  className="p-1 text-muted hover:text-coral"
                  title="Archive Skill"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === 'certs' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Certification / Training</th>
                <th className="py-2.5 px-3">Issuing Authority</th>
                <th className="py-2.5 px-3">Credential ID</th>
                <th className="py-2.5 px-3">Expiry Date</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {certs.length === 0 ? (
                <tr><td colSpan="6" className="py-8 text-center text-muted">No certifications recorded yet.</td></tr>
              ) : (
                certs.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">{c.employee_name}</td>
                    <td className="py-3 px-3 font-semibold">{c.title}</td>
                    <td className="py-3 px-3 text-muted">{c.issuing_authority}</td>
                    <td className="py-3 px-3 font-mono">{c.credential_id || '—'}</td>
                    <td className="py-3 px-3 font-mono text-muted">{c.expiry_date || 'No Expiry'}</td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase ${
                        c.verification_status === 'verified' ? 'bg-teal/15 text-teal' : 'bg-amber-500/15 text-amber-500'
                      }`}>
                        {c.verification_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {/* Modals */}
      {skillModal && (
        <Modal isOpen={true} onClose={() => setSkillModal(false)} title="Add Skill to Catalogue">
          <form onSubmit={handleCreateSkill} className="space-y-3 text-xs">
            <input
              required
              value={skillForm.name}
              onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
              placeholder="Skill Name (e.g. Kubernetes, First Aid, Forklift)"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <input
              value={skillForm.category}
              onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
              placeholder="Category (Technical, Clinical, Safety, Retail Ops)"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setSkillModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Add Skill</Button>
            </div>
          </form>
        </Modal>
      )}

      {assignModal && (
        <Modal isOpen={true} onClose={() => setAssignModal(false)} title="Tag Employee Skill & Proficiency">
          <form onSubmit={handleAssignSkill} className="space-y-3 text-xs">
            <select
              required
              value={assignForm.employee_id}
              onChange={(e) => setAssignForm({ ...assignForm, employee_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            >
              <option value="">Select Employee *</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </select>
            <select
              required
              value={assignForm.skill_id}
              onChange={(e) => setAssignForm({ ...assignForm, skill_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            >
              <option value="">Select Skill *</option>
              {skills.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.category})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={assignForm.proficiency_level}
                onChange={(e) => setAssignForm({ ...assignForm, proficiency_level: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value={1}>Level 1 - Beginner</option>
                <option value={2}>Level 2 - Elementary</option>
                <option value={3}>Level 3 - Intermediate</option>
                <option value={4}>Level 4 - Advanced</option>
                <option value={5}>Level 5 - Expert</option>
              </select>
              <input
                type="number"
                step="0.5"
                value={assignForm.years_experience}
                onChange={(e) => setAssignForm({ ...assignForm, years_experience: e.target.value })}
                placeholder="Years Exp"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAssignModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Save Employee Skill</Button>
            </div>
          </form>
        </Modal>
      )}

      {certModal && (
        <Modal isOpen={true} onClose={() => setCertModal(false)} title="Record Employee Certification / Training">
          <form onSubmit={handleCreateCert} className="space-y-3 text-xs">
            <select
              required
              value={certForm.employee_id}
              onChange={(e) => setCertForm({ ...certForm, employee_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            >
              <option value="">Select Employee *</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </select>
            <input
              required
              value={certForm.title}
              onChange={(e) => setCertForm({ ...certForm, title: e.target.value })}
              placeholder="Certification Title (e.g. AWS Solutions Architect, BLS Clinical)"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={certForm.issuing_authority}
                onChange={(e) => setCertForm({ ...certForm, issuing_authority: e.target.value })}
                placeholder="Issuing Authority *"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
              <input
                value={certForm.credential_id}
                onChange={(e) => setCertForm({ ...certForm, credential_id: e.target.value })}
                placeholder="Credential / License ID"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-muted mb-1">Issued Date</label>
                <input type="date" value={certForm.issued_date} onChange={(e) => setCertForm({ ...certForm, issued_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
              </div>
              <div>
                <label className="block text-[11px] text-muted mb-1">Expiry Date</label>
                <input type="date" value={certForm.expiry_date} onChange={(e) => setCertForm({ ...certForm, expiry_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setCertModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Save Certification</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
