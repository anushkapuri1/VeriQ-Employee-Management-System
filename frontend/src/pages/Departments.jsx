import React, { useState, useEffect } from 'react';
import {
  Building2,
  Plus,
  Search,
  Edit2,
  Trash2,
  Users,
  CheckCircle2,
  AlertCircle,
  FolderTree,
} from 'lucide-react';
import { departmentsAPI, employeesAPI, auditAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import EmptyState from '../components/ui/EmptyState';

export default function Departments() {
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  // Delete confirmation
  const [deleteDept, setDeleteDept] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const toast = useToast();

  const loadData = async () => {
    try {
      setLoading(true);
      const [deptRes, empRes] = await Promise.all([
        departmentsAPI.getAll(),
        employeesAPI.getAll({ per_page: 500 }).catch(() => ({ data: { employees: [] } })),
      ]);
      setDepartments(deptRes.data.departments || []);
      setEmployees(empRes.data.employees || []);
    } catch {
      toast.error('Failed to load departments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreateModal = () => {
    setEditingDept(null);
    setName('');
    setCode('');
    setDescription('');
    setErrors({});
    setModalOpen(true);
  };

  const openEditModal = (dept) => {
    setEditingDept(dept);
    setName(dept.name || '');
    setCode(dept.code || '');
    setDescription(dept.description || '');
    setErrors({});
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const newErrors = {};
    if (!name.trim()) newErrors.name = 'Department name is required';
    if (!code.trim()) newErrors.code = 'Department code is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      toast.error('Please correct the highlighted form errors');
      auditAPI.logClientEvent({
        action: editingDept ? 'DEPARTMENT_UPDATE_BLOCKED' : 'DEPARTMENT_CREATE_BLOCKED',
        entity_type: 'department',
        entity_id: editingDept?.id || null,
        failure_stage: 'validation',
        failure_reason: Object.entries(newErrors).map(([k, v]) => `${k}: ${v}`).join('; '),
        error_category: 'validation',
        status_code: 400,
        result: 'FAILURE',
        description: `Department form validation blocked: ${Object.entries(newErrors).map(([k, v]) => `${k} (${v})`).join(', ')}`,
        new_values: { name, code, description },
      }).catch(() => {});
      return;
    }

    setSubmitting(true);
    try {
      if (editingDept) {
        await departmentsAPI.update(editingDept.id, {
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim(),
        });
        toast.success(`Department "${name}" updated successfully.`);
      } else {
        await departmentsAPI.create({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          description: description.trim(),
        });
        toast.success(`Department "${name}" created successfully.`);
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      const msg = err.response?.data?.error || err.formattedMessage || 'Operation failed';
      toast.error(msg);
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteDept) return;
    setDeleting(true);
    try {
      await departmentsAPI.delete(deleteDept.id);
      toast.success(`Department "${deleteDept.name}" deleted.`);
      setDeleteDept(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete department.');
    } finally {
      setDeleting(false);
    }
  };

  // Compute employee count per department
  const getEmpCount = (deptId) => {
    return employees.filter((e) => e.department_id === deptId).length;
  };

  const filteredDepts = departments.filter((d) => {
    const q = search.toLowerCase();
    return (
      d.name.toLowerCase().includes(q) ||
      (d.code && d.code.toLowerCase().includes(q)) ||
      (d.description && d.description.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-brand-text dark:text-brandDark-text tracking-tight leading-tight">
            Departments & Divisions
          </h2>
          <p className="text-sm text-brand-text-secondary dark:text-brandDark-text-secondary mt-1">
            Organize workforce organizational hierarchy, cost centers, and departmental staffing ({departments.length} total)
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={openCreateModal} icon={Plus}>
          Add Department
        </Button>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-primary/10 dark:bg-brandDark-primary/20 text-brand-primary dark:text-brandDark-primary flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-brand-text-secondary dark:text-brandDark-text-secondary">
                Total Departments
              </p>
              <p className="text-2xl font-bold text-brand-text dark:text-brandDark-text">
                {departments.length}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-secondary/10 dark:bg-brandDark-secondary/20 text-brand-secondary dark:text-brandDark-secondary flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-brand-text-secondary dark:text-brandDark-text-secondary">
                Assigned Employees
              </p>
              <p className="text-2xl font-bold text-brand-text dark:text-brandDark-text">
                {employees.filter((e) => e.department_id).length}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <FolderTree className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-brand-text-secondary dark:text-brandDark-text-secondary">
                Average Team Size
              </p>
              <p className="text-2xl font-bold text-brand-text dark:text-brandDark-text">
                {departments.length > 0
                  ? (employees.length / departments.length).toFixed(1)
                  : '0'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Search & Actions Bar */}
      <Card className="p-4 bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border">
        <div className="relative">
          <Search className="w-4 h-4 text-brand-text-secondary absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search departments by name, code, or description..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-brand-bg/50 dark:bg-brandDark-bg/60 border border-brand-border dark:border-brandDark-border rounded-xl text-brand-text dark:text-brandDark-text placeholder-brand-text-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary"
          />
        </div>
      </Card>

      {/* Departments Table */}
      <Card className="overflow-hidden bg-white dark:bg-brandDark-card border border-brand-border dark:border-brandDark-border shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-sm text-brand-text-secondary">
            Loading company departments...
          </div>
        ) : filteredDepts.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={departments.length === 0 ? "No departments created yet" : "No matching departments"}
            description={
              departments.length === 0
                ? "Create departments such as Engineering, HR, Finance, or Sales to assign employees."
                : "Try a different search keyword."
            }
            action={
              departments.length === 0 && (
                <Button variant="primary" size="sm" onClick={openCreateModal} icon={Plus}>
                  Create First Department
                </Button>
              )
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-brand-border dark:border-brandDark-border bg-brand-bg/60 dark:bg-brandDark-sidebar/50 text-xs font-semibold uppercase text-brand-text-secondary dark:text-brandDark-text-secondary">
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Headcount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60 dark:divide-brandDark-border/60">
                {filteredDepts.map((dept) => {
                  const empCount = getEmpCount(dept.id);
                  return (
                    <tr
                      key={dept.id}
                      className="hover:bg-brand-bg/30 dark:hover:bg-brandDark-sidebar/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-brand-primary/10 dark:bg-brandDark-primary/20 text-brand-primary dark:text-brandDark-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {dept.code ? dept.code.slice(0, 2) : 'DP'}
                          </div>
                          <div>
                            <p className="font-semibold text-brand-text dark:text-brandDark-text">
                              {dept.name}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-brand-primary dark:text-brandDark-primary">
                        {dept.code}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-brand-text-secondary dark:text-brandDark-text-secondary max-w-xs truncate">
                        {dept.description || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-bg dark:bg-brandDark-bg text-brand-text dark:text-brandDark-text border border-brand-border dark:border-brandDark-border">
                          <Users className="w-3.5 h-3.5 text-brand-secondary" />
                          {empCount} {empCount === 1 ? 'employee' : 'employees'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => openEditModal(dept)}
                            className="p-1.5 rounded-lg text-brand-text-secondary hover:text-brand-primary hover:bg-brand-bg dark:hover:bg-brandDark-sidebar transition-colors"
                            title="Edit Department"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteDept(dept)}
                            className="p-1.5 rounded-lg text-brand-text-secondary hover:text-coral hover:bg-coral/10 transition-colors"
                            title="Delete Department"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Add / Edit Department Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDept ? 'Edit Department' : 'Create New Department'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {errors.form && (
            <div className="p-3 rounded-xl bg-coral/10 border border-coral/30 text-coral text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errors.form}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-brand-text dark:text-brandDark-text mb-1">
              Department Name *
            </label>
            <Input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Engineering, People Operations, Finance"
              error={errors.name}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-brand-text dark:text-brandDark-text mb-1">
              Department Code *
            </label>
            <Input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. ENG, HR, FIN, OPS"
              error={errors.code}
              required
            />
            <p className="text-[11px] text-brand-text-secondary dark:text-brandDark-text-secondary mt-1">
              A unique uppercase 2-6 character code used for employee IDs and costing.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-brand-text dark:text-brandDark-text mb-1">
              Description (Optional)
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Core responsibilities and cost allocation focus..."
              rows={3}
              className="w-full px-3.5 py-2 text-sm bg-white dark:bg-brandDark-bg border border-brand-border dark:border-brandDark-border rounded-xl text-brand-text dark:text-brandDark-text placeholder-brand-text-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-brand-border dark:border-brandDark-border">
            <Button variant="outline" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit" loading={submitting}>
              {editingDept ? 'Update Department' : 'Create Department'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deleteDept}
        onClose={() => setDeleteDept(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Department"
        message={`Are you sure you want to delete "${deleteDept?.name}"? Employees assigned to this department should be reassigned first.`}
        confirmText="Delete Department"
        variant="danger"
      />
    </div>
  );
}
