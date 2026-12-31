import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookImage,
  BookOpen,
  Bus,
  Calendar,
  CalendarCheck2,
  CalendarOff,
  Check,
  ClipboardCheck,
  GraduationCap,
  Home,
  KeyRound,
  LogOut,
  Megaphone,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { LiveClockState } from '../../hooks/useLiveClock';
import { ensureClassSubjects } from '../../services/storage';
import type {
  ActiveSession,
  AttendanceStatus,
  ChapterStatus,
  DayAttendance,
  ExamKey,
  SchoolDB,
  StaffRole,
} from '../../types/school';
import {
  CLASSES,
  clsLabel,
  fmtDate,
  monthKey,
  parseChaptersText,
  timeToMinutes,
  todayISO,
  uid,
} from '../../utils/date';
import { playSuccessChime } from '../../utils/sounds';
import { ClassroomDoor } from '../ClassroomDoor';
import { DiaryView } from '../admin/DiaryView';
import { BilingualBanner, EmptyState, MonthRegisterGrid, MonthStepper } from '../ui';

interface UserPortalProps {
  db: SchoolDB;
  clock: LiveClockState;
  session: ActiveSession | null;
  onLogin: (session: ActiveSession, remember: boolean) => void;
  onLogout: () => void;
  onHome: () => void;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}

type DoorKey = 'teacher' | 'driver' | string;

