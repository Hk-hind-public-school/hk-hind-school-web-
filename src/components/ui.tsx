import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { BILINGUAL_QUOTES } from '../data/seed';
import type { DayAttendance, HolidayEntry, LeaveRecord } from '../types/school';
import { daysInMonth, isDateInRange, monthLabel, pad, parseISO } from '../utils/date';

export function ModalSheet({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 no-print">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 sm:p-6 text-slate-900`}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-lg font-bold tracking-tight text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <ModalSheet open={open} title={title} onClose={onCancel} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-10 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
          className={`h-10 px-4 rounded-xl text-sm font-semibold text-white ${
            danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#072754] hover:bg-[#041938]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalSheet>
  );
}

export function MonthStepper({
  month,
  onChange,
}: {
  month: string;
  onChange: (next: string) => void;
}) {
  const shift = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, (m || 1) - 1 + delta, 1);
    onChange(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
      <button
        type="button"
        onClick={() => shift(-1)}
        aria-label="Previous month"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span className="min-w-[132px] text-center text-sm font-semibold text-slate-900 tabular-nums">
        {monthLabel(month)}
      </span>
      <button
        type="button"
        onClick={() => shift(1)}
        aria-label="Next month"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 py-10 px-6 text-center">
      <p className="text-sm font-semibold text-slate-800">{title}</p>
      <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function BilingualBanner({ seedKey }: { seedKey: string }) {
  const [idx] = useState(() => {
    let hash = 0;
    for (let i = 0; i < seedKey.length; i++) hash = (hash * 31 + seedKey.charCodeAt(i)) | 0;
    return Math.abs(hash) % BILINGUAL_QUOTES.length;
  });
  const q = BILINGUAL_QUOTES[idx];
  const useHindi = seedKey.length % 2 === 1;

  return (
    <div className="rounded-2xl bg-[#eef2f8] border border-slate-200/80 px-4 py-3 mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
      <p className="text-xs sm:text-[13px] font-medium text-[#072754] leading-snug">
        {useHindi ? q.hi : `“${q.en}”`}
      </p>
      {q.author && (
        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap shrink-0">
          — {q.author}
        </span>
      )}
    </div>
  );
}

export function MonthRegisterGrid({
  month,
  role,
  personId,
  att,
  holidays,
  leaves,
  todayIso,
}: {
  month: string;
  role: string;
  personId: string;
  att: Record<string, DayAttendance>;
  holidays: HolidayEntry[];
  leaves?: LeaveRecord[];
  todayIso: string;
}) {
  const first = parseISO(`${month}-01`);
  const lead = ((first ? first.getDay() : 1) + 6) % 7;
  const totalDays = daysInMonth(month);
  const holidayMap = new Set(holidays.filter((h) => h.type !== 'function').map((h) => h.date));

  let pCount = 0;
  let aCount = 0;
  let hCount = 0;
  let lCount = 0;

  const cells = Array.from({ length: totalDays }, (_, i) => {
    const day = i + 1;
    const iso = `${month}-${pad(day)}`;
    const dt = parseISO(iso);
    const isSun = dt ? dt.getDay() === 0 : false;
    const isOff = holidayMap.has(iso);
    const onLeave =
      (leaves || []).some((lv) => lv.teacherId === personId && isDateInRange(iso, lv.from, lv.to));
    const mark =
      role === 'students' || role === 'teachers' || role === 'drivers'
        ? att[iso]?.[role]?.[personId]
        : att[iso]?.custom?.[role]?.[personId];

    let code = '';
    let cls = 'bg-slate-50 border-slate-200 text-slate-400';

    if (isSun) {
      code = 'SUN';
      cls = 'bg-slate-100 border-slate-200 text-slate-400';
    } else if (isOff) {
      code = 'OFF';
      cls = 'bg-slate-100 border-slate-200 text-slate-500';
    } else if (mark === 'P') {
      code = 'P';
      cls = 'bg-emerald-50 border-emerald-200 text-emerald-700';
      pCount++;
    } else if (mark === 'H') {
      code = 'H';
      cls = 'bg-amber-50 border-amber-200 text-amber-700';
      hCount++;
    } else if (mark === 'A') {
      code = 'A';
      cls = 'bg-red-50 border-red-200 text-red-700';
      aCount++;
    } else if (onLeave) {
      code = 'L';
      cls = 'bg-indigo-50 border-indigo-200 text-indigo-700';
      lCount++;
    }

    return { day, iso, code, cls, isToday: iso === todayIso };
  });

  return (
    <div>
      <div className="grid grid-cols-4 gap-2 mb-4 text-center">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 py-2">
          <div className="text-[11px] font-medium text-emerald-700">Present</div>
          <div className="text-lg font-bold text-emerald-800 tabular-nums">{pCount}</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 py-2">
          <div className="text-[11px] font-medium text-amber-700">Half</div>
          <div className="text-lg font-bold text-amber-800 tabular-nums">{hCount}</div>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50 py-2">
          <div className="text-[11px] font-medium text-red-700">Absent</div>
          <div className="text-lg font-bold text-red-800 tabular-nums">{aCount}</div>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 py-2">
          <div className="text-[11px] font-medium text-indigo-700">Leave</div>
          <div className="text-lg font-bold text-indigo-800 tabular-nums">{lCount}</div>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
          <div key={d} className="text-[10px] font-bold uppercase tracking-wider text-slate-400 pb-1">
            {d}
          </div>
        ))}
        {Array.from({ length: lead }).map((_, idx) => (
          <div key={`blank-${idx}`} />
        ))}
        {cells.map((c) => (
          <div
            key={c.iso}
            className={`aspect-square rounded-xl border flex flex-col items-center justify-center ${c.cls} ${
              c.isToday ? 'ring-2 ring-[#072754] ring-offset-1' : ''
            }`}
          >
            <span className="text-[10px] font-semibold opacity-70 tabular-nums leading-none">
              {c.day}
            </span>
            <span className="mt-0.5 text-[11px] font-extrabold leading-none">
              {c.code || '·'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
