import React, { useState, useEffect } from 'react';
import {
  UserPlus,
  Users,
  Mail,
  Shield,
  Copy,
  Check,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  RefreshCw,
  KeyRound
} from 'lucide-react';
import { authAPI, invitationsAPI, employeesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

const ROLES = [
  { value: 'employee', label: 'Employee (Self-Service Portal)', desc: 'View own profile, quality status, own salary/payslips, and submit correction requests' },
  { value: 'hr_manager', label: 'HR Manager', desc: 'Manage non-financial workforce records, attendance, validation lab & TQM (no salary/bank access)' },
  { value: 'accountant', label: 'Accountant / Finance Manager', desc: 'Authorized financial role: view salary/bank details, process payroll, and generate payslips' },
  { value: 'admin', label: 'Company Administrator', desc: 'Manage company workspace, permissions, approvals & policies (financial access requires grant)' },
];

export default function UserManagement() {
  const { user, isCompanyAdmin } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  // Invite Modal State
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('employee');
  const [inviteEmployeeId, setInviteEmployeeId] = useState('');
  const [submittingInvite, setSubmittingInvite] = useState(false);
  const [generatedInviteLink, setGeneratedInviteLink] = useState('');
  const [generatedInviteData, setGeneratedInviteData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);

  // Role Edit State
  const [editingUser, setEditingUser] = useState(null);
  const [newRole, setNewRole] = useState('');
  const [updatingRole, setUpdatingRole] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersRes, invRes, empRes] = await Promise.all([
        authAPI.getCompanyUsers(),
        invitationsAPI.getAll(),
        employeesAPI.getAll({ per_page: 100 }),
      ]);
      setUsers(usersRes.data.users || []);
      setInvitations(invRes.data.invitations || []);
      setEmployees(empRes.data.employees || []);
    } catch (err) {
      console.error('Failed to load user management data:', err);
      toast.error('Failed to load team data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      toast.error('Please enter an email address');
      return;
    }

    try {
      setSubmittingInvite(true);
      const res = await invitationsAPI.create({
        email: inviteEmail.trim(),
        role: inviteRole,
        employee_id: inviteRole === 'employee' && inviteEmployeeId ? parseInt(inviteEmployeeId) : null,
      });

      const token = res.data.token || res.data.invitation?.token;
      const fullLink = `${window.location.origin}${res.data.invitation_link || `/accept-invitation?token=${token}`}`;
      setGeneratedInviteLink(fullLink);
      setGeneratedInviteData(res.data);
      if (res.data.email_sent) {
        toast.success(`Invitation email sent directly to ${inviteEmail}!`);
      } else {
        toast.info(`Invitation generated with 32-character token.`);
      }
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to create invitation');
    } finally {
      setSubmittingInvite(false);
    }
  };

  const copyTokenToClipboard = (tokenStr) => {
    if (!tokenStr) return;
    navigator.clipboard.writeText(tokenStr);
    setCopiedToken(true);
    toast.success('32-character token copied to clipboard!');
    setTimeout(() => setCopiedToken(false), 3000);
  };

  const handleTogglePayroll = async (targetUser) => {
    try {
      const nextVal = !targetUser.can_view_payroll;
      await authAPI.updateUserPermissions(targetUser.id, { can_view_payroll: nextVal });
      toast.success(`Payroll access ${nextVal ? 'granted to' : 'revoked from'} ${targetUser.full_name}`);
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to update user permissions');
    }
  };

  const handleRevokeInvite = async (invId) => {
    try {
      await invitationsAPI.revoke(invId);
      toast.success('Invitation revoked successfully');
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to revoke invitation');
    }
  };

  const handleResendInvite = async (invId) => {
    try {
      const res = await invitationsAPI.resend(invId);
      toast.success(res.data.message || 'Invitation resent successfully');
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to resend invitation');
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedInviteLink);
    setCopied(true);
    toast.success('Invitation link copied to clipboard!');
    setTimeout(() => setCopied(false), 3000);
  };

  const handleUpdateRole = async (e) => {
    e.preventDefault();
    if (!editingUser || !newRole) return;

    try {
      setUpdatingRole(true);
      await authAPI.updateUserRole(editingUser.id, { role: newRole });
      toast.success(`Role updated for ${editingUser.email}`);
      setEditingUser(null);
      await loadData();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to update role');
    } finally {
      setUpdatingRole(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading company accounts and invitations..." />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#15131C] border border-canvas-border dark:border-[#2B2738] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-lime/10 border border-lime/30 text-lime-dark dark:text-lime font-mono text-xs font-bold tracking-wider mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>ROLE-BASED ACCESS CONTROL (RBAC)</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl text-charcoal-900 dark:text-ivory">
            Team Accounts & Invitations
          </h1>
          <p className="text-xs text-muted max-w-xl mt-1">
            Provision user accounts for staff and employees using secure, cryptographically generated invitation tokens.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start sm:self-center">
          <Button
            variant="outline"
            size="sm"
            onClick={loadData}
            className="font-mono text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            <span>Refresh</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setGeneratedInviteLink('');
              setInviteEmail('');
              setInviteEmployeeId('');
              setInviteRole('employee');
              setInviteModalOpen(true);
            }}
            className="bg-lime text-charcoal-900 font-bold shadow-lime-glow flex items-center gap-1.5"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite Team Member</span>
          </Button>
        </div>
      </div>

      {/* Grid: Active Users Table & Pending Invitations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Active Accounts (2 Cols) */}
        <Card className="p-6 space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <div>
              <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
                Active User Accounts ({users.length})
              </h2>
              <p className="text-2xs text-muted mt-0.5">
                Authenticated members with access to this company workspace
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-sans">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 text-2xs font-mono uppercase tracking-wider text-muted">
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">Role</th>
                  <th className="py-3 px-3">Linked Employee</th>
                  <th className="py-3 px-3">Joined</th>
                  {isCompanyAdmin && <th className="py-3 px-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-ivory-50 dark:hover:bg-charcoal-800/40 transition-colors">
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-charcoal-900 dark:text-ivory">
                        {u.full_name}
                      </div>
                      <div className="text-2xs font-mono text-muted">{u.email}</div>
                    </td>

                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-block text-[10.5px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                          u.role === 'admin'
                            ? 'bg-lime/10 text-lime-dark dark:text-lime border-lime/30'
                            : u.role === 'hr_manager'
                            ? 'bg-teal/10 text-teal border-teal/30'
                            : u.role === 'quality_manager'
                            ? 'bg-lavender/10 text-lavender border-lavender/30'
                            : 'bg-ivory-200 dark:bg-charcoal-700 text-muted border-canvas-border dark:border-charcoal-600'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 font-mono text-2xs text-muted">
                      {u.employee_code ? (
                        <span className="text-teal font-semibold">
                          {u.employee_code} ({u.employee_name})
                        </span>
                      ) : (
                        <span className="italic">None</span>
                      )}
                    </td>

                    <td className="py-3.5 px-3 font-mono text-2xs text-muted">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                    </td>

                    {isCompanyAdmin && (
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {u.role === 'hr_manager' && (
                            <button
                              onClick={() => handleTogglePayroll(u)}
                              title={u.can_view_payroll ? "Click to revoke HR payroll viewing permission" : "Click to grant HR payroll viewing permission"}
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full border transition-colors ${
                                u.can_view_payroll
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                                  : 'bg-plum-800 text-sand-muted border-plum-700 hover:bg-plum-700'
                              }`}
                            >
                              Payroll: {u.can_view_payroll ? 'Allowed' : 'Disabled'}
                            </button>
                          )}
                          {u.id !== user?.id ? (
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => {
                                setEditingUser(u);
                                setNewRole(u.role);
                              }}
                              className="font-mono text-2xs"
                            >
                              Role
                            </Button>
                          ) : (
                            <span className="text-2xs font-mono text-muted italic">You</span>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Invitations History (1 Col) */}
        <Card className="p-6 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between border-b border-canvas-border dark:border-charcoal-700 pb-3">
            <div>
              <h2 className="font-display font-extrabold text-base text-charcoal-900 dark:text-ivory">
                Invitations ({invitations.length})
              </h2>
              <p className="text-2xs text-muted mt-0.5">
                Single-use secure signup links
              </p>
            </div>
          </div>

          {invitations.length === 0 ? (
            <div className="py-12 text-center text-muted font-mono text-xs">
              No pending or past invitations.
            </div>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto no-scrollbar">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="p-3 rounded-2xl border border-canvas-border dark:border-charcoal-700/80 bg-ivory-50/50 dark:bg-charcoal-800/40 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-xs text-charcoal-900 dark:text-ivory truncate">
                      {inv.email}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                        inv.status === 'accepted'
                          ? 'bg-teal/10 text-teal border-teal/30'
                          : inv.status === 'expired'
                          ? 'bg-coral/10 text-coral border-coral/30'
                          : 'bg-lavender/10 text-lavender border-lavender/30 animate-pulse'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </div>

                  <div className="text-2xs font-mono text-muted flex items-center justify-between">
                    <span>Role: {inv.role}</span>
                    <span>Expires: {new Date(inv.expires_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                  </div>

                  {inv.token && (
                    <div className="text-[11px] font-mono text-charcoal-700 dark:text-ivory/80 bg-ivory-200/60 dark:bg-charcoal-900/60 px-2 py-1 rounded-lg border border-canvas-border dark:border-charcoal-700 flex items-center justify-between gap-1">
                      <span className="truncate text-2xs text-muted">Token:</span>
                      <span className="font-bold text-lime-dark dark:text-lime truncate select-all">{inv.token}</span>
                      <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-charcoal/10 dark:bg-white/10 text-muted flex-shrink-0">32c</span>
                    </div>
                  )}

                  <div className="pt-1.5 flex items-center justify-end gap-2 border-t border-canvas-border dark:border-charcoal-700/60 mt-1">
                    {inv.status === 'pending' && (
                      <>
                        <button
                          onClick={() => {
                            const link = `${window.location.origin}/accept-invitation?token=${inv.token}`;
                            navigator.clipboard.writeText(link);
                            toast.success('Invite link copied!');
                          }}
                          className="text-2xs font-mono text-lime-dark dark:text-lime hover:underline flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Link</span>
                        </button>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(inv.token);
                            toast.success('32-character token copied!');
                          }}
                          className="text-2xs font-mono text-muted hover:text-ivory hover:underline flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Token</span>
                        </button>
                        <button
                          onClick={() => handleResendInvite(inv.id)}
                          className="text-2xs font-mono text-teal-dark dark:text-teal hover:underline flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Resend</span>
                        </button>
                        <button
                          onClick={() => handleRevokeInvite(inv.id)}
                          className="text-2xs font-mono text-coral hover:underline"
                        >
                          Revoke
                        </button>
                      </>
                    )}
                    {inv.status === 'expired' && (
                      <button
                        onClick={() => handleResendInvite(inv.id)}
                        className="text-2xs font-mono text-teal-dark dark:text-teal hover:underline flex items-center gap-1"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Re-invite</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Invite Member Modal */}
      {inviteModalOpen && (
        <Modal
          isOpen={true}
          onClose={() => setInviteModalOpen(false)}
          title="Invite New User or Employee"
        >
          {generatedInviteLink ? (
            <div className="space-y-4 text-xs font-sans">
              <div className="p-4 rounded-2xl bg-teal/10 border border-teal/30 text-teal text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 mx-auto text-teal stroke-[2.5]" />
                <h3 className="font-bold text-sm text-charcoal-900 dark:text-ivory">
                  Invitation Created & 32-Character Token Ready
                </h3>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Recipient: <strong className="text-charcoal-900 dark:text-ivory">{inviteEmail}</strong> &bull; Role: <strong className="text-lime-dark dark:text-lime capitalize">{inviteRole}</strong>
                </p>
              </div>

              {/* Email Delivery Status Banner */}
              {generatedInviteData?.email_sent ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  <span className="font-medium text-2xs">
                    Invitation email successfully sent directly to <strong>{inviteEmail}</strong> via SMTP!
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 space-y-1 text-2xs">
                  <div className="font-bold flex items-center gap-1.5">
                    <span>Email Delivery Status:</span>
                    <span className="font-mono text-amber-600 dark:text-amber-400">
                      {generatedInviteData?.email_error || 'SMTP server not configured'}
                    </span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    The invitation link and 32-character token were generated below. Configure <code className="font-mono bg-charcoal-800 text-lime px-1 rounded">MAIL_SERVER</code> in <code className="font-mono bg-charcoal-800 text-lime px-1 rounded">backend/.env</code> to automatically dispatch live emails to inboxes.
                  </p>
                </div>
              )}

              {/* 32-Character Token */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-2xs font-mono uppercase tracking-wider text-muted">
                  <span>32-Character Invitation Token</span>
                  <span className="px-1.5 py-0.2 rounded-full bg-lime/20 text-lime-dark dark:text-lime font-bold text-[10px]">
                    32 Characters
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-lime-dark dark:text-lime select-all truncate">
                    {generatedInviteData?.token || generatedInviteData?.invitation?.token}
                  </span>
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() => copyTokenToClipboard(generatedInviteData?.token || generatedInviteData?.invitation?.token)}
                    className="font-mono text-2xs flex-shrink-0 flex items-center gap-1"
                  >
                    {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedToken ? 'Copied' : 'Copy Token'}</span>
                  </Button>
                </div>
              </div>

              {/* Direct Invitation Link */}
              <div className="space-y-1">
                <span className="block text-2xs font-mono uppercase tracking-wider text-muted">
                  Direct Invitation Link
                </span>
                <div className="p-2.5 rounded-xl bg-ivory-100 dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700 flex items-center justify-between gap-2">
                  <span className="font-mono text-2xs truncate text-charcoal-800 dark:text-ivory-200 select-all">
                    {generatedInviteLink}
                  </span>
                  <Button
                    variant="primary"
                    size="xs"
                    onClick={copyToClipboard}
                    className="bg-lime text-charcoal-900 font-bold flex-shrink-0 flex items-center gap-1"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied Link' : 'Copy Link'}</span>
                  </Button>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-canvas-border dark:border-charcoal-700">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setInviteModalOpen(false);
                    setGeneratedInviteLink('');
                    setGeneratedInviteData(null);
                    setInviteEmail('');
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateInvite} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                  Invitee Email Address *
                </label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full px-3 py-2.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime font-mono"
                />
              </div>

              <div>
                <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                  Platform Role *
                </label>
                <div className="space-y-2">
                  {ROLES.map((r) => (
                    <label
                      key={r.value}
                      className={`p-3 rounded-xl border cursor-pointer block transition-all ${
                        inviteRole === r.value
                          ? 'border-lime bg-lime/10'
                          : 'border-canvas-border dark:border-charcoal-700 hover:bg-ivory-50 dark:hover:bg-charcoal-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="inviteRole"
                          value={r.value}
                          checked={inviteRole === r.value}
                          onChange={(e) => setInviteRole(e.target.value)}
                          className="text-lime focus:ring-lime"
                        />
                        <span className="font-bold text-charcoal-900 dark:text-ivory">
                          {r.label}
                        </span>
                      </div>
                      <p className="text-2xs text-muted mt-1 ml-5">
                        {r.desc}
                      </p>
                    </label>
                  ))}
                </div>
              </div>

              {inviteRole === 'employee' && (
                <div>
                  <label className="block text-2xs font-mono uppercase tracking-wider text-muted mb-1.5">
                    Link to Existing Employee Record (Optional)
                  </label>
                  <select
                    value={inviteEmployeeId}
                    onChange={(e) => setInviteEmployeeId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-charcoal-900 dark:text-ivory focus:outline-none focus:ring-2 focus:ring-lime"
                  >
                    <option value="">Select an employee record...</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.employee_id} — {emp.full_name} ({emp.email})
                      </option>
                    ))}
                  </select>
                  <p className="text-2xs text-muted mt-1">
                    If selected, the user will be automatically linked to this employee's self-service record.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-canvas-border dark:border-charcoal-700">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setInviteModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={submittingInvite}
                  className="bg-lime text-charcoal-900 font-bold"
                >
                  {submittingInvite ? 'Generating...' : 'Generate Invite Link'}
                </Button>
              </div>
            </form>
          )}
        </Modal>
      )}

      {/* Change Role Modal */}
      {editingUser && (
        <Modal
          isOpen={true}
          onClose={() => setEditingUser(null)}
          title={`Update Role for ${editingUser.full_name}`}
        >
          <form onSubmit={handleUpdateRole} className="space-y-4 text-xs font-sans">
            <p className="text-muted">
              Select the new security and access role for <strong>{editingUser.email}</strong>:
            </p>

            <div className="space-y-2">
              {ROLES.map((r) => (
                <label
                  key={r.value}
                  className={`p-3 rounded-xl border cursor-pointer block transition-all ${
                    newRole === r.value
                      ? 'border-lime bg-lime/10'
                      : 'border-canvas-border dark:border-charcoal-700 hover:bg-ivory-50 dark:hover:bg-charcoal-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="newRole"
                      value={r.value}
                      checked={newRole === r.value}
                      onChange={(e) => setNewRole(e.target.value)}
                      className="text-lime focus:ring-lime"
                    />
                    <span className="font-bold text-charcoal-900 dark:text-ivory">
                      {r.label}
                    </span>
                  </div>
                  <p className="text-2xs text-muted mt-1 ml-5">
                    {r.desc}
                  </p>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingUser(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={updatingRole}
                className="bg-lime text-charcoal-900 font-bold"
              >
                {updatingRole ? 'Updating...' : 'Save Role'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
