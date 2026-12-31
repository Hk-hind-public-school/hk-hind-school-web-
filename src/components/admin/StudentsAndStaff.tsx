import { useState } from 'react';
import {
  KeyRound,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { ROLE_COLORS } from '../../data/seed';
import type {
  CustomStaffMember,
  Driver,
  SchoolDB,
  StaffRole,
  Student,
  Teacher,
} from '../../types/school';
import {
  CLASSES,
  clsLabel,
  initials,
  inr,
  monthKey,
  uid,
  whatsappUrl,
} from '../../utils/date';
import { ConfirmDialog, EmptyState, ModalSheet } from '../ui';

export function StudentsView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [clsFilter, setClsFilter] = useState('ALL');
  const [editItem, setEditItem] = useState<Student | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [profile, setProfile] = useState<Student | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

  const [name, setName] = useState('');
  const [cls, setCls] = useState('5');
  const [guardian, setGuardian] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  const openAdd = () => {
    setEditItem(null);
    setName('');
    setCls('5');
    setGuardian('');
    setPhone('');
    setAddress('');
    setFormOpen(true);
  };

  const openEdit = (st: Student) => {
    setEditItem(st);
    setName(st.name);
    setCls(st.cls);
    setGuardian(st.guardian);
    setPhone(st.phone);
    setAddress(st.address);
    setFormOpen(true);
  };

  const saveStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const rec: Student = {
      id: editItem ? editItem.id : uid('st'),
      name: name.trim(),
      cls,
      guardian: guardian.trim(),
      phone: phone.trim(),
      address: address.trim(),
    };
    onUpdateDB((draft) => ({
      ...draft,
      students: editItem
        ? draft.students.map((s) => (s.id === editItem.id ? rec : s))
        : [rec, ...draft.students],
    }));
    setFormOpen(false);
    onToast(editItem ? 'Student updated' : 'Student added');
  };

  const filtered = db.students.filter((st) => {
    const matchCls = clsFilter === 'ALL' || st.cls === clsFilter;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      st.name.toLowerCase().includes(q) ||
      st.guardian.toLowerCase().includes(q) ||
      st.phone.includes(q);
    return matchCls && matchQ;
  });

  const curMonth = monthKey();
  const getStudentAttendancePct = (studentId: string) => {
    let total = 0;
    let present = 0;
    Object.entries(db.att).forEach(([iso, day]) => {
      if (!iso.startsWith(curMonth)) return;
      const m = day.students?.[studentId];
      if (!m) return;
      total++;
      if (m === 'P') present += 1;
      if (m === 'H') present += 0.5;
    });
    return total ? Math.round((present / total) * 100) : 0;
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            Students ({db.students.length})
          </h2>
          <p className="text-xs text-slate-600">Tap any student to view profile, attendance &amp; fees.</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Student
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search student, parent or phone..."
            className="w-full h-10 rounded-xl glass-strong pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]"
          />
        </div>
        <select
          value={clsFilter}
          onChange={(e) => setClsFilter(e.target.value)}
          className="h-10 rounded-xl glass-strong px-3 text-xs font-semibold text-[#072754]"
        >
          <option value="ALL">All Classes</option>
          {CLASSES.map((c) => (
            <option key={c} value={c}>
              {clsLabel(c)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={db.students.length === 0 ? 'No students added yet' : 'No students match'}
          description={
            db.students.length === 0
              ? 'Tap "Add Student" above to register students. Everything syncs live to Firebase.'
              : 'Try clearing search filters.'
          }
        />
      ) : (
        <div className="rounded-3xl glass-strong overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-3">Class</th>
                <th className="py-3 px-3 hidden sm:table-cell">Guardian</th>
                <th className="py-3 px-3 text-right">Attendance</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {filtered.map((st) => (
                <tr key={st.id} className="hover:bg-blue-50/40">
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => setProfile(st)}
                      className="font-semibold text-[#072754] hover:underline text-left cursor-pointer"
                    >
                      {st.name}
                    </button>
                    <div className="text-xs text-slate-500 sm:hidden">{st.guardian}</div>
                  </td>
                  <td className="py-3 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                    {clsLabel(st.cls)}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 hidden sm:table-cell">
                    {st.guardian} · <span className="font-mono tabular-nums">{st.phone}</span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-xs font-bold tabular-nums text-emerald-700">
                    {getStudentAttendancePct(st.id)}%
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEdit(st)}
                      aria-label="Edit student"
                      className="p-2 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#072754] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(st)}
                      aria-label="Delete student"
                      className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ModalSheet
        open={formOpen}
        title={editItem ? 'Edit Student' : 'Add Student'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={saveStudent} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Class</label>
              <select
                value={cls}
                onChange={(e) => setCls(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
              >
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {clsLabel(c)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Guardian Name</label>
              <input
                value={guardian}
                onChange={(e) => setGuardian(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-semibold cursor-pointer"
          >
            {editItem ? 'Save Changes' : 'Add Student'}
          </button>
        </form>
      </ModalSheet>

      <ModalSheet
        open={Boolean(profile)}
        title={profile?.name || ''}
        subtitle={profile ? `${clsLabel(profile.cls)} · Guardian: ${profile.guardian}` : ''}
        onClose={() => setProfile(null)}
      >
        {profile &&
          (() => {
            const feeRec = db.fees.find(
              (f) => f.student.toLowerCase() === profile.name.toLowerCase()
            );
            const paid = feeRec ? feeRec.pay.reduce((s, p) => s + p.amount, 0) : 0;
            const due = feeRec ? Math.max(0, feeRec.total - paid) : 0;
            const marks = db.marks.filter((m) => m.studentId === profile.id);
            return (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Attendance</div>
                    <div className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
                      {getStudentAttendancePct(profile.id)}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Fee Paid</div>
                    <div className="mt-1 text-lg font-bold text-slate-900 tabular-nums">{inr(paid)}</div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Fee Due</div>
                    <div className="mt-1 text-lg font-bold text-rose-700 tabular-nums">{inr(due)}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    Address: <strong className="text-slate-900">{profile.address || '—'}</strong>
                  </p>
                  <p>
                    Phone: <strong className="font-mono text-slate-900">{profile.phone || '—'}</strong>
                  </p>
                </div>
                {marks.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                      Marks
                    </h4>
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {marks.map((mk) => (
                        <div key={mk.id} className="px-3 py-2 flex justify-between text-xs">
                          <span>
                            {mk.exam.toUpperCase()} · {mk.subject}
                          </span>
                          <span className="font-mono font-bold tabular-nums">
                            {mk.obtained}/{mk.total}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {profile.phone && (
                  <a
                    href={whatsappUrl(
                      profile.phone,
                      `Hello ${profile.guardian}, greeting from H.K. Hind Public School regarding ${profile.name} (${clsLabel(profile.cls)}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <MessageCircle className="w-4 h-4" /> Message Guardian on WhatsApp
                  </a>
                )}
              </div>
            );
          })()}
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Student?"
        message={`Remove ${deleteTarget?.name} from the school list?`}
        confirmLabel="Delete"
        danger
        onConfirm={() => {
          if (!deleteTarget) return;
          onUpdateDB((draft) => ({
            ...draft,
            students: draft.students.filter((s) => s.id !== deleteTarget.id),
          }));
          onToast('Student removed');
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function TeachersView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [classes, setClasses] = useState('');
  const [phone, setPhone] = useState('');
  const [qualification, setQualification] = useState('');
  const [primaryClass, setPrimaryClass] = useState('5');
  const [isNew, setIsNew] = useState(false);
  const [loginId, setLoginId] = useState('');
  const [pin, setPin] = useState('');
  const [showNewSection, setShowNewSection] = useState(false);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setSubject('');
    setClasses('');
    setPhone('');
    setQualification('');
    setPrimaryClass('5');
    setIsNew(false);
    setLoginId('');
    setPin(String(Math.floor(1000 + Math.random() * 9000)));
    setFormOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditing(t);
    setName(t.name);
    setSubject(t.subject);
    setClasses(t.classes);
    setPhone(t.phone);
    setQualification(t.qualification);
    setPrimaryClass(db.auth.staff[t.id]?.primaryClass || '5');
    setIsNew(Boolean(t.isNew));
    setLoginId(db.auth.staff[t.id]?.id || t.name.split(' ')[0].toUpperCase());
    setPin(db.auth.staff[t.id]?.pin || '1234');
    setFormOpen(true);
  };

  const saveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const id = editing ? editing.id : uid('te');
    const rec: Teacher = {
      id,
      name: name.trim(),
      subject: subject.trim(),
      classes: classes.trim(),
      phone: phone.trim(),
      qualification: qualification.trim(),
      active: editing ? editing.active !== false : true,
      isNew,
      signatureDataUrl: editing?.signatureDataUrl,
    };
    const finalLoginId = (loginId.trim() || name.trim().split(' ')[0]).toUpperCase();
    const finalPin = pin.trim() || '1234';

    onUpdateDB((draft) => ({
      ...draft,
      teachers: editing
        ? draft.teachers.map((t) => (t.id === id ? rec : t))
        : [...draft.teachers, rec],
      auth: {
        ...draft.auth,
        staff: {
          ...draft.auth.staff,
          [id]: {
            ...(draft.auth.staff[id] || {}),
            id: finalLoginId,
            pin: finalPin,
            primaryClass,
            roleKey: 'teacher',
          },
        },
      },
    }));
    setFormOpen(false);
    onToast(editing ? 'Teacher updated' : 'Teacher added — now live in User Portal!');
  };

  const handleSignatureUpload = (teacherId: string, file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onUpdateDB((draft) => ({
        ...draft,
        teachers: draft.teachers.map((t) =>
          t.id === teacherId ? { ...t, signatureDataUrl: String(reader.result) } : t
        ),
      }));
      onToast('Signature saved');
    };
    reader.readAsDataURL(file);
  };

  const regularTeachers = db.teachers.filter((t) => !t.isNew);
  const newTeachers = db.teachers.filter((t) => Boolean(t.isNew));

  const renderCard = (t: Teacher) => {
    const cred = db.auth.staff[t.id];
    return (
      <div key={t.id} className="magnetic-card rounded-2xl glass-strong p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#072754] to-[#1d4ed8] text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-sm">
              {initials(t.name)}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#072754] truncate flex items-center gap-2">
                {t.name}
                {t.isNew && (
                  <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-bold">
                    New
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-600 truncate">
                {t.subject || 'Subject TBD'} · Classes {t.classes || '—'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openEdit(t)}
            className="p-2 rounded-lg text-slate-500 hover:bg-blue-50 cursor-pointer"
            aria-label="Edit teacher"
          >
            <Pencil className="w-4 h-4" />
          </button>
        </div>
        <div className="text-xs text-slate-600 grid grid-cols-1 gap-1.5 pt-2 border-t border-slate-200/70">
          <div>
            Phone: <strong className="font-mono text-[#072754]">{t.phone || '—'}</strong> · Primary Class:{' '}
            <strong className="text-[#072754]">{cred?.primaryClass ? clsLabel(cred.primaryClass) : '—'}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <KeyRound className="w-3.5 h-3.5 text-amber-600" />
            Login ID: <strong className="font-mono text-[#072754]">{cred?.id || '—'}</strong> · PIN:{' '}
            <strong className="font-mono text-[#072754]">{cred?.pin || '—'}</strong>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
          <label className="text-xs font-semibold text-[#1d4ed8] hover:underline cursor-pointer">
            {t.signatureDataUrl ? 'Replace Signature' : 'Upload Signature'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleSignatureUpload(t.id, e.target.files?.[0])}
            />
          </label>
          {t.signatureDataUrl && (
            <img src={t.signatureDataUrl} alt="Signature" className="h-7 object-contain" />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            Teachers ({db.teachers.length})
          </h2>
          <p className="text-xs text-slate-600">
            Regular teachers appear first. Every teacher gets a Login ID &amp; PIN for the User Portal.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add Teacher
        </button>
      </div>

      {db.teachers.length === 0 ? (
        <EmptyState
          title="No teachers added yet"
          description='Tap "Add Teacher" to add your faculty. They will automatically appear in the Teachers classroom door.'
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {regularTeachers.map(renderCard)}
          </div>

          {newTeachers.length > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowNewSection((s) => !s)}
                className="text-xs font-bold text-[#072754]/80 hover:text-[#072754] underline underline-offset-4 cursor-pointer"
              >
                {showNewSection ? 'Hide' : 'Show'} Newly Joined Teachers ({newTeachers.length})
              </button>
              {showNewSection && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {newTeachers.map(renderCard)}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ModalSheet
        open={formOpen}
        title={editing ? 'Edit Teacher' : 'Add Teacher'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={saveTeacher} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Subjects</label>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Classes</label>
              <input value={classes} onChange={(e) => setClasses(e.target.value)} placeholder="e.g. 3-8" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Qualification</label>
              <input value={qualification} onChange={(e) => setQualification(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Class (Diary ★)</label>
              <select value={primaryClass} onChange={(e) => setPrimaryClass(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white">
                {CLASSES.map((c) => <option key={c} value={c}>{clsLabel(c)}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Login ID</label>
              <input value={loginId} onChange={(e) => setLoginId(e.target.value.toUpperCase())} placeholder="Auto from name" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm uppercase font-mono" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">PIN</label>
              <input value={pin} onChange={(e) => setPin(e.target.value)} placeholder="4 digits" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm font-mono" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1 cursor-pointer">
            <input type="checkbox" checked={isNew} onChange={(e) => setIsNew(e.target.checked)} className="h-4 w-4 accent-[#072754]" />
            Mark as Newly Joined Teacher (kept separate from regular list)
          </label>
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-semibold cursor-pointer">
            {editing ? 'Save Changes' : 'Add Teacher & Create Login'}
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}

export function StaffView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState(ROLE_COLORS[2]);
  const [canMarkStudents, setCanMarkStudents] = useState(false);
  const [canUploadDiary, setCanUploadDiary] = useState(false);

  const [staffModal, setStaffModal] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string>('driver');
  const [sName, setSName] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sExtra1, setSExtra1] = useState('');
  const [sExtra2, setSExtra2] = useState('');
  const [sPin, setSPin] = useState('1234');
  const [purgeTarget, setPurgeTarget] = useState<{ kind: 'teacher' | 'driver' | 'custom'; id: string; name: string } | null>(null);

  const toggleActive = (kind: 'teacher' | 'driver' | 'custom', id: string) => {
    onUpdateDB((draft) => {
      if (kind === 'teacher') {
        return {
          ...draft,
          teachers: draft.teachers.map((t) =>
            t.id === id ? { ...t, active: t.active === false } : t
          ),
        };
      }
      if (kind === 'driver') {
        return {
          ...draft,
          drivers: draft.drivers.map((d) =>
            d.id === id ? { ...d, active: d.active === false } : d
          ),
        };
      }
      return {
        ...draft,
        customStaff: draft.customStaff.map((m) =>
          m.id === id ? { ...m, active: m.active === false } : m
        ),
      };
    });
  };

  const handleAddRole = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = roleName.trim();
    if (!trimmed) return;
    if (db.staffRoles.some((r) => r.name.toLowerCase() === trimmed.toLowerCase())) {
      onToast(`Role "${trimmed}" already exists`);
      return;
    }
    const role: StaffRole = {
      id: trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_') || uid('role'),
      name: trimmed,
      color: roleColor,
      canMarkStudents,
      canUploadDiary,
      createdAt: new Date().toISOString(),
    };
    onUpdateDB((draft) => ({ ...draft, staffRoles: [...draft.staffRoles, role] }));
    setRoleName('');
    setRoleModalOpen(false);
    setCanMarkStudents(false);
    setCanUploadDiary(false);
    onToast(`Role "${trimmed}" created — door added to User Portal!`);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim()) return;
    const loginId = sName.trim().split(' ')[0].toUpperCase();

    if (selectedRole === 'driver') {
      const id = uid('dr');
      const drv: Driver = {
        id,
        name: sName.trim(),
        phone: sPhone.trim(),
        route: sExtra1.trim(),
        vehicle: sExtra2.trim().toUpperCase(),
        active: true,
      };
      onUpdateDB((draft) => ({
        ...draft,
        drivers: [...draft.drivers, drv],
        auth: {
          ...draft.auth,
          staff: { ...draft.auth.staff, [id]: { id: loginId, pin: sPin.trim() || '1234', roleKey: 'driver' } },
        },
      }));
      onToast(`Driver ${drv.name} added — Login ID ${loginId}`);
    } else {
      const id = uid('cs');
      const member: CustomStaffMember = {
        id,
        roleId: selectedRole,
        name: sName.trim(),
        phone: sPhone.trim(),
        duty: sExtra1.trim(),
        shift: sExtra2.trim(),
        active: true,
      };
      onUpdateDB((draft) => ({
        ...draft,
        customStaff: [...draft.customStaff, member],
        auth: {
          ...draft.auth,
          staff: { ...draft.auth.staff, [id]: { id: loginId, pin: sPin.trim() || '1234', roleKey: selectedRole } },
        },
      }));
      const roleTitle = db.staffRoles.find((r) => r.id === selectedRole)?.name || 'Staff';
      onToast(`${roleTitle} ${member.name} added — Login ID ${loginId}`);
    }

    setStaffModal(false);
    setSName('');
    setSPhone('');
    setSExtra1('');
    setSExtra2('');
  };

  const rows: Array<{
    kind: 'teacher' | 'driver' | 'custom';
    id: string;
    name: string;
    roleLabel: string;
    meta: string;
    active: boolean;
  }> = [
    ...db.teachers.map((t) => ({
      kind: 'teacher' as const,
      id: t.id,
      name: t.name,
      roleLabel: 'Teacher',
      meta: t.subject || 'Faculty',
      active: t.active !== false,
    })),
    ...db.drivers.map((d) => ({
      kind: 'driver' as const,
      id: d.id,
      name: d.name,
      roleLabel: 'Driver',
      meta: d.route || d.vehicle || 'Transport',
      active: d.active !== false,
    })),
    ...db.customStaff.map((m) => ({
      kind: 'custom' as const,
      id: m.id,
      name: m.name,
      roleLabel: db.staffRoles.find((r) => r.id === m.roleId)?.name || 'Staff',
      meta: m.duty || m.shift || 'Campus Support',
      active: m.active !== false,
    })),
  ];

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            All Staff &amp; Dynamic Roles
          </h2>
          <p className="text-xs text-slate-600">
            Create any new role (e.g. Maid, Guard, Clerk) and it automatically appears everywhere.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setRoleModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#072754] text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Staff Role
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedRole('driver');
              setSPin(String(Math.floor(1000 + Math.random() * 9000)));
              setStaffModal(true);
            }}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Driver / Staff
          </button>
        </div>
      </div>

      {/* Custom Roles Pills */}
      {db.staffRoles.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {db.staffRoles.map((r) => (
            <div
              key={r.id}
              className="inline-flex items-center gap-2 rounded-2xl glass-strong px-3.5 py-2 text-xs font-bold text-[#072754]"
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: r.color }} />
              <span>{r.name}</span>
              <span className="text-[10px] font-medium text-slate-500">
                ({db.customStaff.filter((m) => m.roleId === r.id).length})
              </span>
              <button
                type="button"
                onClick={() => {
                  onUpdateDB((draft) => ({
                    ...draft,
                    staffRoles: draft.staffRoles.filter((x) => x.id !== r.id),
                    customStaff: draft.customStaff.filter((m) => m.roleId !== r.id),
                  }));
                  onToast(`Removed role "${r.name}"`);
                }}
                aria-label={`Remove ${r.name} role`}
                className="ml-1 text-slate-400 hover:text-rose-600 cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No staff members yet"
              description='Add Teachers, Drivers, or create a new role like "Maid" or "Guard" above.'
            />
          </div>
        ) : (
          rows.map((r) => {
            const cred = db.auth.staff[r.id];
            return (
              <div key={r.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div
                    className={`text-sm font-semibold ${
                      r.active ? 'text-[#072754]' : 'text-slate-400 line-through'
                    }`}
                  >
                    {r.name}
                  </div>
                  <div className="text-xs text-slate-600">
                    <span className="font-bold">{r.roleLabel}</span> · {r.meta} · ID:{' '}
                    <span className="font-mono font-semibold">{cred?.id || '—'}</span> · PIN:{' '}
                    <span className="font-mono font-semibold">{cred?.pin || '—'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleActive(r.kind, r.id)}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {r.active ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{r.active ? 'Deactivate' : 'Activate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPurgeTarget({ kind: r.kind, id: r.id, name: r.name })}
                    className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label="Remove permanently"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Driver / Custom Staff Modal */}
      <ModalSheet open={staffModal} title="Add Driver or Support Staff" onClose={() => setStaffModal(false)}>
        <form onSubmit={handleAddMember} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Staff Category</label>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white"
            >
              <option value="driver">Driver</option>
              {db.staffRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <input required value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Full name" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="Phone number" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm font-mono" />
          <input
            value={sExtra1}
            onChange={(e) => setSExtra1(e.target.value)}
            placeholder={selectedRole === 'driver' ? 'Route (e.g. Bisawar - Sadabad)' : 'Duty / Area (e.g. Primary Wing)'}
            className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              value={sExtra2}
              onChange={(e) => setSExtra2(e.target.value)}
              placeholder={selectedRole === 'driver' ? 'Vehicle no.' : 'Shift (e.g. Morning)'}
              className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm"
            />
            <input value={sPin} onChange={(e) => setSPin(e.target.value)} placeholder="Login PIN" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm font-mono" />
          </div>
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-semibold cursor-pointer">
            Save Staff Member
          </button>
        </form>
      </ModalSheet>

      {/* Add Custom Staff Role Modal */}
      <ModalSheet open={roleModalOpen} title="Create New Staff Role" onClose={() => setRoleModalOpen(false)} maxWidth="max-w-md">
        <form onSubmit={handleAddRole} className="space-y-4">
          <input required value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="e.g. Maid, Security Guard, Peon, Clerk" className="w-full h-11 rounded-xl border border-slate-300 px-3 text-sm" />
          <div className="flex flex-wrap gap-2">
            {ROLE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setRoleColor(c)}
                className={`h-8 w-8 rounded-full cursor-pointer ${roleColor === c ? 'ring-2 ring-offset-2 ring-[#072754]' : ''}`}
                style={{ background: c }}
                aria-label="Pick role color"
              />
            ))}
          </div>
          <div className="space-y-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={canMarkStudents} onChange={(e) => setCanMarkStudents(e.target.checked)} className="h-4 w-4 accent-[#072754]" />
              Allow marking student attendance
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={canUploadDiary} onChange={(e) => setCanUploadDiary(e.target.checked)} className="h-4 w-4 accent-[#072754]" />
              Allow uploading class diary
            </label>
          </div>
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-sm font-bold cursor-pointer">
            Create Role &amp; Classroom Door
          </button>
        </form>
      </ModalSheet>

      <ConfirmDialog
        open={Boolean(purgeTarget)}
        title="Permanently Remove Staff?"
        message={`Delete ${purgeTarget?.name} and their login credentials permanently?`}
        confirmLabel="Remove"
        danger
        onConfirm={() => {
          if (!purgeTarget) return;
          onUpdateDB((draft) => {
            const staffCopy = { ...draft.auth.staff };
            delete staffCopy[purgeTarget.id];
            return {
              ...draft,
              teachers:
                purgeTarget.kind === 'teacher'
                  ? draft.teachers.filter((t) => t.id !== purgeTarget.id)
                  : draft.teachers,
              drivers:
                purgeTarget.kind === 'driver'
                  ? draft.drivers.filter((d) => d.id !== purgeTarget.id)
                  : draft.drivers,
              customStaff:
                purgeTarget.kind === 'custom'
                  ? draft.customStaff.filter((m) => m.id !== purgeTarget.id)
                  : draft.customStaff,
              auth: { ...draft.auth, staff: staffCopy },
            };
          });
          onToast('Staff member removed');
        }}
        onCancel={() => setPurgeTarget(null)}
      />
    </div>
  );
}
