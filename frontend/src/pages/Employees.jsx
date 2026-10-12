import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  Filter,
  Plus,
  Download,
  Upload,
  Edit2,
  Trash2,
  Eye,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  MoreVertical,
  X,
} from 'lucide-react';
import { employeesAPI, departmentsAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import ConfirmationModal from '../components/ui/ConfirmationModal';
import Pagination from '../components/ui/Pagination';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import EmployeeFormModal from './EmployeeFormModal';

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  // Modals state
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [employeeToEdit, setEmployeeToEdit] = useState(null);
  const [detailEmployee, setDetailEmployee] = useState(null);
  const [deleteConfirmEmp, setDeleteConfirmEmp] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);

  const [searchParams] = useSearchParams();
  const toast = useToast();

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page,
        per_page: perPage,
        search,
        department_id: selectedDept || undefined,
        status: selectedStatus || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
      };
      const res = await employeesAPI.getAll(params);
      setEmployees(res.data.employees || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.pages || 1);
    } catch {
      toast.error('Failed to load employee list');
    } finally {
      setLoading(false);
    }
  }, [page, perPage, search, selectedDept, selectedStatus, sortBy, sortDir, toast]);

  useEffect(() => {
    departmentsAPI
      .getAll()
      .then((res) => setDepartments(res.data.departments || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    const action = searchParams.get('action');
    const editId = searchParams.get('editId') || searchParams.get('edit');
    const searchParam = searchParams.get('search');

    if (searchParam) {
      setSearch(searchParam);
    }

    if (action === 'add') {
      setFormModalOpen(true);
      setEmployeeToEdit(null);
    } else if (editId) {
      employeesAPI
        .getById(editId)
        .then((res) => {
          if (res.data?.employee) {
            setEmployeeToEdit(res.data.employee);
            setFormModalOpen(true);
          }
        })
        .catch(() => {
          toast.error('Unable to locate employee record for remediation');
        });
    }
  }, [searchParams, toast]);

  const handleDelete = async () => {
    if (!deleteConfirmEmp) return;
    try {
      await employeesAPI.delete(deleteConfirmEmp.id);
      toast.success(`Employee ${deleteConfirmEmp.full_name} deleted`);
      setDeleteConfirmEmp(null);
      fetchEmployees();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to delete employee');
    }
  };

  const handleExportCSV = () => {
    window.location.href = employeesAPI.exportCsvUrl;
    toast.info('Downloading sanitized employee registry CSV...');
  };

  const handleImportSubmit = async (e) => {
    e.preventDefault();
    if (!importFile) {
      toast.warning('Please select a valid CSV file');
      return;
    }
    const formData = new FormData();
    formData.append('file', importFile);

    setImporting(true);
    setImportResult(null);

    try {
      const res = await employeesAPI.importCsv(formData);
      setImportResult(res.data);
      toast.success(res.data.message || 'Import successful');
      fetchEmployees();
    } catch (err) {
      toast.error(err.formattedMessage || 'CSV Import failed');
    } finally {
      setImporting(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'VQ';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return parts[0].substring(0, 2).toUpperCase();
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-[30px] text-charcoal-900 dark:text-ivory tracking-tight leading-tight">
            Employee Directory
          </h2>
          <p className="text-[13.5px] text-muted dark:text-muted-light mt-1 leading-relaxed">
            Total Quality Management compliant staff database ({total} registered records)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setImportModalOpen(true)} icon={Upload}>
            Import CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV} icon={Download}>
            Export CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setEmployeeToEdit(null);
              setFormModalOpen(true);
            }}
            icon={Plus}
          >
            Add Employee
          </Button>
        </div>
      </div>

      {/* ── Filters & Search Bar ──────────────────────────────── */}
      <Card className="bg-white dark:bg-charcoal-800 p-4 shadow-card">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Input */}
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3.5 top-3.5 w-4 h-4 text-muted pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by ID, name, email, or role..."
              className="form-input pl-10 text-[14px]"
            />
          </div>

          {/* Department Filter */}
          <div>
            <select
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setPage(1);
              }}
              className="form-input text-[14px]"
            >
              <option value="">All Departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setPage(1);
              }}
              className="form-input text-[14px]"
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
              <option value="On Leave">On Leave</option>
              <option value="Terminated">Terminated</option>
            </select>
          </div>

          {/* Sort Control */}
          <div>
            <select
              value={`${sortBy}:${sortDir}`}
              onChange={(e) => {
                const [sb, sd] = e.target.value.split(':');
                setSortBy(sb);
                setSortDir(sd);
              }}
              className="form-input text-[14px]"
            >
              <option value="created_at:desc">Newest First</option>
              <option value="created_at:asc">Oldest First</option>
              <option value="full_name:asc">Name (A-Z)</option>
              <option value="full_name:desc">Name (Z-A)</option>
              <option value="salary:desc">Salary (Highest)</option>
              <option value="salary:asc">Salary (Lowest)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* ── Employees Data Table ─────────────────────────────── */}
      <Card noPadding className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card">
        {loading ? (
          <div className="p-6 space-y-3">
            <Skeleton variant="row" count={5} />
          </div>
        ) : employees.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Users}
              title="No employees found"
              description="No matching staff records found for your current filter parameters."
              actionLabel="Reset Search Filters"
              onAction={() => {
                setSearch('');
                setSelectedDept('');
                setSelectedStatus('');
              }}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] font-bold uppercase tracking-wider text-muted dark:text-muted-light select-none">
                  <th className="py-3.5 px-4">Employee</th>
                  <th className="py-3.5 px-4">ID</th>
                  <th className="py-3.5 px-4">Department &amp; Role</th>
                  <th className="py-3.5 px-4">Contact</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Joining Date</th>
                  <th className="py-3.5 px-4 text-right">Compensation</th>
                  <th className="py-3.5 px-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {employees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                  >
                    {/* Name + Initials Avatar */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-plum-800 text-lime font-mono text-xs font-bold flex items-center justify-center flex-shrink-0 border border-lime/30">
                          {getInitials(emp.full_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-[14px] text-charcoal-900 dark:text-ivory truncate">
                            {emp.full_name}
                          </p>
                          <p className="text-[12.5px] text-muted dark:text-muted-light truncate">{emp.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Employee ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-[13px] text-plum-900 dark:text-lime">
                      {emp.employee_id}
                    </td>

                    {/* Department & Designation */}
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[13.5px] text-charcoal-800 dark:text-ivory-100">
                        {emp.department_name || 'Engineering'}
                      </p>
                      <p className="text-[12.5px] text-muted dark:text-muted-light truncate">{emp.designation}</p>
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted dark:text-muted-light">
                      {emp.phone}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      <Badge variant={emp.status}>{emp.status}</Badge>
                    </td>

                    {/* Joining Date */}
                    <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted dark:text-muted-light">
                      {emp.joining_date}
                    </td>

                    {/* Salary */}
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[13px] text-charcoal-900 dark:text-ivory">
                      ${Number(emp.salary || 0).toLocaleString()}
                    </td>

                    {/* Actions Menu */}
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setDetailEmployee(emp)}
                          className="p-1.5 rounded-lg text-muted hover:text-plum-900 dark:hover:text-lime hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                          title="View detailed employee record"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setEmployeeToEdit(emp);
                            setFormModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-muted hover:text-teal hover:bg-teal/10 transition-colors"
                          title="Edit employee record"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteConfirmEmp(emp)}
                          className="p-1.5 rounded-lg text-muted hover:text-coral hover:bg-coral/10 transition-colors"
                          title="Delete employee record"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        <div className="border-t border-canvas-border dark:border-charcoal-700 px-4">
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={total}
            itemsPerPage={perPage}
            onPageChange={(newPage) => setPage(newPage)}
          />
        </div>
      </Card>

      {/* ── Employee Add/Edit Modal ──────────────────────────── */}
      <EmployeeFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        employeeToEdit={employeeToEdit}
        onSuccess={fetchEmployees}
      />

      {/* ── Employee Detail Modal ────────────────────────────── */}
      <Modal
        isOpen={!!detailEmployee}
        onClose={() => setDetailEmployee(null)}
        title="Employee File Details"
        subtitle={`System ID: ${detailEmployee?.employee_id || ''}`}
        maxWidth="max-w-xl"
      >
        {detailEmployee && (
          <div className="space-y-4 text-[13.5px] font-sans">
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-ivory-100 dark:bg-charcoal-700 border border-canvas-border dark:border-charcoal-600">
              <div className="w-12 h-12 rounded-2xl bg-plum-800 text-lime font-mono text-base font-bold flex items-center justify-center border border-lime/40">
                {getInitials(detailEmployee.full_name)}
              </div>
              <div>
                <h4 className="font-display font-extrabold text-[17px] text-charcoal-900 dark:text-ivory">
                  {detailEmployee.full_name}
                </h4>
                <p className="text-muted text-[13px]">{detailEmployee.email}</p>
              </div>
              <div className="ml-auto">
                <Badge variant={detailEmployee.status}>{detailEmployee.status}</Badge>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono">
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Department</span>
                <span className="text-[13.5px] font-bold text-charcoal dark:text-ivory">
                  {detailEmployee.department_name || 'Engineering'}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Designation</span>
                <span className="text-[13.5px] font-bold text-charcoal dark:text-ivory">
                  {detailEmployee.designation}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Contact Phone</span>
                <span className="text-[13.5px] font-bold text-charcoal dark:text-ivory">{detailEmployee.phone}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Annual Remuneration</span>
                <span className="text-[13.5px] font-bold text-teal">
                  ${Number(detailEmployee.salary || 0).toLocaleString()}
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Joining Date</span>
                <span className="text-[13.5px] font-bold text-charcoal dark:text-ivory">{detailEmployee.joining_date}</span>
              </div>
              <div className="p-3.5 rounded-xl bg-white dark:bg-charcoal-800 border border-canvas-border dark:border-charcoal-700">
                <span className="text-[12px] font-semibold text-muted block uppercase tracking-wider mb-0.5">Record Created</span>
                <span className="text-[13px] text-muted font-medium">
                  {detailEmployee.created_at ? new Date(detailEmployee.created_at).toLocaleDateString() : 'Initial'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-canvas-border dark:border-charcoal-700 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setDetailEmployee(null)}>
                Close Record
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── Delete Confirmation Dialog ──────────────────────── */}
      <ConfirmationModal
        isOpen={!!deleteConfirmEmp}
        onClose={() => setDeleteConfirmEmp(null)}
        onConfirm={handleDelete}
        title="Confirm Employee Deletion"
        message={`Are you sure you want to permanently delete record for ${deleteConfirmEmp?.full_name} (${deleteConfirmEmp?.employee_id})? This action is audited and logged in the immutable audit trail.`}
        confirmText="Confirm Delete"
        cancelText="Cancel"
        isDanger={true}
      />

      {/* ── CSV Import Modal with Validation Results ─────────── */}
      <Modal
        isOpen={importModalOpen}
        onClose={() => {
          setImportModalOpen(false);
          setImportFile(null);
          setImportResult(null);
        }}
        title="CSV Batch Ingestion &amp; Validation"
        subtitle="Data is parsed and verified for format, uniqueness, and department integrity"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div className="p-6 rounded-2xl border-2 border-dashed border-canvas-border dark:border-charcoal-700 text-center bg-ivory-50 dark:bg-charcoal-900/40">
            <FileSpreadsheet className="w-10 h-10 text-muted mx-auto mb-2" />
            <p className="text-sm font-semibold text-charcoal dark:text-ivory mb-1">
              Select CSV File to Import
            </p>
            <p className="text-xs text-muted mb-4">
              Columns: Full Name, Email, Phone, Department, Designation, Joining Date, Salary, Status
            </p>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setImportFile(e.target.files[0])}
              className="text-sm text-muted file:mr-4 file:py-1.5 file:px-4 file:rounded-xl file:border-0 file:text-[13px] file:font-semibold file:bg-plum-900 file:text-ivory hover:file:bg-plum-800"
            />
          </div>

          {importResult && (
            <div className="space-y-2 p-4 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 text-sm">
              <div className="flex items-center justify-between font-bold">
                <span className="text-teal flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  {importResult.imported} Record(s) Imported
                </span>
                <span className="text-coral flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  {importResult.errors?.length || 0} Error(s) Prevented
                </span>
              </div>

              {importResult.errors && importResult.errors.length > 0 && (
                <div className="mt-2 max-h-36 overflow-y-auto space-y-1 text-xs font-mono">
                  {importResult.errors.map((err, i) => (
                    <div key={i} className="p-1.5 rounded bg-coral/10 text-coral">
                      Row {err.row}: {Array.isArray(err.errors) ? err.errors.join('; ') : err.errors}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-canvas-border dark:border-charcoal-700">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setImportModalOpen(false);
                setImportFile(null);
                setImportResult(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={importing} disabled={!importFile}>
              Execute Ingestion &amp; Verification
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
