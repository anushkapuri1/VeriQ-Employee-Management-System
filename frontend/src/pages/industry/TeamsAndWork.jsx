import React, { useState, useEffect } from 'react';
import { Layers, Plus, Users, UserPlus, CheckCircle2, Clock, Briefcase, Trash2 } from 'lucide-react';
import { workspaceAPI, employeesAPI, departmentsAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function TeamsAndWork() {
  const [tab, setTab] = useState('teams'); // 'teams' | 'assignments' | 'workload'
  const [teams, setTeams] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [teamModal, setTeamModal] = useState(false);
  const [teamForm, setTeamForm] = useState({ name: '', code: '', department_id: '', team_leader_id: '', description: '' });

  const [memberModalTeam, setMemberModalTeam] = useState(null);
  const [memberForm, setMemberForm] = useState({ employee_id: '', member_role: 'Developer', allocation_pct: 100 });

  const [assignModal, setAssignModal] = useState(false);
  const [assignForm, setAssignForm] = useState({ title: '', team_id: '', employee_id: '', priority: 'medium', due_date: '', estimated_hours: 8, description: '' });

  const { industryConfig, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('teams.manage');
  const teamLabel = industryConfig?.terminology?.team_label || 'Project Teams';
  const workLabel = industryConfig?.terminology?.work_label || 'Work Allocation';

  const loadAll = async () => {
    try {
      setLoading(true);
      const [tRes, aRes, wRes, eRes, dRes] = await Promise.all([
        workspaceAPI.getTeams(),
        workspaceAPI.getAssignments(),
        workspaceAPI.getWorkload(),
        employeesAPI.getAll({ per_page: 100 }),
        departmentsAPI.getAll(),
      ]);
      setTeams(tRes.data.teams || []);
      setAssignments(aRes.data.assignments || []);
      setWorkload(wRes.data.workload || []);
      setEmployees(eRes.data.employees || []);
      setDepartments(dRes.data.departments || []);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load teams & workload');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    try {
      await workspaceAPI.createTeam({
        ...teamForm,
        department_id: teamForm.department_id ? Number(teamForm.department_id) : null,
        team_leader_id: teamForm.team_leader_id ? Number(teamForm.team_leader_id) : null,
      });
      toast.success('Team created successfully.');
      setTeamModal(false);
      setTeamForm({ name: '', code: '', department_id: '', team_leader_id: '', description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to create team');
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberModalTeam || !memberForm.employee_id) return;
    try {
      await workspaceAPI.addTeamMember(memberModalTeam.id, {
        employee_id: Number(memberForm.employee_id),
        member_role: memberForm.member_role,
        allocation_pct: Number(memberForm.allocation_pct),
      });
      toast.success('Member added to team.');
      setMemberModalTeam(null);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to add team member');
    }
  };

  const handleCreateAssignment = async (e) => {
    e.preventDefault();
    try {
      await workspaceAPI.createAssignment({
        ...assignForm,
        team_id: assignForm.team_id ? Number(assignForm.team_id) : null,
        employee_id: Number(assignForm.employee_id),
        estimated_hours: Number(assignForm.estimated_hours),
      });
      toast.success('Work responsibility assigned.');
      setAssignModal(false);
      setAssignForm({ title: '', team_id: '', employee_id: '', priority: 'medium', due_date: '', estimated_hours: 8, description: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to assign work');
    }
  };

  const handleAssignmentStatus = async (item, newStatus) => {
    try {
      await workspaceAPI.updateAssignment(item.id, { status: newStatus });
      toast.success('Status updated.');
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Update failed');
    }
  };

  if (loading) return <LoadingState message={`Loading ${teamLabel} & ${workLabel}...`} />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#356AE6] dark:text-[#7AA2FF]" />
            <span>{teamLabel} &amp; {workLabel}</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Organize teams, assign team leaders, allocate work responsibilities, and monitor live workload distribution
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setTeamModal(true)} icon={Plus}>
              New Team
            </Button>
            <Button variant="primary" size="sm" onClick={() => setAssignModal(true)} icon={Briefcase}>
              Assign Work
            </Button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 w-fit text-xs font-mono">
        {[
          ['teams', `${teamLabel} (${teams.length})`],
          ['assignments', `${workLabel} (${assignments.length})`],
          ['workload', `Workload Overview (${workload.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-3.5 py-1.5 rounded-lg font-bold transition-all ${
              tab === key ? 'bg-white dark:bg-charcoal-700 text-charcoal-900 dark:text-ivory shadow-xs' : 'text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'teams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.length === 0 ? (
            <Card className="p-8 text-center text-muted text-sm md:col-span-3">
              No teams configured yet. Create a team and assign a team leader.
            </Card>
          ) : (
            teams.map((t) => (
              <Card key={t.id} className="p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-[#356AE6]/10 text-[#356AE6] dark:text-[#7AA2FF]">
                      {t.code}
                    </span>
                    <h3 className="font-heading font-bold text-base text-charcoal-900 dark:text-ivory mt-1.5">
                      {t.name}
                    </h3>
                    <p className="text-xs text-muted mt-0.5">
                      Lead: <strong className="text-charcoal-800 dark:text-ivory">{t.team_leader_name || 'Unassigned'}</strong>
                    </p>
                  </div>
                  {canManage && (
                    <Button size="xs" variant="outline" onClick={() => setMemberModalTeam(t)} icon={UserPlus}>
                      Add
                    </Button>
                  )}
                </div>

                {t.description && <p className="text-xs text-muted">{t.description}</p>}

                <div className="space-y-1.5 pt-2 border-t border-canvas-border dark:border-charcoal-700">
                  <div className="text-[11px] font-mono text-muted uppercase">
                    Members ({t.members?.length || 0}) • Open Items: {t.open_assignments || 0}
                  </div>
                  {(t.members || []).map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-xs py-1">
                      <span>{m.employee_name} <span className="text-muted">({m.member_role})</span></span>
                      <span className="font-mono text-[11px] text-[#138A83] font-bold">{m.allocation_pct}%</span>
                    </div>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'assignments' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Responsibility</th>
                <th className="py-2.5 px-3">Assignee</th>
                <th className="py-2.5 px-3">Team</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Est. Hrs</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {assignments.length === 0 ? (
                <tr><td colSpan="7" className="py-8 text-center text-muted">No work assignments created yet.</td></tr>
              ) : (
                assignments.map((a) => (
                  <tr key={a.id} className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40">
                    <td className="py-3 px-3 font-semibold text-charcoal-900 dark:text-ivory">{a.title}</td>
                    <td className="py-3 px-3">{a.employee_name}</td>
                    <td className="py-3 px-3 font-mono text-[11px] text-muted">{a.team_name || '—'}</td>
                    <td className="py-3 px-3 uppercase font-mono text-[11px]">{a.priority}</td>
                    <td className="py-3 px-3 font-mono">{a.estimated_hours}h</td>
                    <td className="py-3 px-3 font-mono text-muted">{a.due_date || '—'}</td>
                    <td className="py-3 px-3">
                      <select
                        value={a.status}
                        onChange={(e) => handleAssignmentStatus(a, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-[11px] font-mono"
                      >
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="review">In Review</option>
                        <option value="completed">Completed</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'workload' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Staff Member</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">Active Responsibilities</th>
                <th className="py-2.5 px-3">Estimated Load</th>
                <th className="py-2.5 px-3">Team Allocation</th>
                <th className="py-2.5 px-3">Load Standing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {workload.map((w) => (
                <tr key={w.employee_id}>
                  <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">{w.full_name}</td>
                  <td className="py-3 px-3 text-muted">{w.department_name}</td>
                  <td className="py-3 px-3 font-mono">{w.active_tasks}</td>
                  <td className="py-3 px-3 font-mono">{w.estimated_hours} hrs</td>
                  <td className="py-3 px-3 font-mono">{w.team_allocation_pct}%</td>
                  <td className="py-3 px-3">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase ${
                      w.load_status === 'overloaded' ? 'bg-coral/15 text-coral'
                        : w.load_status === 'optimal' ? 'bg-teal/15 text-teal'
                        : 'bg-gray-500/15 text-muted'
                    }`}>
                      {w.load_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create Team Modal */}
      {teamModal && (
        <Modal isOpen={true} onClose={() => setTeamModal(false)} title={`Create ${teamLabel}`}>
          <form onSubmit={handleCreateTeam} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={teamForm.name}
                onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })}
                placeholder="Team Name (e.g. Core API Squad)"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
              <input
                required
                value={teamForm.code}
                onChange={(e) => setTeamForm({ ...teamForm, code: e.target.value.toUpperCase() })}
                placeholder="Code (e.g. API-SQ)"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={teamForm.department_id}
                onChange={(e) => setTeamForm({ ...teamForm, department_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="">Select Department (Optional)</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <select
                value={teamForm.team_leader_id}
                onChange={(e) => setTeamForm({ ...teamForm, team_leader_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="">Assign Team Leader</option>
                {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name}</option>)}
              </select>
            </div>
            <textarea
              rows={2}
              value={teamForm.description}
              onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })}
              placeholder="Team scope / responsibility..."
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setTeamModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Create Team</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Member Modal */}
      {memberModalTeam && (
        <Modal isOpen={true} onClose={() => setMemberModalTeam(null)} title={`Assign Member to ${memberModalTeam.name}`}>
          <form onSubmit={handleAddMember} className="space-y-3 text-xs">
            <select
              required
              value={memberForm.employee_id}
              onChange={(e) => setMemberForm({ ...memberForm, employee_id: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            >
              <option value="">Select Employee</option>
              {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name} ({emp.employee_id_number})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                value={memberForm.member_role}
                onChange={(e) => setMemberForm({ ...memberForm, member_role: e.target.value })}
                placeholder="Role (e.g. Backend Dev, QA)"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
              <input
                type="number"
                min="10"
                max="100"
                value={memberForm.allocation_pct}
                onChange={(e) => setMemberForm({ ...memberForm, allocation_pct: e.target.value })}
                placeholder="Allocation %"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setMemberModalTeam(null)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Assign Member</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Assign Work Modal */}
      {assignModal && (
        <Modal isOpen={true} onClose={() => setAssignModal(false)} title={`Assign ${workLabel}`}>
          <form onSubmit={handleCreateAssignment} className="space-y-3 text-xs">
            <input
              required
              value={assignForm.title}
              onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })}
              placeholder="Assignment Title (e.g. Payment Gateway Integration)"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                required
                value={assignForm.employee_id}
                onChange={(e) => setAssignForm({ ...assignForm, employee_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="">Select Assignee *</option>
                {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name}</option>)}
              </select>
              <select
                value={assignForm.team_id}
                onChange={(e) => setAssignForm({ ...assignForm, team_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="">Optional Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select
                value={assignForm.priority}
                onChange={(e) => setAssignForm({ ...assignForm, priority: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
              <input
                type="date"
                value={assignForm.due_date}
                onChange={(e) => setAssignForm({ ...assignForm, due_date: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
              <input
                type="number"
                value={assignForm.estimated_hours}
                onChange={(e) => setAssignForm({ ...assignForm, estimated_hours: e.target.value })}
                placeholder="Est. Hours"
                className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAssignModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Assign Work</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
