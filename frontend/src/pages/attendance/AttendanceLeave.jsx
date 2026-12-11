import React, { useState, useEffect } from 'react';
import { CalendarClock, Clock, Plus, LogIn, LogOut, Check, X } from 'lucide-react';
import { attendanceAPI, employeesAPI } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingState from '../../components/ui/LoadingState';

export default function AttendanceLeave() {
  const [tab, setTab] = useState('attendance'); // 'attendance' | 'shifts' | 'leaves' | 'holidays'
  const [records, setRecords] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [leaveBalances, setLeaveBalances] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [shiftModal, setShiftModal] = useState(false);
  const [shiftForm, setShiftForm] = useState({ name: '', shift_type: 'day', start_time: '09:00', end_time: '18:00', weekly_offs: 'Sat,Sun' });

  const [allocModal, setAllocModal] = useState(false);
  const [allocForm, setAllocForm] = useState({ employee_id: '', shift_id: '', effective_from: '' });

  const [leaveModal, setLeaveModal] = useState(false);
  const [leaveForm, setLeaveForm] = useState({ leave_type_id: '', start_date: '', end_date: '', reason: '' });

  const [holidayModal, setHolidayModal] = useState(false);
  const [holidayForm, setHolidayForm] = useState({ holiday_date: '', name: '' });

  const { industryConfig, isEmployee, hasPermission } = useAuth();
  const toast = useToast();
  const canManage = hasPermission('attendance.manage');
  const titleLabel = industryConfig?.terminology?.shift_label || 'Attendance, Shifts & Leaves';

  const loadAll = async () => {
    try {
      setLoading(true);
      const [recRes, shRes, alRes, ltRes, lbRes, lrRes, holRes, empRes] = await Promise.all([
        attendanceAPI.getRecords(),
        attendanceAPI.getShifts(),
        attendanceAPI.getShiftAllocations(),
        attendanceAPI.getLeaveTypes(),
        attendanceAPI.getLeaveBalances(),
        attendanceAPI.getLeaveRequests(),
        attendanceAPI.getHolidays(),
        canManage ? employeesAPI.getAll({ per_page: 100 }) : Promise.resolve({ data: { employees: [] } }),
      ]);
      setRecords(recRes.data.records || []);
      setShifts(shRes.data.shifts || []);
      setAllocations(alRes.data.allocations || []);
      setLeaveTypes(ltRes.data.leave_types || []);
      setLeaveBalances(lbRes.data.balances || []);
      setLeaveRequests(lrRes.data.leave_requests || []);
      setHolidays(holRes.data.holidays || []);
      setEmployees(empRes.data.employees || []);
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to load attendance data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCheckIn = async (wfh = false) => {
    try {
      const res = await attendanceAPI.checkIn({ wfh });
      toast.success(res.data.message || 'Checked in!');
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Check-in failed');
    }
  };

  const handleCheckOut = async () => {
    try {
      const res = await attendanceAPI.checkOut();
      toast.success(res.data.message || 'Checked out!');
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Check-out failed');
    }
  };

  const handleCreateShift = async (e) => {
    e.preventDefault();
    try {
      await attendanceAPI.createShift(shiftForm);
      toast.success('Shift created.');
      setShiftModal(false);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to create shift');
    }
  };

  const handleAllocateShift = async (e) => {
    e.preventDefault();
    try {
      await attendanceAPI.createShiftAllocation({
        employee_id: Number(allocForm.employee_id),
        shift_id: Number(allocForm.shift_id),
        effective_from: allocForm.effective_from,
      });
      toast.success('Shift roster allocated.');
      setAllocModal(false);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Allocation failed');
    }
  };

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    try {
      await attendanceAPI.submitLeaveRequest({
        ...leaveForm,
        leave_type_id: Number(leaveForm.leave_type_id),
      });
      toast.success('Leave request submitted.');
      setLeaveModal(false);
      setLeaveForm({ leave_type_id: '', start_date: '', end_date: '', reason: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Leave request failed');
    }
  };

  const handleReviewLeave = async (reqId, decision) => {
    try {
      await attendanceAPI.reviewLeaveRequest(reqId, { decision });
      toast.success(`Leave ${decision}d.`);
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Review failed');
    }
  };

  const handleCreateHoliday = async (e) => {
    e.preventDefault();
    try {
      await attendanceAPI.createHoliday(holidayForm);
      toast.success('Holiday added to calendar.');
      setHolidayModal(false);
      setHolidayForm({ holiday_date: '', name: '' });
      await loadAll();
    } catch (err) {
      toast.error(err.formattedMessage || 'Failed to add holiday');
    }
  };

  if (loading) return <LoadingState message={`Loading ${titleLabel}...`} />;

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-heading font-extrabold text-2xl text-charcoal-900 dark:text-ivory flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-[#138A83]" />
            <span>{titleLabel}</span>
          </h2>
          <p className="text-xs text-muted mt-1">
            Daily check-in/out, industry shift scheduling, duty rosters, overtime tracking &amp; leave approvals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" onClick={() => handleCheckIn(false)} icon={LogIn}>Check In</Button>
          <Button size="sm" variant="outline" onClick={() => handleCheckIn(true)}>WFH Check In</Button>
          <Button size="sm" variant="outline" onClick={handleCheckOut} icon={LogOut}>Check Out</Button>
          <Button size="sm" variant="outline" onClick={() => setLeaveModal(true)} icon={Plus}>Request Leave</Button>
        </div>
      </div>

      {/* Leave Balances Strip */}
      {leaveBalances.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {leaveBalances.map((b) => (
            <Card key={b.id} className="p-3.5">
              <div className="text-[11px] font-mono text-muted uppercase">{b.leave_type_name} ({b.leave_type_code})</div>
              <div className="font-heading font-extrabold text-xl text-charcoal-900 dark:text-ivory mt-1">
                {b.remaining_days} <span className="text-xs font-normal text-muted">/ {b.allocated_days} days</span>
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 p-1 rounded-xl bg-ivory-100 dark:bg-charcoal-800 w-fit text-xs font-mono">
        {[
          ['attendance', `Attendance (${records.length})`],
          ['shifts', `Shifts & Roster (${allocations.length})`],
          ['leaves', `Leave Requests (${leaveRequests.length})`],
          ['holidays', `Holidays (${holidays.length})`],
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

      {tab === 'attendance' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Location</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Check In</th>
                <th className="py-2.5 px-3">Check Out</th>
                <th className="py-2.5 px-3">Overtime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {records.length === 0 ? (
                <tr><td colSpan="7" className="py-8 text-center text-muted">No attendance records logged yet.</td></tr>
              ) : (
                records.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 px-3 font-mono">{r.work_date}</td>
                    <td className="py-3 px-3 font-bold text-charcoal-900 dark:text-ivory">{r.employee_name}</td>
                    <td className="py-3 px-3 text-muted">{r.location_name || 'Primary'}</td>
                    <td className="py-3 px-3 uppercase font-mono font-bold text-teal">{r.status}</td>
                    <td className="py-3 px-3 font-mono text-muted">{r.check_in ? new Date(r.check_in).toLocaleTimeString() : '—'}</td>
                    <td className="py-3 px-3 font-mono text-muted">{r.check_out ? new Date(r.check_out).toLocaleTimeString() : '—'}</td>
                    <td className="py-3 px-3 font-mono">{r.overtime_hours}h</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'shifts' && (
        <div className="space-y-4">
          {canManage && (
            <div className="flex gap-2">
              <Button size="xs" variant="outline" onClick={() => setShiftModal(true)} icon={Plus}>New Shift Template</Button>
              <Button size="xs" variant="primary" onClick={() => setAllocModal(true)} icon={Clock}>Allocate Shift Roster</Button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {shifts.map((s) => (
              <Card key={s.id} className="p-4">
                <div className="font-heading font-bold text-sm text-charcoal-900 dark:text-ivory">{s.name}</div>
                <div className="text-xs font-mono text-teal mt-1">{s.start_time} – {s.end_time} ({s.shift_type.toUpperCase()})</div>
                <div className="text-[11px] text-muted mt-1">Weekly Off: {s.weekly_offs}</div>
              </Card>
            ))}
          </div>
          <Card className="p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                  <th className="py-2 px-3">Employee</th>
                  <th className="py-2 px-3">Assigned Shift</th>
                  <th className="py-2 px-3">Hours</th>
                  <th className="py-2 px-3">Effective From</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
                {allocations.length === 0 ? (
                  <tr><td colSpan="4" className="py-6 text-center text-muted">No duty roster allocations created yet.</td></tr>
                ) : (
                  allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-3 font-bold">{a.employee_name}</td>
                      <td className="py-2.5 px-3">{a.shift_name} ({a.shift_type})</td>
                      <td className="py-2.5 px-3 font-mono">{a.start_time} - {a.end_time}</td>
                      <td className="py-2.5 px-3 font-mono text-muted">{a.effective_from}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'leaves' && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-canvas-border dark:border-charcoal-700 text-[11px] font-mono uppercase text-muted">
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Leave Type</th>
                <th className="py-2.5 px-3">Dates</th>
                <th className="py-2.5 px-3">Days</th>
                <th className="py-2.5 px-3">Reason</th>
                <th className="py-2.5 px-3">Status</th>
                {canManage && <th className="py-2.5 px-3 text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-canvas-border dark:divide-charcoal-800">
              {leaveRequests.length === 0 ? (
                <tr><td colSpan="7" className="py-8 text-center text-muted">No leave requests submitted.</td></tr>
              ) : (
                leaveRequests.map((lr) => (
                  <tr key={lr.id}>
                    <td className="py-3 px-3 font-bold">{lr.employee_name}</td>
                    <td className="py-3 px-3">{lr.leave_type_name}</td>
                    <td className="py-3 px-3 font-mono">{lr.start_date} → {lr.end_date}</td>
                    <td className="py-3 px-3 font-mono">{lr.total_days}</td>
                    <td className="py-3 px-3 text-muted">{lr.reason}</td>
                    <td className="py-3 px-3 font-mono uppercase font-bold">{lr.status}</td>
                    {canManage && (
                      <td className="py-3 px-3 text-right">
                        {lr.status === 'pending' && (
                          <div className="flex justify-end gap-1">
                            <Button size="xs" variant="primary" onClick={() => handleReviewLeave(lr.id, 'approve')} icon={Check}>Approve</Button>
                            <Button size="xs" variant="outline" onClick={() => handleReviewLeave(lr.id, 'reject')} icon={X}>Reject</Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>
      )}

      {tab === 'holidays' && (
        <div className="space-y-4">
          {canManage && (
            <Button size="xs" variant="primary" onClick={() => setHolidayModal(true)} icon={Plus}>Add Holiday</Button>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {holidays.length === 0 ? (
              <Card className="p-6 text-center text-muted text-xs sm:col-span-3">No holidays configured yet.</Card>
            ) : (
              holidays.map((h) => (
                <Card key={h.id} className="p-4">
                  <div className="font-mono text-xs text-teal font-bold">{h.holiday_date}</div>
                  <div className="font-heading font-bold text-sm mt-1">{h.name}</div>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      {shiftModal && (
        <Modal isOpen={true} onClose={() => setShiftModal(false)} title="Create Shift Pattern">
          <form onSubmit={handleCreateShift} className="space-y-3 text-xs">
            <input required value={shiftForm.name} onChange={(e) => setShiftForm({ ...shiftForm, name: e.target.value })} placeholder="Shift Name (e.g. Night Duty Roster)" className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <div className="grid grid-cols-3 gap-2">
              <select value={shiftForm.shift_type} onChange={(e) => setShiftForm({ ...shiftForm, shift_type: e.target.value })} className="px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800">
                <option value="day">Day</option>
                <option value="night">Night</option>
                <option value="rotational">Rotational</option>
                <option value="general">General</option>
              </select>
              <input type="time" value={shiftForm.start_time} onChange={(e) => setShiftForm({ ...shiftForm, start_time: e.target.value })} className="px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
              <input type="time" value={shiftForm.end_time} onChange={(e) => setShiftForm({ ...shiftForm, end_time: e.target.value })} className="px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            </div>
            <input value={shiftForm.weekly_offs} onChange={(e) => setShiftForm({ ...shiftForm, weekly_offs: e.target.value })} placeholder="Weekly Offs (e.g. Sat,Sun)" className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShiftModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Create Shift</Button>
            </div>
          </form>
        </Modal>
      )}

      {allocModal && (
        <Modal isOpen={true} onClose={() => setAllocModal(false)} title="Allocate Employee to Shift">
          <form onSubmit={handleAllocateShift} className="space-y-3 text-xs">
            <select required value={allocForm.employee_id} onChange={(e) => setAllocForm({ ...allocForm, employee_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800">
              <option value="">Select Employee *</option>
              {employees.map((emp) => <option key={emp.id} value={emp.id}>{emp.full_name}</option>)}
            </select>
            <select required value={allocForm.shift_id} onChange={(e) => setAllocForm({ ...allocForm, shift_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800">
              <option value="">Select Shift *</option>
              {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.start_time}-{s.end_time})</option>)}
            </select>
            <input required type="date" value={allocForm.effective_from} onChange={(e) => setAllocForm({ ...allocForm, effective_from: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setAllocModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Allocate Shift</Button>
            </div>
          </form>
        </Modal>
      )}

      {leaveModal && (
        <Modal isOpen={true} onClose={() => setLeaveModal(false)} title="Submit Leave Request">
          <form onSubmit={handleSubmitLeave} className="space-y-3 text-xs">
            <select required value={leaveForm.leave_type_id} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type_id: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800">
              <option value="">Select Leave Type *</option>
              {leaveTypes.map((lt) => <option key={lt.id} value={lt.id}>{lt.name} ({lt.code})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input required type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
              <input required type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            </div>
            <textarea required rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason for leave..." className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setLeaveModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Submit Request</Button>
            </div>
          </form>
        </Modal>
      )}

      {holidayModal && (
        <Modal isOpen={true} onClose={() => setHolidayModal(false)} title="Add Holiday">
          <form onSubmit={handleCreateHoliday} className="space-y-3 text-xs">
            <input required type="date" value={holidayForm.holiday_date} onChange={(e) => setHolidayForm({ ...holidayForm, holiday_date: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <input required value={holidayForm.name} onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })} placeholder="Holiday Name" className="w-full px-3 py-2 rounded-xl border border-canvas-border dark:border-charcoal-700 bg-white dark:bg-charcoal-800" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setHolidayModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" size="sm">Save Holiday</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
