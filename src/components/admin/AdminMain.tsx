import { useState } from 'react';
import {
  BookImage,
  Bus,
  CalendarDays,
  Check,
  ClipboardCheck,
  IndianRupee,
  Megaphone,
  Plus,
  Share2,
  Undo2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ROLE_COLORS } from '../../data/seed';
import type { LiveClockState } from '../../hooks/useLiveClock';
import { shareCloudPhotosOrText } from '../../services/diaryPhotos';
import type { DiaryPhotoCloud, SchoolDB, StaffRole } from '../../types/school';
import {
  CLASSES,
  clsLabel,
  fmtDate,
  inr,
  isDateInRange,
  uid,
  whatsappShareTextUrl,
} from '../../utils/date';
import { BilingualBanner, ModalSheet } from '../ui';

interface AdminMainProps {
  db: SchoolDB;
  clock: LiveClockState;
  onNavigate: (section: string) => void;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}

export function AdminMain({ db, clock, onNavigate, onUpdateDB, onToast }: AdminMainProps) {
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState(ROLE_COLORS[0]);
  const [canMarkStudents, setCanMarkStudents] = useState(false);
  const [canUploadDiary, setCanUploadDiary] = useState(false);

  const today = clock.isoDate;
  const hour = clock.now.getHours();
  const greeting =
    hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  const activeTeachers = db.teachers.filter((t) => t.active !== false);
  const activeDrivers = db.drivers.filter((d) => d.active !== false);
  const attToday = db.att[today] || { students: {}, teachers: {}, drivers: {}, custom: {} };

  const countBuckets = (
    list: Array<{ id: string; name: string }>,
    map: Record<string, 'P' | 'H' | 'A'>,
    checkLeave = false
  ) => {
    const P: string[] = [];
    const H: string[] = [];
    const A: string[] = [];
    const L: string[] = [];
    const U: string[] = [];
    list.forEach((p) => {
      const m = map[p.id];
      const onLeave =
        checkLeave && db.leaves.some((lv) => lv.teacherId === p.id && isDateInRange(today, lv.from, lv.to));
      if (m === 'P') P.push(p.name);
      else if (m === 'H') H.push(p.name);
      else if (m === 'A') A.push(p.name);
      else if (onLeave) L.push(p.name);
      else U.push(p.name);
    });
    return { P, H, A, L, U };
  };

  const tBuckets = countBuckets(activeTeachers, attToday.teachers || {}, true);
  const dBuckets = countBuckets(activeDrivers, attToday.drivers || {}, true);
  const sBuckets = countBuckets(db.students, attToday.students || {}, false);

  const feeTotal = db.fees.reduce((sum, f) => sum + (Number(f.total) || 0), 0);
  const feePaid = db.fees.reduce(
    (sum, f) => sum + f.pay.reduce((ps, p) => ps + (Number(p.amount) || 0), 0),
    0
  );
  const feeDue = Math.max(0, feeTotal - feePaid);
  const pendingLeaves = db.leaves.filter((l) => !l.approved).length;

  const getDiaryCount = (cls: string) => {
    const cloudMap = db.diaryPhotos?.[today]?.[cls];
    if (cloudMap) return Object.keys(cloudMap).length;
    return db.diaryMeta[`${today}|${cls}`] || 0;
  };

  const diaryUploaded = CLASSES.filter((cls) => getDiaryCount(cls) > 0);
  const allSentKey = `${today}|ALL`;
  const dailySentAt = db.diarySent[allSentKey];

  const handleShareDaily = async () => {
    const lines = CLASSES.map((cls) => {
      const cnt = getDiaryCount(cls);
      return `${clsLabel(cls)}: ${cnt > 0 ? `${cnt} photo(s)` : 'Pending'}`;
    });
    const text = `H.K. Hind Public School — Daily Diary (${fmtDate(today)})\n\n${lines.join('\n')}`;
    const todayCloudPhotos: DiaryPhotoCloud[] = [];
    const byClass = db.diaryPhotos?.[today] || {};
    Object.values(byClass).forEach((clsMap) => {
      Object.values(clsMap || {}).forEach((p) => todayCloudPhotos.push(p));
    });
    const res = await shareCloudPhotosOrText(
      `Daily Diary ${fmtDate(today)}`,
      text,
      todayCloudPhotos.slice(0, 6)
    );
    if (res === 'fallback') {
      const a = document.createElement('a');
      a.href = whatsappShareTextUrl(text);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    }
    onUpdateDB((draft) => ({
      ...draft,
      diarySent: {
        ...draft.diarySent,
        [allSentKey]: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    }));
    onToast('Daily diary summary marked as shared');
  };

  const handleUndoShareDaily = () => {
    onUpdateDB((draft) => {
      const copy = { ...draft.diarySent };
      delete copy[allSentKey];
      return { ...draft, diarySent: copy };
    });
    onToast('Share status cleared');
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = roleName.trim();
    if (!trimmed) return;
    const exists = db.staffRoles.some(
      (r) => r.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      onToast(`Role "${trimmed}" already exists`);
      return;
    }
    const newRole: StaffRole = {
      id: trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_') || uid('role'),
      name: trimmed,
      color: roleColor,
      canMarkStudents,
      canUploadDiary,
      createdAt: new Date().toISOString(),
    };
    onUpdateDB((draft) => ({
      ...draft,
      staffRoles: [...draft.staffRoles, newRole],
    }));
    setRoleName('');
    setCanMarkStudents(false);
    setCanUploadDiary(false);
    setRoleModalOpen(false);
    onToast(`Added "${trimmed}" role — now live in Attendance, Staff & User Doors!`);
  };

  const onDark = clock.phase === 'night';

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Greeting Banner */}
      <div
        className={`rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          onDark ? 'night-glass text-white' : 'glass-navy text-white'
        }`}
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
            {clock.isSunday ? 'Sunday Holiday Mode' : fmtDate(today)}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {greeting}, Principal
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-blue-100/85">
            {clock.isSunday
              ? 'Campus is closed today for Sunday holiday. All records remain synced live.'
              : 'Live school overview synced across all devices via Firebase.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setRoleModalOpen(true)}
          className="self-start sm:self-center inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] px-4 py-2.5 text-xs font-extrabold text-[#072754] shadow-lg hover:brightness-105 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Staff Role
        </button>
      </div>

      <BilingualBanner seedKey="admin-main" />

      {/* Headline Metric Cards (Magnetic Hover + Glass) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('students')}
          className="magnetic-card text-left rounded-2xl glass-strong p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Students Today
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-emerald-700 tabular-nums">
            {sBuckets.P.length + sBuckets.H.length}
            <span className="text-base font-semibold text-slate-400">/{db.students.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {sBuckets.A.length} absent · {sBuckets.U.length} unmarked
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('teachers')}
          className="magnetic-card text-left rounded-2xl glass-strong p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Teachers
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#072754] tabular-nums">
            {activeTeachers.length}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {tBuckets.P.length} present · {tBuckets.H.length} half · {tBuckets.A.length} absent
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('staff')}
          className="magnetic-card text-left rounded-2xl glass-strong p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total Drivers
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#1d4ed8] tabular-nums">
            {activeDrivers.length}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {dBuckets.P.length} present · {dBuckets.A.length} absent
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('diary')}
          className="magnetic-card text-left rounded-2xl glass-strong p-4 sm:p-5 cursor-pointer"
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Diary Uploaded
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-extrabold text-amber-600 tabular-nums">
            {diaryUploaded.length}
            <span className="text-base font-semibold text-slate-400">/{CLASSES.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {dailySentAt ? `Shared at ${dailySentAt}` : 'Live cloud sync'}
          </p>
        </button>
      </div>

      {/* Dynamic Custom Staff Role Cards (e.g. Maid, Security Guard, Clerk) */}
      {db.staffRoles.length > 0 && (
        <section>
          <h2 className={`text-xs font-bold uppercase tracking-wider mb-2.5 px-1 ${onDark ? 'text-amber-200' : 'text-[#072754]/75'}`}>
            Custom Staff Categories ({db.staffRoles.length})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {db.staffRoles.map((role) => {
              const members = db.customStaff.filter(
                (m) => m.roleId === role.id && m.active !== false
              );
              const roleAtt = attToday.custom?.[role.id] || {};
              const present = members.filter((m) => roleAtt[m.id] === 'P' || roleAtt[m.id] === 'H').length;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onNavigate('staff')}
                  className="magnetic-card text-left rounded-2xl glass-strong p-4 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 truncate">
                      {role.name}
                    </span>
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ background: role.color }}
                    />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#072754] tabular-nums">
                    {members.length}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600 tabular-nums">
                    {present} present today
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Diary Today Board */}
      <section className="rounded-3xl glass-strong p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/70">
          <div>
            <h2 className="text-base font-bold text-[#072754]">Diary Today · {fmtDate(today)}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Orange = uploaded today · Green = shared. Photos sync live across all devices.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {dailySentAt ? (
              <>
                <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                  <Check className="w-3.5 h-3.5" /> Sent {dailySentAt}
                </span>
                <button
                  type="button"
                  onClick={handleUndoShareDaily}
                  className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" /> Undo
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleShareDaily}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" /> Share Daily
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-2">
          {CLASSES.map((cls) => {
            const count = getDiaryCount(cls);
            const sent = Boolean(db.diarySent[`${today}|${cls}`]);
            return (
              <button
                key={cls}
                type="button"
                onClick={() => onNavigate('diary')}
                className={`magnetic-card rounded-xl border px-2.5 py-2.5 text-center cursor-pointer ${
                  sent
                    ? 'bg-emerald-50/90 border-emerald-300 text-emerald-800'
                    : count > 0
                    ? 'bg-amber-50/95 border-amber-400 text-amber-900'
                    : 'bg-white/75 border-slate-200 text-slate-500 hover:bg-blue-50/70'
                }`}
              >
                <div className="text-xs font-bold">{clsLabel(cls)}</div>
                <div className="mt-0.5 text-[10px] font-semibold tabular-nums">
                  {sent ? 'Sent' : count > 0 ? `${count} photo` : 'Pending'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Attendance & Fees Snapshot */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl glass-strong p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-[#072754]">Teachers Today</h2>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-bold text-[#1d4ed8] hover:underline cursor-pointer"
            >
              Open register
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <StatusLine label="Present" names={tBuckets.P} tone="emerald" />
            <StatusLine label="Half Day" names={tBuckets.H} tone="amber" />
            <StatusLine label="Absent" names={tBuckets.A} tone="red" />
            <StatusLine label="On Leave" names={tBuckets.L} tone="indigo" />
            {tBuckets.U.length > 0 && (
              <StatusLine label="Unmarked" names={tBuckets.U} tone="slate" />
            )}
          </div>
        </div>

        <div className="rounded-3xl glass-strong p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#072754]">Drivers &amp; Fees Snapshot</h2>
              <button
                type="button"
                onClick={() => onNavigate('leave')}
                className="text-xs font-bold text-[#1d4ed8] hover:underline cursor-pointer"
              >
                Leaves ({pendingLeaves} pending)
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <StatusLine label="Drivers In" names={dBuckets.P} tone="emerald" />
              <StatusLine label="Drivers Out" names={dBuckets.A} tone="red" />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('fees')}
            className="w-full rounded-2xl bg-[#072754]/5 border border-[#072754]/10 p-3.5 flex items-center justify-between hover:bg-amber-50/80 transition-colors cursor-pointer"
          >
            <div className="text-left">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Fees Due
              </div>
              <div className="text-lg font-extrabold text-rose-700 tabular-nums">{inr(feeDue)}</div>
            </div>
            <div className="text-right text-xs text-slate-600 tabular-nums">
              <div>{inr(feePaid)} collected</div>
              <div className="text-[11px] text-slate-400">of {inr(feeTotal)}</div>
            </div>
          </button>
        </div>
      </section>

      {/* Quick Actions */}
      <section>
        <h2 className={`text-xs font-bold uppercase tracking-wider mb-3 px-1 ${onDark ? 'text-amber-200' : 'text-[#072754]/75'}`}>
          Quick Actions
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
            { id: 'diary', label: 'Upload Diary', icon: BookImage },
            { id: 'students', label: 'Add Student', icon: UserPlus },
            { id: 'teachers', label: 'Add Teacher', icon: Users },
            { id: 'staff', label: 'Drivers/Staff', icon: Bus },
            { id: 'fees', label: 'Collect Fee', icon: IndianRupee },
            { id: 'notices', label: 'Post Notice', icon: Megaphone },
          ].map((qa) => (
            <button
              key={qa.id}
              type="button"
              onClick={() => onNavigate(qa.id)}
              className="magnetic-card flex flex-col items-center justify-center gap-2 rounded-2xl glass-strong hover:bg-amber-50/90 py-4 px-2 text-center cursor-pointer"
            >
              <qa.icon className="w-5 h-5 text-[#072754]" />
              <span className="text-xs font-semibold text-[#072754]">{qa.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Calendar shortcut */}
      <button
        type="button"
        onClick={() => onNavigate('calendar')}
        className="w-full rounded-2xl glass-gold px-4 py-3 flex items-center justify-between text-xs font-bold text-[#072754] hover:brightness-105 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-amber-700" />
          Yearly Academic Calendar ({db.cal.length} events)
        </span>
        <span>Open →</span>
      </button>

      {/* Add Custom Staff Role Modal */}
      <ModalSheet
        open={roleModalOpen}
        title="Add New Staff Category"
        subtitle="Automatically adds to Dashboard, Attendance tabs, Staff Directory & User Portal classroom doors!"
        onClose={() => setRoleModalOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Role Name (e.g. Maid, Guard, Clerk, Peon)
            </label>
            <input
              required
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              placeholder="e.g. Maid"
              className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Door Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {ROLE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setRoleColor(c)}
                  className={`h-8 w-8 rounded-full transition-transform cursor-pointer ${
                    roleColor === c ? 'ring-2 ring-offset-2 ring-[#072754] scale-110' : ''
                  }`}
                  style={{ background: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Permissions (Optional)
            </p>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={canMarkStudents}
                onChange={(e) => setCanMarkStudents(e.target.checked)}
                className="h-4 w-4 accent-[#072754]"
              />
              Allow marking student attendance
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={canUploadDiary}
                onChange={(e) => setCanUploadDiary(e.target.checked)}
                className="h-4 w-4 accent-[#072754]"
              />
              Allow uploading class diary photos
            </label>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-bold cursor-pointer"
          >
            Create Staff Role &amp; Classroom Door
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}

function StatusLine({
  label,
  names,
  tone,
}: {
  label: string;
  names: string[];
  tone: 'emerald' | 'amber' | 'red' | 'indigo' | 'slate';
}) {
  const colors = {
    emerald: 'text-emerald-700',
    amber: 'text-amber-700',
    red: 'text-rose-700',
    indigo: 'text-indigo-700',
    slate: 'text-slate-500',
  };
  return (
    <div className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
      <span className={`font-bold shrink-0 w-24 ${colors[tone]}`}>
        {label} ({names.length})
      </span>
      <span className="text-slate-700 text-right leading-snug">
        {names.length > 0 ? names.join(', ') : '—'}
      </span>
    </div>
  );
}
