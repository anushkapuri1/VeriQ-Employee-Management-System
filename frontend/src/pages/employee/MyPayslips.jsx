import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Calendar,
  CreditCard,
  DollarSign,
  CheckCircle,
  Clock,
  Eye,
  X
} from 'lucide-react';
import { payrollAPI, employeesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import LoadingState from '../../components/ui/LoadingState';
import EmptyState from '../../components/ui/EmptyState';
import { formatCurrency } from '../../utils/currencyFormatters';

export default function MyPayslips() {
  const { user } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [payslips, setPayslips] = useState([]);
  const [mySalary, setMySalary] = useState(null);
  const [myBank, setMyBank] = useState(null);
  const [bankModal, setBankModal] = useState(false);
  const [bankForm, setBankForm] = useState({ account_holder_name: '', bank_name: '', account_number: '', routing_or_ifsc: '' });
  const [selectedSlip, setSelectedSlip] = useState(null);

  const loadSelfFinancial = async () => {
    try {
      setLoading(true);
      const [slipsRes, salRes] = await Promise.all([
        payrollAPI.getMyPayslips(),
        payrollAPI.getMySalary().catch(() => ({ data: {} })),
      ]);
      setPayslips(slipsRes.data.payslips || []);
      setMySalary(salRes.data?.salary || null);
      setMyBank(salRes.data?.bank_details || null);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load your payslips.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSelfFinancial();
  }, []);

  const handleBankUpdateRequest = async (e) => {
    e.preventDefault();
    if (!mySalary?.employee_id) return;
    try {
      await employeesAPI.updateBankDetails(mySalary.employee_id, bankForm);
      toast.success('Bank update request submitted for Four-Eyes approval.');
      setBankModal(false);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to submit bank request');
    }
  };

  const handleDownload = (rec) => {
    const url = payrollAPI.downloadPayslipUrl(rec.id);
    window.open(url, '_blank');
  };

  const latestSlip = payslips.length > 0 ? payslips[0] : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-sand">My Payslips</h1>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-lime/10 text-lime border border-lime/20">
            Self-Service Financial Ledger
          </span>
        </div>
        <p className="text-sm text-sand-muted mt-1">
          Review your finalized monthly compensation statements, base salary, masked settlement bank account, and payment details.
        </p>
      </div>

      {/* Own Compensation & Encrypted Bank Card */}
      {mySalary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">My Active Base Compensation</span>
            <div className="text-2xl font-bold font-mono text-sand mt-2">
              {formatCurrency(mySalary.base_salary, mySalary.currency)}
            </div>
            <div className="text-xs text-sand-muted mt-1">Employee Code: {mySalary.employee_id_number}</div>
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">My Settlement Bank Account</span>
                <button
                  onClick={() => setBankModal(true)}
                  className="text-xs font-bold text-lime hover:underline"
                >
                  Request Update
                </button>
              </div>
              {myBank ? (
                <div className="mt-2 space-y-0.5 text-xs">
                  <div className="font-bold text-sand">{myBank.bank_name}</div>
                  <div className="font-mono text-lime">{myBank.account_number_masked} · {myBank.routing_or_ifsc_masked}</div>
                </div>
              ) : (
                <p className="text-xs text-sand-muted mt-2">No bank account on file yet.</p>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Summary KPI Cards if available */}
      {latestSlip && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Latest Statement ({latestSlip.period_name})
            </span>
            <div className="text-2xl font-bold font-mono text-sand mt-2">
              {formatCurrency(latestSlip.net_salary, latestSlip.currency)}
            </div>
            <div className="text-xs text-lime mt-1 font-mono">
              Net Payable Salary
            </div>
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800">
            <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
              Latest Payment Status
            </span>
            <div className="flex items-center gap-2 mt-2">
              {latestSlip.payment_status?.toLowerCase().includes('paid') ? (
                <>
                  <CheckCircle className="w-5 h-5 text-emerald-400" />
                  <span className="text-lg font-bold text-emerald-300">Confirmed / Paid</span>
                </>
              ) : (
                <>
                  <Clock className="w-5 h-5 text-amber-400" />
                  <span className="text-lg font-bold text-amber-300">Processing Payment</span>
                </>
              )}
            </div>
            {latestSlip.payment_reference && (
              <div className="text-xs text-sand-muted font-mono mt-1">
                Ref: {latestSlip.payment_reference}
              </div>
            )}
          </Card>

          <Card className="p-4 bg-plum-900 border-plum-800 flex flex-col justify-between">
            <div>
              <span className="text-xs font-semibold text-sand-muted uppercase tracking-wider">
                Published Statements
              </span>
              <div className="text-2xl font-bold font-mono text-sand mt-2">
                {payslips.length}
              </div>
            </div>
            <div className="text-xs text-sand-muted">
              Archived & compliant statements
            </div>
          </Card>
        </div>
      )}

      {/* Payslips Table */}
      <Card className="overflow-hidden border-plum-800">
        <div className="p-4 border-b border-plum-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-sand flex items-center gap-2">
            <FileText className="w-4 h-4 text-lime" />
            Statement History
          </h2>
          <span className="text-xs text-sand-muted">
            {payslips.length} records available
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-sand">
            <thead className="bg-plum-950/80 border-b border-plum-800 text-xs text-sand-muted uppercase">
              <tr>
                <th className="py-3 px-4">Period</th>
                <th className="py-3 px-4">Payslip #</th>
                <th className="py-3 px-4">Base Salary</th>
                <th className="py-3 px-4">Allowances</th>
                <th className="py-3 px-4">Gross</th>
                <th className="py-3 px-4">Deductions</th>
                <th className="py-3 px-4">Net Salary</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-plum-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <LoadingState message="Loading your payslips..." />
                  </td>
                </tr>
              ) : payslips.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center">
                    <EmptyState
                      title="No payslips published yet"
                      description="Once your monthly payroll is approved and finalized by your company, your statements will appear here."
                    />
                  </td>
                </tr>
              ) : (
                payslips.map((rec) => (
                  <tr key={rec.id} className="hover:bg-plum-800/30 transition-colors">
                    <td className="py-3 px-4 font-semibold text-sand">
                      {rec.period_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-lime/90">
                      {rec.payslip_number}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-sand-muted">
                      {formatCurrency(rec.base_salary, rec.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-emerald-400">
                      +{formatCurrency(rec.allowances, rec.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-sand">
                      {formatCurrency(rec.gross_salary, rec.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-rose-400">
                      -{formatCurrency(rec.deductions, rec.currency)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-bold text-lime">
                      {formatCurrency(rec.net_salary, rec.currency)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${
                          rec.payment_status?.toLowerCase().includes('paid')
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-plum-800 text-sand-muted border-plum-700'
                        }`}
                      >
                        {rec.payment_status}
                      </span>
                      {rec.payment_date && (
                        <div className="text-[10px] text-sand-muted font-mono mt-0.5">
                          {rec.payment_date}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedSlip(rec)}
                          title="View Statement Details"
                          className="p-1.5 rounded hover:bg-plum-700 text-sand-muted hover:text-sand"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDownload(rec)}
                          title="Download Statement"
                          className="p-1.5 rounded bg-lime/10 hover:bg-lime/20 text-lime border border-lime/30 flex items-center gap-1 text-xs px-2"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Slip</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Payslip View Modal */}
      {selectedSlip && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-plum-800">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-lime" />
                <h3 className="text-lg font-bold text-sand">Payslip Statement</h3>
              </div>
              <button onClick={() => setSelectedSlip(null)} className="text-sand-muted hover:text-sand">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 mt-4 text-xs text-sand">
              <div className="grid grid-cols-2 gap-2 bg-plum-950 p-3 rounded-lg border border-plum-800">
                <div>
                  <span className="text-sand-muted">Slip #:</span> <span className="font-mono text-lime">{selectedSlip.payslip_number}</span>
                </div>
                <div>
                  <span className="text-sand-muted">Period:</span> <span className="font-semibold">{selectedSlip.period_name}</span>
                </div>
                <div>
                  <span className="text-sand-muted">Date:</span> {selectedSlip.effective_date}
                </div>
                <div>
                  <span className="text-sand-muted">Status:</span> <span className="text-emerald-300 font-semibold">{selectedSlip.payment_status}</span>
                </div>
              </div>

              <div className="border border-plum-800 rounded-lg overflow-hidden">
                <div className="bg-plum-950/60 p-2.5 font-semibold text-sand-muted border-b border-plum-800">
                  Itemized Breakdown ({selectedSlip.currency})
                </div>
                <div className="p-3 space-y-2 font-mono">
                  <div className="flex justify-between">
                    <span className="text-sand-muted">Base Salary:</span>
                    <span>{formatCurrency(selectedSlip.base_salary, selectedSlip.currency)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-400">
                    <span>Allowances & Bonuses:</span>
                    <span>+{formatCurrency(selectedSlip.allowances, selectedSlip.currency)}</span>
                  </div>
                  <div className="flex justify-between font-bold border-t border-plum-800 pt-1.5">
                    <span>Gross Salary:</span>
                    <span>{formatCurrency(selectedSlip.gross_salary, selectedSlip.currency)}</span>
                  </div>
                  <div className="flex justify-between text-rose-400">
                    <span>Deductions (Tax/Provident/Benefits):</span>
                    <span>-{formatCurrency(selectedSlip.deductions, selectedSlip.currency)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lime border-t border-plum-800 pt-1.5 text-sm">
                    <span>Net Take-Home Pay:</span>
                    <span>{formatCurrency(selectedSlip.net_salary, selectedSlip.currency)}</span>
                  </div>
                </div>
              </div>

              {selectedSlip.payment_reference && (
                <div className="bg-emerald-950/40 border border-emerald-700/40 p-2.5 rounded-lg text-emerald-300 space-y-0.5">
                  <div className="font-semibold">Payment Disbursed</div>
                  <div className="text-[11px] font-mono">
                    Transaction ID: {selectedSlip.payment_reference} {selectedSlip.payment_date && `| ${selectedSlip.payment_date}`}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelectedSlip(null)}>
                  Close
                </Button>
                <Button
                  variant="primary"
                  onClick={() => handleDownload(selectedSlip)}
                  className="flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download Statement
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {bankModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-plum-900 border border-plum-700 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-plum-800 pb-3">
              <h3 className="text-base font-bold text-sand">Request Bank Details Update</h3>
              <button onClick={() => setBankModal(false)} className="text-sand-muted hover:text-sand"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleBankUpdateRequest} className="space-y-3 text-xs">
              <input required value={bankForm.account_holder_name} onChange={(e) => setBankForm({ ...bankForm, account_holder_name: e.target.value })} placeholder="Account Holder Name" className="w-full px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand" />
              <input required value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="Bank Name" className="w-full px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand" />
              <input required value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} placeholder="Account Number" className="w-full px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand font-mono" />
              <input required value={bankForm.routing_or_ifsc} onChange={(e) => setBankForm({ ...bankForm, routing_or_ifsc: e.target.value })} placeholder="IFSC / Routing Code" className="w-full px-3 py-2 rounded-lg bg-plum-950 border border-plum-700 text-sand font-mono" />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setBankModal(false)}>Cancel</Button>
                <Button type="submit" variant="primary" size="sm">Submit for Approval</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