export function UserPortal({
  db,
  clock,
  session,
  onLogin,
  onLogout,
  onHome,
  onUpdateDB,
  onToast,
}: UserPortalProps) {
  const onDark = clock.phase === 'night';

  // Door picker state when not logged in as staff
  const [selectedDoor, setSelectedDoor] = useState<DoorKey | null>(null);
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [remember, setRemember] = useState(true);

  // Subtle bottom toggle for New Staff registration (kept low-profile!)
  const [isNewMode, setIsNewMode] = useState(false);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regExtra, setRegExtra] = useState('');
  const [regPin, setRegPin] = useState('');

  // Logged-in workspace tabs
  const [tab, setTab] = useState<string>('home');
  const [attClass, setAttClass] = useState('5');
  const [regMonth, setRegMonth] = useState(monthKey());
  const [leaveFrom, setLeaveFrom] = useState(todayISO());
  const [leaveTo, setLeaveTo] = useState(todayISO());
  const [leaveReason, setLeaveReason] = useState('');
  const [newPin, setNewPin] = useState('');

  // Syllabus bulk paste state
  const [sylCls, setSylCls] = useState('5');
  const [bulkText, setBulkText] = useState<Record<string, string>>({});

  // Teacher first-login-per-day blurred attendance popup
  const [popupDismissedForSession, setPopupDismissedForSession] = useState(false);

  useEffect(() => {
    setPopupDismissedForSession(false);
    setTab('home');
  }, [session?.id]);

  const isStaffLoggedIn = session && session.role !== 'admin';
  const today = clock.isoDate;
  const nowMinutes = clock.now.getHours() * 60 + clock.now.getMinutes();
  const cutoffMinutes = timeToMinutes(db.settings.cutoff || '09:15');
  const isLate = nowMinutes > cutoffMinutes;
  const isLocked = clock.status === 'closed';

  // Helper to resolve current user's attendance mark today
  const getPersonAttMark = (role: ActiveSession['role'], staffId: string, roleId?: string): AttendanceStatus | undefined => {
    const day = db.att[today];
    if (!day) return undefined;
    if (role === 'teacher') return day.teachers?.[staffId];
    if (role === 'driver') return day.drivers?.[staffId];
    if (role === 'custom' && roleId) return day.custom?.[roleId]?.[staffId];
    return undefined;
  };

  const handleMarkSelf = (targetSession: Extract<ActiveSession, { staffId: string }>) => {
    if (clock.isSunday) {
      onToast('Today is Sunday Holiday — attendance is off');
      return;
    }
    const status: AttendanceStatus = isLate ? 'H' : 'P';
    const timeStr = clock.now.toTimeString().slice(0, 5);
    onUpdateDB((draft) => {
      const current: DayAttendance = draft.att[today] || {
        students: {},
        teachers: {},
        drivers: {},
        custom: {},
      };
      let nextDay: DayAttendance = current;
      if (targetSession.role === 'teacher') {
        nextDay = {
          ...current,
          teachers: { ...(current.teachers || {}), [targetSession.staffId]: status },
        };
      } else if (targetSession.role === 'driver') {
        nextDay = {
          ...current,
          drivers: { ...(current.drivers || {}), [targetSession.staffId]: status },
        };
      } else {
        const rid = targetSession.roleId;
        nextDay = {
          ...current,
          custom: {
            ...(current.custom || {}),
            [rid]: { ...(current.custom?.[rid] || {}), [targetSession.staffId]: status },
          },
        };
      }
      return {
        ...draft,
        att: { ...draft.att, [today]: nextDay },
        stamps: {
          ...draft.stamps,
          [today]: {
            ...(draft.stamps[today] || {}),
            [targetSession.staffId]: { at: timeStr, late: isLate, by: 'self' },
          },
        },
      };
    });
    playSuccessChime();
    setPopupDismissedForSession(true);
    onToast(
      status === 'H'
        ? `Marked Half Day at ${timeStr} (after cutoff ${db.settings.cutoff})`
        : `Marked Present at ${timeStr} — synced live!`
    );
  };

  // ============== NOT LOGGED IN: DYNAMIC CLASSROOM DOORS ==============
  if (!isStaffLoggedIn) {
    const activeRoleMeta: StaffRole | undefined =
      selectedDoor && selectedDoor !== 'teacher' && selectedDoor !== 'driver'
        ? db.staffRoles.find((r) => r.id === selectedDoor)
        : undefined;

    const peopleInDoor = !selectedDoor
      ? []
      : selectedDoor === 'teacher'
      ? db.teachers.filter((t) => t.active !== false).map((t) => ({ id: t.id, name: t.name, sub: t.subject || 'Teacher', isNew: t.isNew }))
      : selectedDoor === 'driver'
      ? db.drivers.filter((d) => d.active !== false).map((d) => ({ id: d.id, name: d.name, sub: d.route || d.vehicle || 'Driver', isNew: d.isNew }))
      : db.customStaff
          .filter((m) => m.roleId === selectedDoor && m.active !== false)
          .map((m) => ({ id: m.id, name: m.name, sub: m.duty || m.shift || activeRoleMeta?.name || 'Staff', isNew: m.isNew }));

    const handleStaffSignIn = (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError('');
      const target = peopleInDoor.find((p) => p.id === selectedPersonId) || peopleInDoor[0];
      if (!target) {
        setLoginError('Select your name first (or register as new staff below).');
        return;
      }
      const cred = db.auth.staff[target.id];
      const pinClean = pinInput.trim();
      if (cred && cred.pin && pinClean !== cred.pin) {
        setLoginError('Incorrect PIN. Please check with the Principal.');
        return;
      }
      if (selectedDoor === 'teacher') {
        onLogin({ role: 'teacher', id: cred?.id || target.name.toUpperCase(), staffId: target.id, name: target.name }, remember);
      } else if (selectedDoor === 'driver') {
        onLogin({ role: 'driver', id: cred?.id || target.name.toUpperCase(), staffId: target.id, name: target.name }, remember);
      } else if (selectedDoor && activeRoleMeta) {
        onLogin(
          {
            role: 'custom',
            roleId: activeRoleMeta.id,
            roleName: activeRoleMeta.name,
            id: cred?.id || target.name.toUpperCase(),
            staffId: target.id,
            name: target.name,
          },
          remember
        );
      }
      playSuccessChime();
    };

    const handleNewStaffRegister = (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError('');
      const nameClean = regName.trim();
      const pinClean = regPin.trim();
      if (nameClean.length < 2) {
        setLoginError('Enter your full name.');
        return;
      }
      if (pinClean.length < 4) {
        setLoginError('Create a 4-digit PIN.');
        return;
      }
      const loginId = nameClean.split(' ')[0].toUpperCase();

      if (selectedDoor === 'teacher') {
        const id = uid('te');
        onUpdateDB((draft) => ({
          ...draft,
          teachers: [
            ...draft.teachers,
            { id, name: nameClean, subject: regExtra.trim() || 'General', classes: '', phone: regPhone.trim(), qualification: '', active: true, isNew: true },
          ],
          auth: {
            ...draft.auth,
            staff: { ...draft.auth.staff, [id]: { id: loginId, pin: pinClean, roleKey: 'teacher', primaryClass: '5' } },
          },
        }));
        onLogin({ role: 'teacher', id: loginId, staffId: id, name: nameClean }, remember);
      } else if (selectedDoor === 'driver') {
        const id = uid('dr');
        onUpdateDB((draft) => ({
          ...draft,
          drivers: [
            ...draft.drivers,
            { id, name: nameClean, phone: regPhone.trim(), route: regExtra.trim(), vehicle: '', active: true, isNew: true },
          ],
          auth: {
            ...draft.auth,
            staff: { ...draft.auth.staff, [id]: { id: loginId, pin: pinClean, roleKey: 'driver' } },
          },
        }));
        onLogin({ role: 'driver', id: loginId, staffId: id, name: nameClean }, remember);
      } else if (selectedDoor && activeRoleMeta) {
        const id = uid('cs');
        onUpdateDB((draft) => ({
          ...draft,
          customStaff: [
            ...draft.customStaff,
            { id, roleId: activeRoleMeta.id, name: nameClean, phone: regPhone.trim(), duty: regExtra.trim(), active: true, isNew: true },
          ],
          auth: {
            ...draft.auth,
            staff: { ...draft.auth.staff, [id]: { id: loginId, pin: pinClean, roleKey: activeRoleMeta.id } },
          },
        }));
        onLogin(
          { role: 'custom', roleId: activeRoleMeta.id, roleName: activeRoleMeta.name, id: loginId, staffId: id, name: nameClean },
          remember
        );
      }
      playSuccessChime();
      onToast(`Welcome ${nameClean}! Registered live to Firebase.`);
    };

    return (
      <div className="mx-auto max-w-5xl px-4 pt-5 pb-16 space-y-6 animate-fade-up">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (selectedDoor ? setSelectedDoor(null) : onHome())}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
              onDark ? 'night-glass text-white' : 'glass-strong text-[#072754] hover:bg-amber-50'
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            {selectedDoor ? 'All Staff Doors' : 'Back to Campus Home'}
          </button>
        </div>

        {!selectedDoor ? (
          <>
            <div className="text-center max-w-xl mx-auto">
              <p className={`text-xs font-bold uppercase tracking-[0.22em] ${onDark ? 'text-amber-300' : 'text-amber-700'}`}>
                Staff Classroom Wing
              </p>
              <h1 className={`mt-1 font-display text-2xl sm:text-3xl font-bold ${onDark ? 'text-white' : 'text-[#072754]'}`}>
                Choose Your Classroom Door
              </h1>
              <p className={`mt-1 text-xs sm:text-sm ${onDark ? 'text-blue-200/85' : 'text-slate-600'}`}>
                Every role added by the Principal automatically gets a door here.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <ClassroomDoor
                roomCode="Staff Room"
                label="Teachers"
                subtitle={`${db.teachers.filter((t) => t.active !== false).length} registered · Diary, Attendance & Syllabus`}
                accentColor="#072754"
                icon={<GraduationCap className="h-5 w-5 text-[#072754]" />}
                onEnter={() => {
                  setSelectedDoor('teacher');
                  setIsNewMode(false);
                  setLoginError('');
                  setPinInput('');
                  setSelectedPersonId(db.teachers[0]?.id || '');
                }}
                night={onDark}
                compact
              />
              <ClassroomDoor
                roomCode="Transport Wing"
                label="Drivers"
                subtitle={`${db.drivers.filter((d) => d.active !== false).length} registered · Attendance & Vehicle`}
                accentColor="#d97706"
                icon={<Bus className="h-5 w-5 text-amber-700" />}
                onEnter={() => {
                  setSelectedDoor('driver');
                  setIsNewMode(false);
                  setLoginError('');
                  setPinInput('');
                  setSelectedPersonId(db.drivers[0]?.id || '');
                }}
                night={onDark}
                compact
              />
              {db.staffRoles.map((role, idx) => {
                const count = db.customStaff.filter((m) => m.roleId === role.id && m.active !== false).length;
                return (
                  <ClassroomDoor
                    key={role.id}
                    roomCode={`Wing 0${idx + 3}`}
                    label={role.name}
                    subtitle={`${count} registered · ${role.canUploadDiary ? 'Attendance & Diary' : 'Self Attendance & Notices'}`}
                    accentColor={role.color}
                    icon={<Users className="h-5 w-5 text-[#072754]" />}
                    onEnter={() => {
                      setSelectedDoor(role.id);
                      setIsNewMode(false);
                      setLoginError('');
                      setPinInput('');
                      const first = db.customStaff.find((m) => m.roleId === role.id && m.active !== false);
                      setSelectedPersonId(first?.id || '');
                    }}
                    night={onDark}
                    compact
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div className="mx-auto max-w-md rounded-3xl glass-strong p-6 sm:p-7 text-[#072754] space-y-5 animate-scale-in">
            <div className="text-center">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[#072754] text-amber-300 flex items-center justify-center shadow-md mb-2">
                {selectedDoor === 'teacher' ? (
                  <GraduationCap className="h-6 w-6" />
                ) : selectedDoor === 'driver' ? (
                  <Bus className="h-6 w-6" />
                ) : (
                  <Users className="h-6 w-6" />
                )}
              </div>
              <h2 className="font-display text-2xl font-bold">
                {selectedDoor === 'teacher'
                  ? 'Teachers Sign In'
                  : selectedDoor === 'driver'
                  ? 'Drivers Sign In'
                  : `${activeRoleMeta?.name || 'Staff'} Sign In`}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {isNewMode
                  ? 'Register yourself once — synced live to Admin & all devices.'
                  : 'Select your name and enter your PIN.'}
              </p>
            </div>

            {!isNewMode ? (
              <form onSubmit={handleStaffSignIn} className="space-y-3.5">
                {peopleInDoor.length === 0 ? (
                  <EmptyState
                    title="No staff added here yet"
                    description='Ask the Principal to add you, or tap "New Staff?" at the bottom to register.'
                  />
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Select Name</label>
                      <select
                        value={selectedPersonId}
                        onChange={(e) => setSelectedPersonId(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium"
                      >
                        {peopleInDoor.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} {p.sub ? `(${p.sub})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">4-Digit PIN</label>
                      <input
                        type="password"
                        inputMode="numeric"
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Enter PIN"
                        className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tracking-widest"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                        className="h-4 w-4 accent-[#072754]"
                      />
                      Keep me signed in on this device
                    </label>
                  </>
                )}

                {loginError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                    {loginError}
                  </div>
                )}

                {peopleInDoor.length > 0 && (
                  <button
                    type="submit"
                    className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-bold cursor-pointer"
                  >
                    Enter Classroom →
                  </button>
                )}
              </form>
            ) : (
              <form onSubmit={handleNewStaffRegister} className="space-y-3">
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Full name"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
                <input
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="Phone number"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono"
                />
                <input
                  value={regExtra}
                  onChange={(e) => setRegExtra(e.target.value)}
                  placeholder={
                    selectedDoor === 'teacher'
                      ? 'Subject (e.g. Hindi, Math)'
                      : selectedDoor === 'driver'
                      ? 'Route (e.g. Bisawar)'
                      : 'Duty / area'
                  }
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm"
                />
                <input
                  required
                  type="password"
                  inputMode="numeric"
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value)}
                  placeholder="Create 4-digit PIN"
                  className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tracking-widest"
                />
                {loginError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700">
                    {loginError}
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#072754] text-sm font-extrabold cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="h-4 w-4" /> Register &amp; Enter
                </button>
              </form>
            )}

            {/* Subtle, low-profile New vs Existing toggle at the BOTTOM */}
            <div className="pt-3 border-t border-slate-200/70 text-center">
              <button
                type="button"
                onClick={() => {
                  setIsNewMode((m) => !m);
                  setLoginError('');
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-[#072754] underline underline-offset-4 cursor-pointer"
              >
                {isNewMode
                  ? 'Already registered? Sign in as existing staff'
                  : 'New staff joining? Register here'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============== LOGGED IN: STAFF WORKSPACE ==============
  const roleId = session.role === 'custom' ? session.roleId : undefined;
  const customRoleMeta = roleId ? db.staffRoles.find((r) => r.id === roleId) : undefined;
  const canMarkStudents = session.role === 'teacher' || Boolean(customRoleMeta?.canMarkStudents);
  const canUploadDiary = session.role === 'teacher' || Boolean(customRoleMeta?.canUploadDiary);
  const canSyllabus = session.role === 'teacher';
  const myMark = getPersonAttMark(session.role, session.staffId, roleId);
  const myStamp = db.stamps[today]?.[session.staffId];
  const primaryClass = db.auth.staff[session.staffId]?.primaryClass || '5';
  const registerRoleKey =
    session.role === 'teacher' ? 'teachers' : session.role === 'driver' ? 'drivers' : roleId || 'custom';

  // Teacher first-login-per-day blurred attendance popup
  const showTeacherAttendancePopup =
    session.role === 'teacher' &&
    !clock.isSunday &&
    !myMark &&
    !popupDismissedForSession;

  const navTabs: Array<{ id: string; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'My Day', icon: Home },
    ...(canMarkStudents ? [{ id: 'students', label: 'Students Att.', icon: ClipboardCheck }] : []),
    ...(canUploadDiary ? [{ id: 'diary', label: 'Class Diary', icon: BookImage }] : []),
    ...(canSyllabus ? [{ id: 'syllabus', label: 'Syllabus', icon: BookOpen }] : []),
    ...(session.role === 'driver' ? [{ id: 'vehicle', label: 'My Vehicle', icon: Bus }] : []),
    { id: 'leave', label: 'Apply Leave', icon: CalendarOff },
    { id: 'register', label: 'My Register', icon: CalendarCheck2 },
    { id: 'notices', label: 'Notices', icon: Megaphone },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'pin', label: 'Change PIN', icon: KeyRound },
  ];

  const myVehicle =
    session.role === 'driver' ? db.vehicles.find((v) => v.driverId === session.staffId) : undefined;

  const toggleStudentAtt = (studentId: string, st: AttendanceStatus) => {
    onUpdateDB((draft) => {
      const current = draft.att[today] || { students: {}, teachers: {}, drivers: {}, custom: {} };
      return {
        ...draft,
        att: {
          ...draft.att,
          [today]: {
            ...current,
            students: { ...(current.students || {}), [studentId]: st },
          },
        },
      };
    });
  };

  const applyLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (leaveTo < leaveFrom) {
      onToast('End date cannot be before start date');
      return;
    }
    const overlap = db.leaves.some(
      (lv) => lv.teacherId === session.staffId && leaveFrom <= lv.to && leaveTo >= lv.from
    );
    if (overlap) {
      onToast('You already applied leave for overlapping date(s)');
      return;
    }
    onUpdateDB((draft) => ({
      ...draft,
      leaves: [
        {
          id: uid('lv'),
          teacherId: session.staffId,
          roleKey: session.role,
          from: leaveFrom,
          to: leaveTo,
          reason: leaveReason.trim() || 'Personal leave',
          approved: false,
          appliedAt: new Date().toISOString(),
        },
        ...draft.leaves,
      ],
    }));
    setLeaveReason('');
    onToast('Leave application sent to Principal');
  };

  const handleBulkSyllabus = (subId: string) => {
    const raw = bulkText[subId] || '';
    const parsed = parseChaptersText(raw);
    if (parsed.length === 0) {
      onToast('Paste chapter lines first (one per line)');
      return;
    }
    onUpdateDB((draft) => {
      const list = ensureClassSubjects(draft, sylCls).map((sub) => {
        if (sub.id !== subId) return sub;
        return {
          ...sub,
          updatedBy: session.name,
          chapters: [
            ...sub.chapters,
            ...parsed.map((name) => ({
              id: uid('ch'),
              name,
              done: false,
              status: 'pending' as const,
            })),
          ],
        };
      });
      return { ...draft, syl: { ...draft.syl, [sylCls]: list } };
    });
    setBulkText((p) => ({ ...p, [subId]: '' }));
    onToast(`Added ${parsed.length} chapters — synced live to Admin!`);
  };

  const roleBadgeText =
    session.role === 'teacher'
      ? 'Teacher'
      : session.role === 'driver'
      ? 'Driver'
      : session.roleName;

  return (
    <div className="mx-auto max-w-5xl px-3.5 pt-4 pb-20 sm:px-6 space-y-5 animate-fade-up">
      {/* Blurred-Backdrop Square Attendance Popup for Teachers (first login each day until marked!) */}
      {showTeacherAttendancePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#041938]/55 backdrop-blur-md">
          <div className="relative w-full max-w-[330px] aspect-square rounded-[32px] glass-strong p-6 flex flex-col items-center justify-between text-center shadow-2xl border-2 border-amber-300/70 animate-scale-in">
            <button
              type="button"
              onClick={() => setPopupDismissedForSession(true)}
              aria-label="Dismiss attendance prompt for now"
              className="absolute top-3.5 right-3.5 h-8 w-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mt-2 h-14 w-14 rounded-2xl bg-gradient-to-br from-[#072754] to-[#1d4ed8] text-amber-300 flex items-center justify-center shadow-lg">
              <ShieldCheck className="h-7 w-7" />
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-600">
                Daily Check-In
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-[#072754]">
                Mark Your Attendance
              </h2>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                {isLate
                  ? `It is past ${db.settings.cutoff}. Marking now records Half Day (H).`
                  : `Welcome ${session.name}! Tap below to mark Present (P) for ${fmtDate(today)}.`}
              </p>
            </div>

            <div className="w-full space-y-2">
              <button
                type="button"
                onClick={() => handleMarkSelf(session)}
                className="w-full h-12 rounded-2xl bg-gradient-to-r from-[#072754] via-[#1d4ed8] to-[#072754] text-white text-sm font-extrabold shadow-lg hover:brightness-110 transition-all cursor-pointer"
              >
                {isLate ? 'Mark Half Day (H)' : 'Mark Present (P)'}
              </button>
              <button
                type="button"
                onClick={() => setPopupDismissedForSession(true)}
                className="w-full py-1.5 text-xs font-semibold text-slate-500 hover:text-[#072754] cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Top Greeting Card */}
      <div className="rounded-3xl glass-navy p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-amber-400/20 border border-amber-300/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-amber-200">
            {roleBadgeText} Portal
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold">{session.name}</h1>
          <p className="text-xs text-blue-100/80">
            {myMark
              ? `Today: ${myMark === 'P' ? 'Present' : myMark === 'H' ? 'Half Day' : 'Absent'}${myStamp ? ` at ${myStamp.at}` : ''}`
              : clock.isSunday
              ? 'Sunday Holiday'
              : 'Attendance not marked yet today'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onHome}
            className="h-9 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-rose-500/80 hover:bg-rose-600 text-xs font-semibold text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>
      </div>

      {/* Horizontal Glass Pill Nav */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {navTabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[#072754] text-amber-300 shadow-md'
                  : 'glass-strong text-[#072754] hover:bg-amber-50'
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <BilingualBanner seedKey={`user-${session.staffId}`} />

      {/* HOME / SELF ATTENDANCE TAB */}
      {tab === 'home' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl glass-strong p-6 space-y-4">
            <h2 className="text-base font-bold text-[#072754]">Today’s Attendance</h2>
            {myMark ? (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Check className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-emerald-900">
                    Marked {myMark === 'P' ? 'Present (P)' : myMark === 'H' ? 'Half Day (H)' : 'Absent (A)'}
                  </div>
                  <div className="text-xs text-emerald-700">
                    {myStamp ? `Recorded at ${myStamp.at}` : fmtDate(today)} · Synced live to Principal
                  </div>
                </div>
              </div>
            ) : clock.isSunday ? (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-xs font-semibold text-amber-800">
                Sunday is a Holiday — no attendance required today!
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  {isLocked
                    ? `Note: School closing time (${db.settings.lock}) has passed.`
                    : isLate
                    ? `Past late cutoff (${db.settings.cutoff}) — marking now counts as Half Day (H).`
                    : `Tap below to mark Present (P) for ${fmtDate(today)}.`}
                </p>
                <button
                  type="button"
                  onClick={() => handleMarkSelf(session)}
                  className="w-full h-12 rounded-2xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-bold cursor-pointer"
                >
                  {isLate ? 'Mark Half Day (H)' : 'Mark Present (P)'}
                </button>
              </div>
            )}
          </div>

          <div className="rounded-3xl glass-strong p-6 space-y-3">
            <h2 className="text-base font-bold text-[#072754]">Quick Shortcuts</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {canMarkStudents && (
                <button type="button" onClick={() => setTab('students')} className="magnetic-card rounded-2xl bg-blue-50/80 border border-blue-200 p-4 text-left cursor-pointer">
                  <ClipboardCheck className="h-5 w-5 text-[#1d4ed8]" />
                  <div className="mt-2 text-xs font-bold text-[#072754]">Student Att.</div>
                </button>
              )}
              {canUploadDiary && (
                <button type="button" onClick={() => setTab('diary')} className="magnetic-card rounded-2xl bg-amber-50/90 border border-amber-300 p-4 text-left cursor-pointer">
                  <BookImage className="h-5 w-5 text-amber-700" />
                  <div className="mt-2 text-xs font-bold text-[#072754]">Upload Diary</div>
                </button>
              )}
              <button type="button" onClick={() => setTab('register')} className="magnetic-card rounded-2xl bg-emerald-50/80 border border-emerald-200 p-4 text-left cursor-pointer">
                <CalendarCheck2 className="h-5 w-5 text-emerald-700" />
                <div className="mt-2 text-xs font-bold text-[#072754]">My Register</div>
              </button>
              <button type="button" onClick={() => setTab('notices')} className="magnetic-card rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left cursor-pointer">
                <Megaphone className="h-5 w-5 text-[#072754]" />
                <div className="mt-2 text-xs font-bold text-[#072754]">Notices ({db.notices.length})</div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT ATTENDANCE (Teachers + permitted roles) */}
      {tab === 'students' && canMarkStudents && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-[#072754]">Student Attendance · {fmtDate(today)}</h2>
            <select
              value={attClass}
              onChange={(e) => setAttClass(e.target.value)}
              className="h-10 rounded-xl glass-strong px-3 text-xs font-bold text-[#072754]"
            >
              {CLASSES.map((c) => <option key={c} value={c}>{clsLabel(c)}</option>)}
            </select>
          </div>

          <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
            {db.students.filter((s) => s.cls === attClass).length === 0 ? (
              <div className="p-6">
                <EmptyState title={`No students in ${clsLabel(attClass)}`} description="Admin can add students from the Principal Office." />
              </div>
            ) : (
              db.students
                .filter((s) => s.cls === attClass)
                .map((st) => {
                  const cur = db.att[today]?.students?.[st.id];
                  return (
                    <div key={st.id} className="px-4 py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[#072754]">{st.name}</div>
                        <div className="text-xs text-slate-500">{st.guardian || 'Student'}</div>
                      </div>
                      <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                        {(['P', 'H', 'A'] as const).map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => toggleStudentAtt(st.id, code)}
                            className={`w-10 h-8 rounded-lg text-xs font-bold cursor-pointer ${
                              cur === code
                                ? code === 'P'
                                  ? 'bg-emerald-600 text-white'
                                  : code === 'H'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'text-slate-600 hover:bg-white'
                            }`}
                          >
                            {code}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
            )}
          </div>
        </div>
      )}

      {/* DIARY (Teachers + permitted roles — live RTDB!) */}
      {tab === 'diary' && canUploadDiary && (
        <DiaryView
          db={db}
          onUpdateDB={onUpdateDB}
          onToast={onToast}
          primaryClass={primaryClass}
          initialDate={today}
          title="Upload Class Diary"
          uploadedBy={session.name}
        />
      )}

      {/* SYLLABUS (Teachers only — with bulk paste parser!) */}
      {tab === 'syllabus' && canSyllabus && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#072754]">Syllabus Tracker</h2>
              <p className="text-xs text-slate-600">Paste book index lines to bulk-add chapters — synced live to Admin.</p>
            </div>
            <select value={sylCls} onChange={(e) => setSylCls(e.target.value)} className="h-10 rounded-xl glass-strong px-3 text-xs font-bold text-[#072754]">
              {CLASSES.map((c) => <option key={c} value={c}>{clsLabel(c)}</option>)}
            </select>
          </div>
          {ensureClassSubjects(db, sylCls).map((sub) => (
            <div key={sub.id} className="rounded-3xl glass-strong p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#072754]">{sub.name}</h3>
                <span className="text-xs text-slate-500">{sub.chapters.length} chapters</span>
              </div>
              <div className="divide-y divide-slate-200/70">
                {sub.chapters.map((ch) => (
                  <div key={ch.id} className="py-2 flex flex-wrap items-center gap-2 text-xs">
                    <input
                      value={ch.name}
                      onChange={(e) =>
                        onUpdateDB((draft) => ({
                          ...draft,
                          syl: {
                            ...draft.syl,
                            [sylCls]: ensureClassSubjects(draft, sylCls).map((s) =>
                              s.id === sub.id
                                ? {
                                    ...s,
                                    chapters: s.chapters.map((c) =>
                                      c.id === ch.id ? { ...c, name: e.target.value } : c
                                    ),
                                  }
                                : s
                            ),
                          },
                        }))
                      }
                      className="flex-1 min-w-[140px] bg-transparent font-medium text-[#072754] focus:outline-none focus:bg-white rounded px-1"
                    />
                    <select
                      value={ch.status || (ch.done ? 'done' : 'pending')}
                      onChange={(e) => {
                        const st = e.target.value as ChapterStatus;
                        onUpdateDB((draft) => ({
                          ...draft,
                          syl: {
                            ...draft.syl,
                            [sylCls]: ensureClassSubjects(draft, sylCls).map((s) =>
                              s.id === sub.id
                                ? {
                                    ...s,
                                    chapters: s.chapters.map((c) =>
                                      c.id === ch.id ? { ...c, status: st, done: st === 'done' } : c
                                    ),
                                  }
                                : s
                            ),
                          },
                        }));
                      }}
                      className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-[11px] font-semibold"
                    >
                      <option value="pending">Pending</option>
                      <option value="ongoing">Ongoing</option>
                      <option value="done">Done</option>
                    </select>
                    <select
                      value={ch.examTag || ''}
                      onChange={(e) => {
                        const tag = e.target.value as ExamKey | '';
                        onUpdateDB((draft) => ({
                          ...draft,
                          syl: {
                            ...draft.syl,
                            [sylCls]: ensureClassSubjects(draft, sylCls).map((s) =>
                              s.id === sub.id
                                ? {
                                    ...s,
                                    chapters: s.chapters.map((c) =>
                                      c.id === ch.id ? { ...c, examTag: tag } : c
                                    ),
                                  }
                                : s
                            ),
                          },
                        }));
                      }}
                      className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-[11px]"
                    >
                      <option value="">Exam</option>
                      <option value="fa1">FA1</option>
                      <option value="fa2">FA2</option>
                      <option value="half">Half</option>
                      <option value="fa3">FA3</option>
                      <option value="fa4">FA4</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                ))}
              </div>
              <div className="pt-2 space-y-2">
                <textarea
                  rows={2}
                  value={bulkText[sub.id] || ''}
                  onChange={(e) => setBulkText((p) => ({ ...p, [sub.id]: e.target.value }))}
                  placeholder={`Paste ${sub.name} chapters (one per line)...`}
                  className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => handleBulkSyllabus(sub.id)}
                  className="h-8 px-3.5 rounded-lg bg-[#072754] text-white text-xs font-semibold cursor-pointer"
                >
                  Add Chapters
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VEHICLE (Drivers only) */}
      {tab === 'vehicle' && session.role === 'driver' && (
        <div className="rounded-3xl glass-strong p-6 space-y-2">
          <h2 className="font-display text-xl font-bold text-[#072754]">My Vehicle</h2>
          {myVehicle ? (
            <div className="text-sm text-slate-700 space-y-1">
              <p>Bus / Van No: <strong className="text-[#072754]">{myVehicle.bus}</strong></p>
              <p>Route: <strong>{myVehicle.route || '—'}</strong></p>
              <p>Students Assigned: <strong className="tabular-nums">{myVehicle.children}</strong></p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">No vehicle assigned yet by the Principal.</p>
          )}
        </div>
      )}

      {/* LEAVE */}
      {tab === 'leave' && (
        <div className="space-y-4">
          <form onSubmit={applyLeave} className="rounded-3xl glass-strong p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">From</label>
              <input type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">To</label>
              <input type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
              <input value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)} placeholder="Reason" className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
            </div>
            <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer">
              Apply Leave
            </button>
          </form>

          <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
            {db.leaves.filter((l) => l.teacherId === session.staffId).length === 0 ? (
              <div className="p-6"><EmptyState title="No leaves applied" description="Your leave applications appear here." /></div>
            ) : (
              db.leaves
                .filter((l) => l.teacherId === session.staffId)
                .map((lv) => (
                  <div key={lv.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-[#072754] tabular-nums">{fmtDate(lv.from)} {lv.to !== lv.from ? `→ ${fmtDate(lv.to)}` : ''}</div>
                      <div className="text-slate-600">{lv.reason}</div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full font-bold ${lv.approved ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                      {lv.approved ? 'Approved' : 'Pending'}
                    </span>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* MY REGISTER */}
      {tab === 'register' && (
        <div className="rounded-3xl glass-strong p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-display text-lg font-bold text-[#072754]">My Monthly Attendance</h2>
            <MonthStepper month={regMonth} onChange={setRegMonth} />
          </div>
          <MonthRegisterGrid
            month={regMonth}
            role={registerRoleKey}
            personId={session.staffId}
            att={db.att}
            holidays={db.holidays}
            leaves={db.leaves}
            todayIso={today}
          />
        </div>
      )}

      {/* NOTICES */}
      {tab === 'notices' && (
        <div className="space-y-3">
          {db.notices.length === 0 ? (
            <EmptyState title="No notices right now" description="Principal announcements will appear here live." />
          ) : (
            db.notices.map((n) => (
              <div key={n.id} className="rounded-2xl glass-strong p-4">
                <div className="text-sm font-bold text-[#072754]">{n.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 capitalize">{fmtDate(n.date)} · {n.kind || 'general'}</div>
                {n.body && <p className="mt-2 text-xs text-slate-700 leading-relaxed">{n.body}</p>}
              </div>
            ))
          )}
        </div>
      )}

      {/* CALENDAR */}
      {tab === 'calendar' && (
        <div className="space-y-3">
          <h2 className="font-display text-xl font-bold text-[#072754]">Yearly Calendar</h2>
          {db.cal.length === 0 ? (
            <EmptyState title="Calendar is empty" description="School dates added by the Principal will appear here." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[...db.cal]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((ev) => (
                  <div key={ev.id} className="rounded-xl glass-strong px-3.5 py-2.5">
                    <div className="text-xs font-bold text-[#072754]">{ev.name}</div>
                    <div className="text-[11px] text-slate-600 tabular-nums capitalize">{fmtDate(ev.date)} · {ev.type}</div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {/* CHANGE PIN */}
      {tab === 'pin' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newPin.trim().length < 4) {
              onToast('PIN must be at least 4 digits');
              return;
            }
            onUpdateDB((draft) => ({
              ...draft,
              auth: {
                ...draft.auth,
                staff: {
                  ...draft.auth.staff,
                  [session.staffId]: {
                    ...(draft.auth.staff[session.staffId] || { id: session.id, pin: newPin.trim() }),
                    pin: newPin.trim(),
                  },
                },
              },
            }));
            setNewPin('');
            onToast('PIN updated live on Firebase!');
          }}
          className="max-w-sm rounded-3xl glass-strong p-6 space-y-3"
        >
          <h2 className="font-display text-lg font-bold text-[#072754]">Change Login PIN</h2>
          <input
            required
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="New 4+ digit PIN"
            className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono tracking-widest"
          />
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-bold cursor-pointer">
            Update PIN
          </button>
        </form>
      )}
    </div>
  );
}
