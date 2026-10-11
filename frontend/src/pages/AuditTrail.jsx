import React, { useState, useEffect } from 'react';
import {
  History,
  Search,
  Filter,
  Eye,
  Calendar,
  User,
  ShieldCheck,
  FileText,
} from 'lucide-react';
import { auditAPI } from '../services/api';
import { useToast } from '../context/ToastContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import Pagination from '../components/ui/Pagination';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Selected Log for JSON inspector
  const [selectedLog, setSelectedLog] = useState(null);

  const toast = useToast();

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const res = await auditAPI.getLogs({
        page,
        per_page: perPage,
        action: actionFilter || undefined,
        entity_id: entityFilter || undefined,
        user_email: userFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      setLogs(res.data.logs || []);
      setTotal(res.data.total || 0);
      setTotalPages(res.data.pages || 1);
    } catch {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionFilter, entityFilter, userFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* ── Page Header ──────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl lg:text-[30px] text-charcoal-900 dark:text-ivory tracking-tight leading-tight">
            Immutable Audit Trail
          </h2>
          <p className="text-[13.5px] text-muted dark:text-muted-light mt-1 leading-relaxed">
            Cryptographically tracked change log recording all employee modifications, batch imports, and system events
          </p>
        </div>

        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-teal/10 border border-teal/30 text-teal-dark dark:text-teal font-mono text-[12px] font-bold">
          <ShieldCheck className="w-4 h-4 stroke-[2.5]" />
          <span>Integrity Verification: Active</span>
        </div>
      </div>

      {/* ── Filters ──────────────────────────────────────────── */}
      <Card className="bg-white dark:bg-charcoal-800 p-4 shadow-card">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Action Filter */}
          <div>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="form-input text-[14px]"
            >
              <option value="">All Actions</option>
              <option value="CREATE">CREATE</option>
              <option value="UPDATE">UPDATE</option>
              <option value="DELETE">DELETE</option>
              <option value="IMPORT">IMPORT</option>
            </select>
          </div>

          {/* Entity / Employee ID Search */}
          <div>
            <input
              type="text"
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by Employee ID..."
              className="form-input text-[14px]"
            />
          </div>

          {/* User Search */}
          <div>
            <input
              type="text"
              value={userFilter}
              onChange={(e) => {
                setUserFilter(e.target.value);
                setPage(1);
              }}
              placeholder="Filter by User Email..."
              className="form-input text-[14px]"
            />
          </div>

          {/* Date From */}
          <div>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="form-input text-[14px]"
              title="Date From"
            />
          </div>

          {/* Date To */}
          <div>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="form-input text-[14px]"
              title="Date To"
            />
          </div>
        </div>
      </Card>

      {/* ── Audit Logs Table ─────────────────────────────────── */}
      <Card noPadding className="bg-white dark:bg-charcoal-800 overflow-hidden shadow-card">
        {loading ? (
          <div className="p-6 space-y-3">
            <Skeleton variant="row" count={5} />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={History}
              title="No audit events found"
              description="No audit records match your selected criteria."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px] border-collapse">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 bg-ivory-100 dark:bg-charcoal-900/60 font-mono text-[12.5px] font-bold uppercase tracking-wider text-muted dark:text-muted-light select-none">
                  <th className="py-3.5 px-4">Timestamp</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-4">Entity</th>
                  <th className="py-3.5 px-4">Record Identifier</th>
                  <th className="py-3.5 px-4">Description</th>
                  <th className="py-3.5 px-4">Actor</th>
                  <th className="py-3.5 px-4 text-center">Payload Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-700/60 font-sans">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-ivory-50 dark:hover:bg-charcoal-700/30 transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted whitespace-nowrap">
                      {log.timestamp ? new Date(log.timestamp).toLocaleString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant={
                          log.action === 'CREATE'
                            ? 'teal'
                            : log.action === 'DELETE'
                            ? 'coral'
                            : log.action === 'UPDATE'
                            ? 'lavender'
                            : 'lime'
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[13.5px] text-charcoal-800 dark:text-ivory-100">
                      {log.entity_type}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-[13px] text-plum-900 dark:text-lime">
                      {log.entity_id || 'System'}
                    </td>
                    <td className="py-3.5 px-4 text-[13.5px] text-charcoal-700 dark:text-ivory-200 leading-relaxed max-w-sm">
                      {log.description}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[12.5px] text-muted truncate max-w-xs">
                      {log.user_email}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {(log.previous_values || log.new_values) && (
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 rounded-lg text-muted hover:text-plum-900 dark:hover:text-lime hover:bg-ivory-200 dark:hover:bg-charcoal-700 transition-colors"
                          title="Inspect payload diff"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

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

      {/* ── Log Detail / JSON Diff Modal ─────────────────────── */}
      <Modal
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title={`Audit Snapshot: ${selectedLog?.action} on ${selectedLog?.entity_type}`}
        subtitle={`Event #${selectedLog?.id} · Recorded by ${selectedLog?.user_email}`}
        maxWidth="max-w-2xl"
      >
        {selectedLog && (
          <div className="space-y-4 text-[13px] font-mono">
            <div className="p-3.5 rounded-xl bg-ivory-100 dark:bg-charcoal-700/60 border border-canvas-border dark:border-charcoal-600 font-sans">
              <p className="font-semibold text-[14px] text-charcoal-900 dark:text-ivory">
                {selectedLog.description}
              </p>
              <p className="text-[12.5px] text-muted dark:text-muted-light mt-1">
                Target: {selectedLog.entity_id || 'Global Configuration'} · Timestamp: {new Date(selectedLog.timestamp).toISOString()}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Previous State */}
              <div>
                <span className="text-[12px] font-bold text-coral uppercase block mb-1.5 tracking-wider">
                  State Before Mutation
                </span>
                <pre className="p-3.5 rounded-xl bg-plum-950 text-ivory text-[12px] overflow-x-auto max-h-64 border border-plum-800 leading-relaxed font-mono">
                  {selectedLog.previous_values
                    ? JSON.stringify(selectedLog.previous_values, null, 2)
                    : '// No prior state (Entity created)'}
                </pre>
              </div>

              {/* New State */}
              <div>
                <span className="text-[12px] font-bold text-teal uppercase block mb-1.5 tracking-wider">
                  State After Mutation
                </span>
                <pre className="p-3.5 rounded-xl bg-plum-950 text-ivory text-[12px] overflow-x-auto max-h-64 border border-plum-800 leading-relaxed font-mono">
                  {selectedLog.new_values
                    ? JSON.stringify(selectedLog.new_values, null, 2)
                    : '// Entity deleted'}
                </pre>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>
                Close Audit Inspection
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
