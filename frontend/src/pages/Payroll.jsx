import React, { useState, useEffect, useMemo } from 'react';
import {
  DollarSign,
  Plus,
  RefreshCw,
  Search,
  CheckCircle,
  FileText,
  Calendar,
  CreditCard,
  Send,
  Check,
  Download,
  Trash2,
  Edit,
  X,
  Filter,
  Eye,
  AlertCircle
} from 'lucide-react';
import { payrollAPI, departmentsAPI, employeesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import Input from '../components/ui/Input';
import LoadingState from '../components/ui/LoadingState';
import EmptyState from '../components/ui/EmptyState';
import { formatCurrency } from '../utils/currencyFormatters';

export default function Payroll() {
  const { user, hasPermission } = useAuth();
  const canApprove = hasPermission('payroll.approve');
  const canManage = hasPermission('payroll.process');
  const canExport = hasPermission('payroll.export');
  const canBank = hasPermission('employee.bank.read') || hasPermission('employee.bank.update');
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [periods, setPeriods] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [totalRecords, setTotalRecords] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [currencyFilter, setCurrencyFilter] = useState('');
  const [page, setPage] = useState(1);

  // Modals & Drawers
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [newPeriodName, setNewPeriodName] = useState('');
  const [newPeriodStart, setNewPeriodStart] = useState('');
  const [newPeriodEnd, setNewPeriodEnd] = useState('');
  const [periodSubmitting, setPeriodSubmitting] = useState(false);

  const [editModalRecord, setEditModalRecord] = useState(null);
  const [editBase, setEditBase] = useState('');
  const [editAllowances, setEditAllowances] = useState('');
  const [editDeductions, setEditDeductions] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [paymentModalRecord, setPaymentModalRecord] = useState(null);
  const [payRef, setPayRef] = useState('');
  const [payDate, setPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [paySubmitting, setPaySubmitting] = useState(false);

  const [previewRecord, setPreviewRecord] = useState(null);
  const [generating, setGenerating] = useState(false);

  // Encrypted Bank Details Vault Modal
  const [bankRecordEmp, setBankRecordEmp] = useState(null);
  const [bankDetails, setBankDetails] = useState(null);
  const [bankRevealed, setBankRevealed] = useState(false);
  const [bankForm, setBankForm] = useState({ account_holder_name: '', bank_name: '', account_number: '', routing_or_ifsc: '', account_type: 'checking' });
  const [bankSaving, setBankSaving] = useState(false);

  const openBankVault = async (rec, reveal = false) => {
    setBankRecordEmp(rec);
    setBankRevealed(reveal);
    try {
      const res = await employeesAPI.getBankDetails(rec.employee_id, reveal);
      const b = res.data?.bank_details || null;
      setBankDetails(b);
      setBankForm({
        account_holder_name: b?.account_holder_name || rec.employee_name || '',
        bank_name: b?.bank_name || '',
        account_number: b?.account_number || '',
        routing_or_ifsc: b?.routing_or_ifsc || '',
        account_type: b?.account_type || 'checking',
      });
    } catch (err) {
      toast.error(err.formattedMessage || 'Restricted: Accountant bank permission required.');
      setBankRecordEmp(null);
    }
  };

  const handleSaveBankDetails = async (e) => {
    e.preventDefault();
    if (!bankRecordEmp) return;
    try {
      setBankSaving(true);
      await employeesAPI.updateBankDetails(bankRecordEmp.employee_id, bankForm);
      toast.success('Encrypted bank details saved.');
      await openBankVault(bankRecordEmp, false);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to save bank details.');
    } finally {
      setBankSaving(false);
    }
  };

  // Load periods
  const loadPeriods = async () => {
    try {
      const res = await payrollAPI.getPeriods();
      const list = res.data.periods || [];
      setPeriods(list);
      if (list.length > 0 && !selectedPeriod) {
        setSelectedPeriod(list[0]);
      }
      return list;
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load payroll periods.');
      return [];
    }
  };

  // Load records and summary
  const loadRecords = async (period = selectedPeriod) => {
    try {
      setLoading(true);
      const params = {
        page,
        per_page: 25,
        search: search.trim(),
        period_id: period?.id,
        status: statusFilter,
        payment_status: paymentFilter,
        currency: currencyFilter,
      };

      const [recordsRes, summaryRes] = await Promise.all([
        payrollAPI.getRecords(params),
        payrollAPI.getSummary({ period_id: period?.id }),
      ]);

      setRecords(recordsRes.data.records || []);
      setTotalRecords(recordsRes.data.total || 0);
      setSummary(summaryRes.data || null);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load payroll records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPeriods();
  }, []);

  useEffect(() => {
    if (selectedPeriod !== undefined) {
      loadRecords(selectedPeriod);
    }
  }, [selectedPeriod, page, statusFilter, paymentFilter, currencyFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    loadRecords(selectedPeriod);
  };

  // Create new period
  const handleCreatePeriod = async (e) => {
    e.preventDefault();
    if (!newPeriodName.trim() || !newPeriodStart || !newPeriodEnd) {
      toast.error('Please fill in all period details.');
      return;
    }

    try {
      setPeriodSubmitting(true);
      const res = await payrollAPI.createPeriod({
        name: newPeriodName.trim(),
        start_date: newPeriodStart,
        end_date: newPeriodEnd,
      });
      toast.success(res.data.message || 'Payroll period created.');
      setShowPeriodModal(false);
      setNewPeriodName('');
      setNewPeriodStart('');
      setNewPeriodEnd('');
      const updatedList = await loadPeriods();
      if (res.data.period) {
        setSelectedPeriod(res.data.period);
      }
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to create period.');
    } finally {
      setPeriodSubmitting(false);
    }
  };

  // Auto-generate records for period
  const handleGenerateRecords = async () => {
    if (!selectedPeriod) {
      toast.error('Please select or create a payroll period first.');
      return;
    }
    try {
      setGenerating(true);
      const res = await payrollAPI.generateRecords({ period_id: selectedPeriod.id });
      toast.success(res.data.message || 'Records generated successfully.');
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to generate payroll records.');
    } finally {
      setGenerating(false);
    }
  };

  // Submit draft
  const handleSubmitRecord = async (rec) => {
    try {
      await payrollAPI.submitRecord(rec.id);
      toast.success(`Payslip ${rec.payslip_number} submitted for approval.`);
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to submit record.');
    }
  };

  // Approve record (Admin only)
  const handleApproveRecord = async (rec) => {
    try {
      await payrollAPI.approveRecord(rec.id);
      toast.success(`Payslip ${rec.payslip_number} approved.`);
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to approve record.');
    }
  };

  // Finalize record (Admin only)
  const handleFinalizeRecord = async (rec) => {
    try {
      await payrollAPI.finalizeRecord(rec.id);
      toast.success(`Payslip ${rec.payslip_number} finalized and published.`);
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to finalize record.');
    }
  };

  // Batch approve
  const handleApproveAll = async () => {
    if (!selectedPeriod) return;
    try {
      const res = await payrollAPI.approveAllInPeriod(selectedPeriod.id);
      toast.success(res.data.message || 'All submitted records approved.');
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to batch approve.');
    }
  };

  // Batch finalize
  const handleFinalizeAll = async () => {
    if (!selectedPeriod) return;
    try {
      const res = await payrollAPI.finalizeAllInPeriod(selectedPeriod.id);
      toast.success(res.data.message || 'All approved records finalized.');
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to batch finalize.');
    }
  };

  // Open edit modal
  const openEditModal = (rec) => {
    setEditModalRecord(rec);
    setEditBase(rec.base_salary);
    setEditAllowances(rec.allowances);
    setEditDeductions(rec.deductions);
    setEditNotes(rec.notes || '');
  };

  // Save edit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editModalRecord) return;
    try {
      setEditSaving(true);
      await payrollAPI.updateRecord(editModalRecord.id, {
        base_salary: parseFloat(editBase) || 0,
        allowances: parseFloat(editAllowances) || 0,
        deductions: parseFloat(editDeductions) || 0,
        notes: editNotes,
      });
      toast.success('Record updated successfully.');
      setEditModalRecord(null);
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to update record.');
    } finally {
      setEditSaving(false);
    }
  };

  // Delete draft
  const handleDeleteRecord = async (rec) => {
    if (!window.confirm(`Delete draft payslip ${rec.payslip_number}?`)) return;
    try {
      await payrollAPI.deleteRecord(rec.id);
      toast.success('Draft record deleted.');
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to delete record.');
    }
  };

  // Confirm payment
  const openPaymentModal = (rec) => {
    setPaymentModalRecord(rec);
    setPayRef(`TXN-${Date.now().toString().slice(-6)}`);
    setPayDate(new Date().toISOString().split('T')[0]);
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!paymentModalRecord || !payRef.trim()) return;
    try {
      setPaySubmitting(true);
      await payrollAPI.confirmPayment(paymentModalRecord.id, {
        payment_reference: payRef.trim(),
        payment_date: payDate,
      });
      toast.success('Payment confirmed successfully.');
      setPaymentModalRecord(null);
      loadRecords(selectedPeriod);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to confirm payment.');
    } finally {
      setPaySubmitting(false);
    }
  };

  // Download payslip
  const handleDownload = (rec) => {
    const url = payrollAPI.downloadPayslipUrl(rec.id);
    window.open(url, '_blank');
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-sand">Payroll Management</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lime/10 text-lime border border-lime/20">
              Enterprise Ledger
            </span>
          </div>
          <p className="text-sm text-sand-muted mt-1">
            Compliant salary calculation, deduction tracking, approval governance, and payment execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExport && (
            <Button
              variant="outline"
              onClick={() => {
                const url = `${payrollAPI.exportCsvUrl}${selectedPeriod ? `?period_id=${selectedPeriod.id}` : ''}`;
                window.location.href = url;
              }}
              className="flex items-center gap-2 text-sm"
            >
              <Download className="w-4 h-4" />
              Export Payroll CSV
            </Button>
          )}
          {canManage && (
            <Button
              variant="outline"
              onClick={() => setShowPeriodModal(true)}
              className="flex items-center gap-2 text-sm"
            >
              <Plus className="w-4 h-4" />
              New Period
            </Button>
          )}

          {canManage && (
            <Button
              variant="primary"
              onClick={handleGenerateRecords}
              disabled={generating || !selectedPeriod}
              className="flex items-center gap-2 text-sm"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Calculating...' : 'Generate Period Payroll'}
            </Button>
          )}
        </div>
      </div>

      {/* Period Selector & Batch Actions */}
      <div className="bg-plum-900/60 border border-plum-800 p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Calendar className="w-5 h-5 text-lime" />
          <span className="text-sm font-medium text-sand">Payroll Period:</span>
          <select
            value={selectedPeriod?.id || ''}
            onChange={(e) => {
              const p = periods.find((x) => x.id === parseInt(e.target.value, 10));
              setSelectedPeriod(p || null);
            }}
            className="bg-plum-950 border border-plum-700 rounded-lg px-3 py-1.5 text-sm text-sand focus:outline-none focus:border-lime"
          >
            {periods.length === 0 && <option value="">No periods available</option>}
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.period_name || p.name} ({p.start_date} to {p.end_date}) [{p.status}]
              </option>
            ))}
          </select>
        </div>

        {canApprove && selectedPeriod && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleApproveAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-plum-800 hover:bg-plum-700 text-blue-300 border border-blue-500/30 flex items-center gap-1.5 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              Approve All In Period
            </button>
            <button
              onClick={handleFinalizeAll}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-plum-800 hover:bg-plum-700 text-lime border border-lime/30 flex items-center gap-1.5 transition-colors"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              Finalize All Approved
            </button>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Total Gross Payroll
            </span>
            <div className="text-2xl font-bold font-mono text-sand mt-2">
              {formatCurrency(summary.total_gross || 0, 'USD')}
            </div>
            <div className="flex items-center justify-between text-xs text-sand-muted mt-3 pt-3 border-t border-plum-800">
              <span className="text-lime font-mono">Net: {formatCurrency(summary.total_net || 0, 'USD')}</span>
              <span className="text-rose-400 font-mono">Ded: -{formatCurrency((summary.total_gross || 0) - (summary.total_net || 0), 'USD')}</span>
            </div>
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Period Lifecycle Status
            </span>
            <div className="text-2xl font-bold font-mono text-lime uppercase mt-2">
              {summary.status || 'DRAFT'}
            </div>
            <div className="text-xs text-sand-muted mt-3 pt-3 border-t border-plum-800">
              {summary.status === 'finalized' ? 'Published to Employees' : 'In Approval Pipeline'}
            </div>
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Payment Execution
            </span>
            <div className="text-2xl font-bold font-mono text-sand mt-2">
              <span className="text-emerald-400">{summary.paid_count || 0}</span>
              <span className="text-sand-muted text-lg"> / {summary.entry_count || 0} Paid</span>
            </div>
            <div className="text-xs text-sand-muted mt-3 pt-3 border-t border-plum-800">
              {(summary.entry_count || 0) - (summary.paid_count || 0)} Pending Disbursement
            </div>
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Workforce Enrolled
            </span>
            <div className="text-2xl font-bold font-mono text-sand mt-2">
              {summary.entry_count || records.length || 0} Staff
            </div>
            <div className="text-xs text-sand-muted mt-3 pt-3 border-t border-plum-800">
              Active company employees
            </div>
          </Card>
        </div>
      )}

      {/* Filters & Search */}
      <div className="bg-plum-900/40 border border-plum-800 p-4 rounded-xl flex flex-wrap items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-sand-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by employee name, ID, or payslip #..."
              className="w-full bg-plum-950 border border-plum-700 rounded-lg pl-9 pr-3 py-1.5 text-sm text-sand focus:outline-none focus:border-lime"
            />
          </div>
          <Button type="submit" variant="secondary" className="text-xs py-1.5">
            Search
          </Button>
        </form>

        <div className="flex items-center gap-2">
          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-plum-950 border border-plum-700 rounded-lg px-2.5 py-1.5 text-xs text-sand focus:outline-none focus:border-lime"
          >
            <option value="">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Submitted">Submitted</option>
            <option value="Approved">Approved</option>
            <option value="Finalized">Finalized</option>
          </select>

          {/* Payment filter */}
          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="bg-plum-950 border border-plum-700 rounded-lg px-2.5 py-1.5 text-xs text-sand focus:outline-none focus:border-lime"
          >
            <option value="">All Payments</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Confirmed/Paid">Confirmed / Paid</option>
          </select>

          {/* Currency filter */}
          <select
            value={currencyFilter}
            onChange={(e) => {
              setCurrencyFilter(e.target.value);
              setPage(1);
            }}
            className="bg-plum-950 border border-plum-700 rounded-lg px-2.5 py-1.5 text-xs text-sand focus:outline-none focus:border-lime"
          >
            <option value="">All Currencies</option>
            <option value="INR">INR</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </div>

      {/* Records Table */}
      <Card className="overflow-hidden border-plum-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-sand">
            <thead className="bg-plum-950/80 border-b border-plum-800 text-xs text-sand-muted uppercase">
              <tr>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Period & Slip</th>
                <th className="py-3 px-4">Base</th>
                <th className="py-3 px-4">Allow.</th>
                <th className="py-3 px-4">Gross</th>
                <th className="py-3 px-4">Deduct.</th>
                <th className="py-3 px-4">Net Salary</th>
                <th className="py-3 px-4">Workflow</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-plum-800/60">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <LoadingState message="Loading payroll records..." />
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center">
                    <EmptyState
                      title="No payroll records found"
                      description="Click 'Generate Period Payroll' to create records for all active employees."
                    />
                  </td>
                </tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id} className="hover:bg-plum-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-sand">{r.employee_name}</div>
                      <div className="text-xs text-sand-muted flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono">{r.employee_code}</span>
                        <span>•</span>
                        <span>{r.department_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-xs text-sand">{r.period_name}</div>
                      <div className="font-mono text-[11px] text-lime/80 mt-0.5">{r.payslip_number}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">
                      {formatCurrency(r.base_salary, r.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-emerald-400">
                      +{formatCurrency(r.allowances, r.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-sand">
                      {formatCurrency(r.gross_salary, r.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-rose-400">
                      -{formatCurrency(r.deductions, r.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-lime">
                      {formatCurrency(r.net_salary, r.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          r.status?.toLowerCase() === 'finalized'
                            ? 'bg-lime/10 text-lime border-lime/30'
                            : r.status?.toLowerCase() === 'approved'
                            ? 'bg-blue-500/10 text-blue-300 border-blue-500/30'
                            : ['submitted', 'review'].includes(r.status?.toLowerCase())
                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                            : r.status?.toLowerCase() === 'calculated'
                            ? 'bg-cyan-500/10 text-cyan-300 border-cyan-500/30'
                            : 'bg-plum-800 text-sand-muted border-plum-700'
                        }`}
                      >
                        {r.status?.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          r.payment_status?.toLowerCase() === 'paid'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-plum-800/80 text-sand-muted border-plum-700'
                        }`}
                      >
                        {r.payment_status?.toUpperCase() || 'UNPAID'}
                      </span>
                      {r.payment_reference && (
                        <div className="text-[10px] text-sand-muted font-mono mt-0.5">
                          Ref: {r.payment_reference}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setPreviewRecord(r)}
                          title="Preview Payslip"
                          className="p-1.5 rounded hover:bg-plum-700 text-sand-muted hover:text-sand"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {canBank && (
                          <button
                            onClick={() => openBankVault(r, false)}
                            title="Encrypted Bank Account"
                            className="p-1.5 rounded hover:bg-plum-700 text-cyan-300 hover:text-cyan-200"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                        )}

                        {['draft', 'calculated'].includes(r.status?.toLowerCase()) && (
                          <>
                            <button
                              onClick={() => openEditModal(r)}
                              title="Edit Adjustments"
                              className="p-1.5 rounded hover:bg-plum-700 text-sand-muted hover:text-sand"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleSubmitRecord(r)}
                              title="Submit for Approval"
                              className="p-1.5 rounded hover:bg-plum-700 text-amber-400 hover:text-amber-300"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteRecord(r)}
                              title="Delete Draft"
                              className="p-1.5 rounded hover:bg-plum-700 text-rose-400 hover:text-rose-300"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        {canApprove && ['submitted', 'review', 'calculated'].includes(r.status?.toLowerCase()) && (
                          <button
                            onClick={() => handleApproveRecord(r)}
                            title="Approve Record"
                            className="p-1.5 rounded hover:bg-plum-700 text-blue-400 hover:text-blue-300"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}

                        {canApprove && r.status?.toLowerCase() === 'approved' && (
                          <button
                            onClick={() => handleFinalizeRecord(r)}
                            title="Finalize & Publish"
                            className="p-1.5 rounded hover:bg-plum-700 text-lime hover:text-lime-300"
                          >
                            <CheckCircle className="w-4 h-4" />
                          </button>
                        )}

                        {canApprove && r.status?.toLowerCase() === 'finalized' && r.payment_status?.toLowerCase() !== 'paid' && (
                          <button
                            onClick={() => openPaymentModal(r)}
                            title="Confirm Payment"
                            className="px-2 py-1 rounded bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold hover:bg-emerald-600/30"
                          >
                            Pay
                          </button>
                        )}

                        {['finalized', 'approved'].includes(r.status?.toLowerCase()) && (
                          <button
                            onClick={() => handleDownload(r)}
                            title="Download Payslip"
                            className="p-1.5 rounded hover:bg-plum-700 text-sand-muted hover:text-lime"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal: Create Period */}
      {showPeriodModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-plum-800">
              <h3 className="text-lg font-bold text-sand">New Payroll Period</h3>
              <button onClick={() => setShowPeriodModal(false)} className="text-sand-muted hover:text-sand">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePeriod} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">
                  Period Name (e.g., "October 2026")
                </label>
                <input
                  type="text"
                  required
                  value={newPeriodName}
                  onChange={(e) => setNewPeriodName(e.target.value)}
                  placeholder="October 2026"
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand focus:outline-none focus:border-lime"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-sand-muted mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={newPeriodStart}
                    onChange={(e) => setNewPeriodStart(e.target.value)}
                    className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand focus:outline-none focus:border-lime"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-sand-muted mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={newPeriodEnd}
                    onChange={(e) => setNewPeriodEnd(e.target.value)}
                    className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand focus:outline-none focus:border-lime"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setShowPeriodModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={periodSubmitting}>
                  {periodSubmitting ? 'Creating...' : 'Create Period'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Draft Record */}
      {editModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-plum-800">
              <h3 className="text-lg font-bold text-sand">Edit Draft Adjustments</h3>
              <button onClick={() => setEditModalRecord(null)} className="text-sand-muted hover:text-sand">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 mt-4">
              <div className="text-xs text-sand-muted bg-plum-950 p-2.5 rounded-lg border border-plum-800">
                Employee: <span className="text-sand font-semibold">{editModalRecord.employee_name}</span> ({editModalRecord.employee_code})
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Base Salary ({editModalRecord.currency})</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editBase}
                  onChange={(e) => setEditBase(e.target.value)}
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand font-mono focus:outline-none focus:border-lime"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Allowances / Bonuses (+)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editAllowances}
                  onChange={(e) => setEditAllowances(e.target.value)}
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand font-mono focus:outline-none focus:border-lime"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Deductions / Taxes (-)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editDeductions}
                  onChange={(e) => setEditDeductions(e.target.value)}
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand font-mono focus:outline-none focus:border-lime"
                />
              </div>
              <div className="p-3 bg-plum-950/80 rounded-lg border border-plum-800 text-xs flex justify-between items-center">
                <span className="text-sand-muted">Calculated Net:</span>
                <span className="font-mono font-bold text-lime text-sm">
                  {formatCurrency((parseFloat(editBase) || 0) + (parseFloat(editAllowances) || 0) - (parseFloat(editDeductions) || 0), editModalRecord.currency)}
                </span>
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Notes / Justification</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Optional bonus or deduction reason..."
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-xs text-sand focus:outline-none focus:border-lime"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditModalRecord(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={editSaving}>
                  {editSaving ? 'Saving...' : 'Save Adjustments'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm Payment */}
      {paymentModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-plum-800">
              <h3 className="text-lg font-bold text-sand">Confirm Salary Payment</h3>
              <button onClick={() => setPaymentModalRecord(null)} className="text-sand-muted hover:text-sand">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmPayment} className="space-y-4 mt-4">
              <div className="p-3 bg-plum-950 rounded-lg border border-plum-800 text-xs space-y-1">
                <div>Employee: <span className="text-sand font-semibold">{paymentModalRecord.employee_name}</span></div>
                <div>Payslip: <span className="font-mono text-lime">{paymentModalRecord.payslip_number}</span></div>
                <div>Amount: <span className="font-mono text-sand font-bold">{formatCurrency(paymentModalRecord.net_salary, paymentModalRecord.currency)}</span></div>
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Transaction Reference / UTR</label>
                <input
                  type="text"
                  required
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand font-mono focus:outline-none focus:border-lime"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-sand-muted mb-1">Payment Date</label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full bg-plum-950 border border-plum-700 rounded-lg px-3 py-2 text-sm text-sand focus:outline-none focus:border-lime"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setPaymentModalRecord(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" disabled={paySubmitting}>
                  {paySubmitting ? 'Recording...' : 'Confirm Payment'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Drawer / Modal: Preview Payslip */}
      {previewRecord && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-plum-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-lime" />
                <h3 className="text-lg font-bold text-sand">Payslip Details</h3>
              </div>
              <button onClick={() => setPreviewRecord(null)} className="text-sand-muted hover:text-sand">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4 mt-4 text-xs text-sand">
              <div className="grid grid-cols-2 gap-2 bg-plum-950 p-3 rounded-lg border border-plum-800">
                <div>
                  <span className="text-sand-muted">Slip #:</span> <span className="font-mono text-lime">{previewRecord.payslip_number}</span>
                </div>
                <div>
                  <span className="text-sand-muted">Period:</span> <span className="font-semibold">{previewRecord.period_name}</span>
                </div>
                <div>
                  <span className="text-sand-muted">Employee:</span> {previewRecord.employee_name}
                </div>
                <div>
                  <span className="text-sand-muted">Dept:</span> {previewRecord.department_name}
                </div>
                <div>
                  <span className="text-sand-muted">Workflow:</span> <span className="text-blue-300 font-semibold">{previewRecord.status}</span>
                </div>
                <div>
                  <span className="text-sand-muted">Payment:</span> <span className="text-emerald-300 font-semibold">{previewRecord.payment_status}</span>
                </div>
              </div>

              <div className="border border-plum-800 rounded-lg overflow-hidden">
                <div className="bg-plum-950/60 p-2.5 font-semibold text-sand-muted border-b border-plum-800">
                  Financial Breakdown ({previewRecord.currency})
                </div>
                <div className="p-3 space-y-2 font-mono">
                  <div className="flex justify-between">
                    <span className="text-sand-muted">Base Salary:</span>
                    <span>{formatCurrency(previewRecord.base_salary, previewRecord.currency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-400">
                    <span>Allowances & Bonuses:</span>
                    <span>+{formatCurrency(previewRecord.allowances, previewRecord.currency)}</span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-plum-800 pt-1.5">
                    <span>Gross Salary:</span>
                    <span>{formatCurrency(previewRecord.gross_salary, previewRecord.currency)}</span>
                  </div>
                  <div className="flex justify-between text-rose-400">
                    <span>Statutory / Custom Deductions:</span>
                    <span>-{formatCurrency(previewRecord.deductions, previewRecord.currency)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lime border-t border-plum-800 pt-1.5 text-sm">
                    <span>Net Payable Salary:</span>
                    <span>{formatCurrency(previewRecord.net_salary, previewRecord.currency)}</span>
                  </div>
                </div>
              </div>

              {previewRecord.payment_reference && (
                <div className="bg-emerald-950/40 border border-emerald-700/40 p-2.5 rounded-lg text-emerald-300 space-y-0.5">
                  <div className="font-semibold">Payment Confirmed</div>
                  <div className="text-[11px] font-mono">Ref: {previewRecord.payment_reference} | Date: {previewRecord.payment_date}</div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setPreviewRecord(null)}>
                  Close
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleDownload(previewRecord)}
                  className="flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download Slip
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Encrypted Bank Details Vault */}
      {bankRecordEmp && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-plum-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-sand flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-lime" />
                  Encrypted Settlement Bank Details
                </h3>
                <p className="text-xs text-sand-muted">{bankRecordEmp.employee_name} ({bankRecordEmp.employee_code})</p>
              </div>
              <button onClick={() => setBankRecordEmp(null)} className="text-sand-muted hover:text-sand"><X className="w-5 h-5" /></button>
            </div>

            {bankDetails && (
              <div className="p-3.5 rounded-xl bg-plum-950/70 border border-plum-800 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-sand-muted">Bank:</span>
                  <span className="font-bold text-sand">{bankDetails.bank_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sand-muted">Account #:</span>
                  <span className="font-mono font-bold text-lime">
                    {bankRevealed && bankDetails.account_number ? bankDetails.account_number : bankDetails.account_number_masked}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sand-muted">Routing / IFSC:</span>
                  <span className="font-mono text-sand">
                    {bankRevealed && bankDetails.routing_or_ifsc ? bankDetails.routing_or_ifsc : bankDetails.routing_or_ifsc_masked}
                  </span>
                </div>
                {!bankRevealed && (
                  <button
                    type="button"
                    onClick={() => openBankVault(bankRecordEmp, true)}
                    className="mt-1 text-[11px] font-bold text-cyan-300 hover:underline"
                  >
                    Reveal Decrypted Account (Logged in Audit Trail)
                  </button>
                )}
              </div>
            )}

            <form onSubmit={handleSaveBankDetails} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required value={bankForm.account_holder_name} onChange={(e) => setBankForm({ ...bankForm, account_holder_name: e.target.value })} placeholder="Account Holder Name" className="px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand" />
                <input required value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="Bank Name" className="px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand" />
                <input required value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} placeholder="New Account Number" className="px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand font-mono" />
                <input required value={bankForm.routing_or_ifsc} onChange={(e) => setBankForm({ ...bankForm, routing_or_ifsc: e.target.value })} placeholder="IFSC / Routing Code" className="px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand font-mono" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setBankRecordEmp(null)}>Close</Button>
                <Button type="submit" variant="primary" size="sm" disabled={bankSaving}>{bankSaving ? 'Encrypting...' : 'Save Encrypted Bank Details'}</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
