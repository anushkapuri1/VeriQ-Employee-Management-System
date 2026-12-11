import React, { useState, useEffect } from 'react';
import { Shield, Plus, Users, CheckCircle2 } from 'lucide-react';
import { rolesAPI, authAPI } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function RolesPermissions() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [roleModal, setRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permissions: [] });

  const toast = useToast();

  const loadAll = async () => {
    try {
      setLoading(true);
      const [rRes, pRes, uRes] = await Promise.all([
        rolesAPI.getRoles(),
        rolesAPI.getPermissions(),
        authAPI.getCompanyUsers(),
      ]);
      setRoles(rRes.data.roles || []);
      setPermissions(pRes.data.permissions || []);
      setUsers(uRes.data.users || []);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load RBAC configuration');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const openModal = (role = null) => {
    setEditingRole(role);
    if (role) {
      setRoleForm({ name: role.name, description: role.description || '', permissions: role.permissions || [] });
    } else {
      setRoleForm({ name: '', description: '', permissions: [] });
    }
    setRoleModal(true);
  };

  const togglePerm = (code) => {
    setRoleForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(code)
        ? prev.permissions.filter((p) => p !== code)
        : [...prev.permissions, code],
    }));
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    try {
      if (editingRole) {
        await rolesAPI.updateRole(editingRole.id, roleForm);
        toast.success('Role updated.');
      } else {
        await rolesAPI.createRole(roleForm);
        toast.success('Custom role created.');
      }
      setRoleModal(false);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to save role');
    }
  };

  const handleAssignUserRole = async (userId, baseRole, customRoleId) => {
    try {
      await rolesAPI.assignRole({
        user_id: userId,
        role: baseRole,
        custom_role_id: customRoleId ? Number(customRoleId) : 0,
      });
      toast.success('User permissions updated.');
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Assignment failed');
    }
  };

  if (loading) return <LoadingState message="Loading Roles & Granular Permissions..." />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#356AE6] dark:text-[#7AA2FF]" />
            <span>Custom Roles &amp; Granular Permissions</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Configure custom company roles (Project Manager, Store Manager, Nursing Supervisor, HOD) and assign permissions
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={() => openModal()} icon={Plus}>
          Create Custom Role
        </Button>
      </div>

      {/* Custom Roles Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {roles.map((r) => (
          <Card key={r.id} className="p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#356AE6]/10 text-[#356AE6] dark:text-[#7AA2FF]">
                  {r.code}
                </span>
                <button onClick={() => openModal(r)} className="text-xs text-[#138A83] hover:underline font-semibold">
                  Edit
                </button>
              </div>
              <h3 className="font-heading font-bold text-sm mt-2 text-charcoal-900 dark:text-ivory">{r.name}</h3>
              <p className="text-xs text-muted mt-1 line-clamp-2">{r.description}</p>
            </div>
            <div className="text-[11px] font-mono text-teal font-semibold pt-2 border-t border-canvas-border dark:border-charcoal-700">
              {r.permissions?.length || 0} Permissions Active
            </div>
          </Card>
        ))}
      </div>

      {/* Users Role Assignment Table */}
      <Card title="Company User Role & Custom Scope Assignment" className="p-5 overflow-x-auto">
        <table className="w-full text-left text-xs mt-2">
          <thead>
            <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Email</th>
              <th className="py-2.5 px-3">Base System Role</th>
              <th className="py-2.5 px-3">Custom Industry Role Overlay</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">{u.full_name}</td>
                <td className="py-3 px-3 font-mono text-muted">{u.email}</td>
                <td className="py-3 px-3">
                  <select
                    value={u.role}
                    onChange={(e) => handleAssignUserRole(u.id, e.target.value, u.custom_role_id)}
                    className="px-2.5 py-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 font-mono text-[11px]"
                  >
                    <option value="COMPANY_OWNER">Company Owner</option>
                    <option value="COMPANY_ADMIN">Company Admin</option>
                    <option value="HR_MANAGER">HR Manager</option>
                    <option value="EMPLOYEE">Employee</option>
                    <option value="CUSTOM">Custom Role Only</option>
                  </select>
                </td>
                <td className="py-3 px-3">
                  <select
                    value={u.custom_role_id || ''}
                    onChange={(e) => handleAssignUserRole(u.id, u.role, e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800 text-[11px]"
                  >
                    <option value="">None (Use Base Role Only)</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {roleModal && (
        <Modal isOpen={true} onClose={() => setRoleModal(false)} title={editingRole ? `Edit Role: ${editingRole.name}` : 'Create Custom Role'}>
          <form onSubmit={handleSaveRole} className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
            <input
              required
              value={roleForm.name}
              onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
              placeholder="Role Name (e.g. Shift Supervisor, QA Lead)"
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <input
              value={roleForm.description}
              onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
              placeholder="Description of responsibilities..."
              className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800"
            />
            <div>
              <div className="font-mono text-[11px] uppercase text-muted mb-2 font-bold">
                Assign Granular Permissions ({roleForm.permissions.length} selected)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto p-1">
                {permissions.map((p) => (
                  <label key={p.code} className="flex items-start gap-2 p-2 rounded-lg border border-canvas-border dark:border-charcoal-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={roleForm.permissions.includes(p.code)}
                      onChange={() => togglePerm(p.code)}
                    />
                    <div>
                      <div className="font-semibold text-charcoal-900 dark:text-ivory">{p.name}</div>
                      <div className="text-[10px] font-mono text-muted">{p.module} • {p.code}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setRoleModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Save Role</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
