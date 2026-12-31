import { useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import type { AttendanceStatus, DayAttendance, SchoolDB } from '../../types/school';
import {
  addDays,
  clsLabel,
  fmtDate,
  isDateInRange,
  monthKey,
  todayISO,
} from '../../utils/date';
import { EmptyState, ModalSheet, MonthRegisterGrid, MonthStepper } from '../ui';

export function AttendanceView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [date, setDate] = useState(todayISO());
  const [tab, setTab] = useState<string>('students');
  const [regModal, setRegModal] = useState<{ id: string; name: string } | null>(null);
  const [regMonth, setRegMonth] = useState(monthKey());

  const tabs: Array<{ id: string; label: string }> = [
    { id: 'students', label: 'Students' },
    { id: 'teachers', label: 'Teachers' },
    { id: 'drivers', label: 'Drivers' },
    ...db.staffRoles.map((r) => ({ id: r.id, label: r.name })),
  ];

  const isBuiltin = tab === 'students' || tab === 'teachers' || tab === 'drivers';
  const dayAtt: DayAttendance = db.att[date] || {
    students: {},
    teachers: {},
    drivers: {},
    custom: {},
  };

  const list: Array<{ id: string; name: string; subtitle: string }> =
    tab === 'students'
      ? db.students.map((s) => ({ id: s.id, name: s.name, subtitle: clsLabel(s.cls) }))
      : tab === 'teachers'
      ? db.teachers
          .filter((t) => t.active !== false)
          .map((t) => ({ id: t.id, name: t.name, subtitle: t.subject || 'Teacher' }))
      : tab === 'drivers'
      ? db.drivers
          .filter((d) => d.active !== false)
          .map((d) => ({ id: d.id, name: d.name, subtitle: d.route || d.vehicle || 'Driver' }))
      : db.customStaff
          .filter((m) => m.roleId === tab && m.active !== false)
          .map((m) => ({
            id: m.id,
            name: m.name,
            subtitle: m.duty || m.shift || db.staffRoles.find((r) => r.id === tab)?.name || 'Staff',
          }));

  const getCurrentMap = (att: DayAttendance): Record<string, AttendanceStatus> => {
    if (tab === 'students' || tab === 'teachers' || tab === 'drivers') {
      return att[tab] || {};
    }
    return att.custom?.[tab] || {};
  };

  const applyMap = (
    draft: SchoolDB,
    nextMap: Record<string, AttendanceStatus>
  ): SchoolDB => {
    const current: DayAttendance = draft.att[date] || {
      students: {},
      teachers: {},
      drivers: {},
      custom: {},
    };
    if (tab === 'students' || tab === 'teachers' || tab === 'drivers') {
      return {
        ...draft,
        att: {
          ...draft.att,
          [date]: { ...current, [tab]: nextMap },
        },
      };
    }
    return {
      ...draft,
      att: {
        ...draft.att,
        [date]: {
          ...current,
          custom: { ...(current.custom || {}), [tab]: nextMap },
        },
      },
    };
  };

  const setStatus = (personId: string, status: AttendanceStatus) => {
    onUpdateDB((draft) => {
      const current = draft.att[date] || { students: {}, teachers: {}, drivers: {}, custom: {} };
      const nextMap = { ...getCurrentMap(current), [personId]: status };
      return applyMap(draft, nextMap);
    });
  };

  const markAllPresent = () => {
    onUpdateDB((draft) => {
      const current = draft.att[date] || { students: {}, teachers: {}, drivers: {}, custom: {} };
      const nextMap = { ...getCurrentMap(current) };
      list.forEach((p) => {
        nextMap[p.id] = 'P';
      });
      return applyMap(draft, nextMap);
    });
    const label = tabs.find((x) => x.id === tab)?.label || tab;
    onToast(`Marked all ${label} present for ${fmtDate(date)}`);
  };

  const clearDay = () => {
    onUpdateDB((draft) => applyMap(draft, {}));
    onToast(`Cleared attendance for ${fmtDate(date)}`);
  };

  const curMap = getCurrentMap(dayAtt);

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            Attendance Register
          </h2>
          <p className="text-xs text-slate-600">
            Mark Present (P), Half Day (H), or Absent (A). Tap any name for monthly register.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl glass-strong p-1 self-start">
          <button
            type="button"
            onClick={() => setDate((d) => addDays(d, -1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-amber-50 cursor-pointer"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4 text-[#072754]" />
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || todayISO())}
            className="text-xs font-semibold text-[#072754] bg-transparent px-1 tabular-nums focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setDate((d) => addDays(d, 1))}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-amber-50 cursor-pointer"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4 text-[#072754]" />
          </button>
        </div>
      </div>

      {/* Dynamic Tabs including Custom Staff Roles! */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-2xl glass p-1.5">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                tab === t.id
                  ? 'bg-[#072754] text-white shadow-sm'
                  : 'text-[#072754]/80 hover:bg-white/70'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={markAllPresent}
            className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
          >
            Mark All Present
          </button>
          <button
            type="button"
            onClick={clearDay}
            className="h-9 px-3.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Clear Day
          </button>
        </div>
      </div>

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70 overflow-hidden">
        {list.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No records found"
              description={`Add ${tabs.find((x) => x.id === tab)?.label || tab} first to mark attendance.`}
            />
          </div>
        ) : (
          list.map((p) => {
            const cur = curMap[p.id];
            const stamp = db.stamps[date]?.[p.id];
            const onLeave =
              tab !== 'students' &&
              db.leaves.some((lv) => lv.teacherId === p.id && isDateInRange(date, lv.from, lv.to));

            return (
              <div
                key={p.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 hover:bg-blue-50/40"
              >
                <button
                  type="button"
                  onClick={() => setRegModal({ id: p.id, name: p.name })}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-sm font-semibold text-[#072754] flex items-center gap-2">
                    <span className="truncate">{p.name}</span>
                    {onLeave && (
                      <span className="text-[11px] font-semibold text-indigo-700">On Leave</span>
                    )}
                    {stamp && (
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {stamp.at} {stamp.late ? '(Late)' : ''}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <CalendarDays className="w-3 h-3" /> {p.subtitle} · Tap for register
                  </div>
                </button>

                <div className="inline-flex rounded-xl bg-slate-100/90 p-1 gap-1 self-start sm:self-center shrink-0">
                  {(['P', 'H', 'A'] as const).map((st) => {
                    const selected = cur === st;
                    const activeCls =
                      st === 'P'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : st === 'H'
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-rose-600 text-white shadow-sm';
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatus(p.id, st)}
                        className={`w-11 h-9 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          selected ? activeCls : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      <ModalSheet
        open={Boolean(regModal)}
        title={regModal ? `${regModal.name} — Monthly Register` : ''}
        onClose={() => setRegModal(null)}
        maxWidth="max-w-lg"
      >
        <div className="flex justify-center mb-4">
          <MonthStepper month={regMonth} onChange={setRegMonth} />
        </div>
        {regModal && (
          <MonthRegisterGrid
            month={regMonth}
            role={isBuiltin ? tab : tab}
            personId={regModal.id}
            att={db.att}
            holidays={db.holidays}
            leaves={db.leaves}
            todayIso={todayISO()}
          />
        )}
      </ModalSheet>
    </div>
  );
}

export function LeaveView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const allStaff = [
    ...db.teachers.map((t) => ({ id: t.id, name: t.name, role: 'Teacher' })),
    ...db.drivers.map((d) => ({ id: d.id, name: d.name, role: 'Driver' })),
    ...db.customStaff.map((m) => ({
      id: m.id,
      name: m.name,
      role: db.staffRoles.find((r) => r.id === m.roleId)?.name || 'Staff',
    })),
  ];

  const [staffId, setStaffId] = useState(allStaff[0]?.id || '');
  const [from, setFrom] = useState(todayISO());
  const [to, setTo] = useState(todayISO());
  const [reason, setReason] = useState('');

  const addLeave = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenId = staffId || allStaff[0]?.id || '';
    if (!chosenId) {
      onToast('Add staff members first');
      return;
    }
    if (to < from) {
      onToast('End date cannot be before start date');
      return;
    }
    const overlap = db.leaves.some(
      (lv) => lv.teacherId === chosenId && from <= lv.to && to >= lv.from
    );
    if (overlap) {
      onToast('Leave already exists for this staff member on overlapping date(s)');
      return;
    }
    onUpdateDB((draft) => ({
      ...draft,
      leaves: [
        {
          id: `lv_${Date.now().toString(36)}`,
          teacherId: chosenId,
          from,
          to,
          reason: reason.trim() || 'Leave requested',
          approved: false,
          appliedAt: new Date().toISOString(),
        },
        ...draft.leaves,
      ],
    }));
    setReason('');
    onToast('Leave added');
  };

  const toggleApprove = (id: string) => {
    onUpdateDB((draft) => ({
      ...draft,
      leaves: draft.leaves.map((lv) =>
        lv.id === id ? { ...lv, approved: !lv.approved } : lv
      ),
    }));
  };

  const removeLeave = (id: string) => {
    onUpdateDB((draft) => ({
      ...draft,
      leaves: draft.leaves.filter((lv) => lv.id !== id),
    }));
    onToast('Leave deleted');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Staff Leave</h2>
        <p className="text-xs text-slate-600">
          One leave record per staff member per day is enforced to prevent duplicates.
        </p>
      </div>

      <form
        onSubmit={addLeave}
        className="rounded-3xl glass-strong p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Member</label>
          <select
            value={staffId}
            onChange={(e) => setStaffId(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white"
          >
            {allStaff.length === 0 ? (
              <option value="">No staff added yet</option>
            ) : (
              allStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role})
                </option>
              ))
            )}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">From</label>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to < e.target.value) setTo(e.target.value);
            }}
            className="w-full h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">To</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional reason"
            className="w-full h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white"
          />
        </div>
        <button
          type="submit"
          className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold px-4 cursor-pointer"
        >
          Add Leave
        </button>
      </form>

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
        {db.leaves.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No leaves recorded"
              description="Leave applications from teachers, drivers, and staff appear here."
            />
          </div>
        ) : (
          db.leaves.map((lv) => {
            const member = allStaff.find((s) => s.id === lv.teacherId);
            return (
              <div
                key={lv.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
              >
                <div>
                  <div className="text-sm font-semibold text-[#072754]">
                    {member ? `${member.name} · ${member.role}` : 'Staff Member'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {fmtDate(lv.from)}
                    {lv.to !== lv.from ? ` to ${fmtDate(lv.to)}` : ''} · {lv.reason}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleApprove(lv.id)}
                    className={`inline-flex items-center gap-1 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      lv.approved
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-amber-50 border-amber-200 text-amber-700'
                    }`}
                  >
                    {lv.approved ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    {lv.approved ? 'Approved' : 'Pending · Approve'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLeave(lv.id)}
                    aria-label="Delete leave"
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
