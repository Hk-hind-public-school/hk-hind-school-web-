import { useState } from 'react';
import { Check, Plus, Printer, Trash2 } from 'lucide-react';
import { ensureClassSubjects } from '../../services/storage';
import type { ExamKey, SchoolDB } from '../../types/school';
import {
  CLASSES,
  DAYS,
  EXAM_TABS,
  clsLabel,
  fmtDate,
  todayISO,
  uid,
} from '../../utils/date';
import { EmptyState, ModalSheet } from '../ui';

export function ExamsView({
  db,
  onUpdateDB,
  onToast,
  onPrint,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
  onPrint: (htmlTitle: string, rows: Array<{ label: string; value: string }>) => void;
}) {
  const [exam, setExam] = useState<ExamKey>('fa1');
  const [paperOpen, setPaperOpen] = useState(false);
  const [pCls, setPCls] = useState('5');
  const [pSub, setPSub] = useState('');
  const [pDate, setPDate] = useState(todayISO());
  const [pTime, setPTime] = useState('09:00');
  const [marksPaper, setMarksPaper] = useState<{ cls: string; subject: string } | null>(null);
  const [resultsCls, setResultsCls] = useState('5');

  const papers = db.exams[exam] || [];
  const pubKey = `${exam}|${resultsCls}`;
  const isPublished = Boolean(db.rpub[pubKey]);

  const addPaper = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pSub.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      exams: {
        ...draft.exams,
        [exam]: [
          ...(draft.exams[exam] || []),
          { id: uid('ex'), cls: pCls, subject: pSub.trim(), date: pDate, time: pTime },
        ],
      },
    }));
    setPaperOpen(false);
    setPSub('');
    onToast('Exam paper added');
  };

  const setMark = (studentId: string, subject: string, obtained: number, total = 100) => {
    onUpdateDB((draft) => {
      const existing = draft.marks.find(
        (m) => m.exam === exam && m.studentId === studentId && m.subject === subject
      );
      if (existing) {
        return {
          ...draft,
          marks: draft.marks.map((m) =>
            m.id === existing.id ? { ...m, obtained, total } : m
          ),
        };
      }
      return {
        ...draft,
        marks: [
          ...draft.marks,
          { id: uid('mk'), exam, studentId, subject, obtained, total },
        ],
      };
    });
  };

  const classStudents = db.students.filter((s) => s.cls === resultsCls);
  const classResultRows = classStudents
    .map((st) => {
      const ms = db.marks.filter((m) => m.exam === exam && m.studentId === st.id);
      const obtained = ms.reduce((a, b) => a + b.obtained, 0);
      const total = ms.reduce((a, b) => a + b.total, 0);
      const pct = total ? Math.round((obtained / total) * 100) : 0;
      return { st, obtained, total, pct, subjects: ms };
    })
    .sort((a, b) => b.pct - a.pct);

  return (
    <div className="space-y-5 anim-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Exams &amp; Report Cards</h2>
          <p className="text-xs text-slate-500">Schedule papers, enter marks, publish results, and print cards.</p>
        </div>
        <button
          type="button"
          onClick={() => setPaperOpen(true)}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#072754] hover:bg-[#041938] text-white text-xs font-semibold self-start"
        >
          <Plus className="w-4 h-4" /> Add Paper
        </button>
      </div>

      {/* Exam tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {EXAM_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setExam(t.key)}
            className={`h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
              exam === t.key
                ? 'bg-[#072754] border-[#072754] text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
        {papers.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No papers scheduled" description={`Add papers for ${exam.toUpperCase()}.`} />
          </div>
        ) : (
          papers.map((p) => (
            <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {clsLabel(p.cls)} · {p.subject}
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {fmtDate(p.date)} at {p.time}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMarksPaper({ cls: p.cls, subject: p.subject })}
                  className="h-9 px-3 rounded-xl bg-[#eef2f8] text-[#072754] text-xs font-semibold hover:bg-slate-200"
                >
                  Enter Marks
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDB((draft) => ({
                      ...draft,
                      exams: {
                        ...draft.exams,
                        [exam]: draft.exams[exam].filter((x) => x.id !== p.id),
                      },
                    }))
                  }
                  className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-red-600 hover:bg-red-50"
                  aria-label="Delete paper"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Results preview */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Class Results · {exam.toUpperCase()}</h3>
            <p className="text-xs text-slate-500">
              Status: {isPublished ? 'Published' : 'Draft'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={resultsCls}
              onChange={(e) => setResultsCls(e.target.value)}
              className="h-9 rounded-xl border border-slate-300 px-3 text-xs font-semibold bg-white"
            >
              {CLASSES.map((c) => (
                <option key={c} value={c}>
                  {clsLabel(c)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                onUpdateDB((draft) => ({
                  ...draft,
                  rpub: { ...draft.rpub, [pubKey]: !draft.rpub[pubKey] },
                }))
              }
              className={`h-9 px-3 rounded-xl text-xs font-semibold border ${
                isPublished
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              {isPublished ? 'Unpublish' : 'Publish'}
            </button>
          </div>
        </div>

        {classResultRows.length === 0 ? (
          <p className="text-xs text-slate-500">No students in {clsLabel(resultsCls)}.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {classResultRows.map((row, i) => (
              <div key={row.st.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <span className="font-mono text-xs text-slate-400 mr-2">#{i + 1}</span>
                  <span className="font-semibold text-slate-900">{row.st.name}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-700">
                    {row.obtained}/{row.total} ({row.pct}%)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onPrint(`Report Card — ${row.st.name} (${exam.toUpperCase()})`, [
                        { label: 'Student', value: row.st.name },
                        { label: 'Class', value: clsLabel(row.st.cls) },
                        { label: 'Exam', value: exam.toUpperCase() },
                        ...row.subjects.map((s) => ({
                          label: s.subject,
                          value: `${s.obtained} / ${s.total}`,
                        })),
                        { label: 'Total', value: `${row.obtained} / ${row.total} (${row.pct}%)` },
                      ])
                    }
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ModalSheet open={paperOpen} title="Add Exam Paper" onClose={() => setPaperOpen(false)}>
        <form onSubmit={addPaper} className="space-y-3">
          <select value={pCls} onChange={(e) => setPCls(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white">
            {CLASSES.map((c) => (
              <option key={c} value={c}>{clsLabel(c)}</option>
            ))}
          </select>
          <input required value={pSub} onChange={(e) => setPSub(e.target.value)} placeholder="Subject" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <input type="date" value={pDate} onChange={(e) => setPDate(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
            <input type="time" value={pTime} onChange={(e) => setPTime(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          </div>
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] text-white text-sm font-semibold">
            Save Paper
          </button>
        </form>
      </ModalSheet>

      <ModalSheet
        open={Boolean(marksPaper)}
        title={marksPaper ? `Enter Marks — ${clsLabel(marksPaper.cls)} ${marksPaper.subject}` : ''}
        onClose={() => setMarksPaper(null)}
      >
        {marksPaper && (
          <div className="space-y-3">
            {db.students
              .filter((s) => s.cls === marksPaper.cls)
              .map((st) => {
                const mk = db.marks.find(
                  (m) =>
                    m.exam === exam &&
                    m.studentId === st.id &&
                    m.subject === marksPaper.subject
                );
                return (
                  <div key={st.id} className="flex items-center justify-between gap-3 py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-900">{st.name}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={mk ? mk.obtained : ''}
                        onChange={(e) =>
                          setMark(st.id, marksPaper.subject, Number(e.target.value) || 0, 100)
                        }
                        placeholder="0"
                        className="w-20 h-9 rounded-lg border border-slate-300 px-2 text-right font-mono text-sm tabular-nums"
                      />
                      <span className="text-xs text-slate-400">/100</span>
                    </div>
                  </div>
                );
              })}
            <button
              type="button"
              onClick={() => {
                setMarksPaper(null);
                onToast('Marks saved');
              }}
              className="w-full h-10 rounded-xl bg-[#072754] text-white text-sm font-semibold"
            >
              Done
            </button>
          </div>
        )}
      </ModalSheet>
    </div>
  );
}

export function TimetableView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [cls, setCls] = useState('5');
  const [openAdd, setOpenAdd] = useState(false);
  const [day, setDay] = useState<(typeof DAYS)[number]>('Mon');
  const [period, setPeriod] = useState('1');
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState(db.teachers[0]?.name || '');

  const savePeriod = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      tt: [
        ...draft.tt,
        {
          id: uid('tt'),
          cls,
          day,
          period: Number(period) || 1,
          subject: subject.trim(),
          teacher: teacher.trim(),
        },
      ],
    }));
    setOpenAdd(false);
    setSubject('');
    onToast('Period added');
  };

  return (
    <div className="space-y-5 anim-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Time Table</h2>
          <p className="text-xs text-slate-500">Monday to Saturday period schedule by class.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={cls}
            onChange={(e) => setCls(e.target.value)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold"
          >
            {CLASSES.map((c) => (
              <option key={c} value={c}>{clsLabel(c)}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOpenAdd(true)}
            className="h-10 px-4 rounded-xl bg-[#072754] text-white text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Add Period
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {DAYS.map((d) => {
          const items = db.tt
            .filter((t) => t.cls === cls && t.day === d)
            .sort((a, b) => a.period - b.period);
          return (
            <div key={d} className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">{d}</span>
                <span className="text-[11px] text-slate-400 tabular-nums">{items.length} periods</span>
              </div>
              <div className="divide-y divide-slate-100">
                {items.length === 0 ? (
                  <p className="p-4 text-xs text-slate-400">No periods added.</p>
                ) : (
                  items.map((p) => (
                    <div key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="w-6 h-6 rounded-lg bg-[#eef2f8] text-[#072754] text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {p.period}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-slate-900 truncate">{p.subject}</div>
                        <div className="text-[11px] text-slate-500 truncate">{p.teacher}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateDB((draft) => ({
                            ...draft,
                            tt: draft.tt.filter((x) => x.id !== p.id),
                          }))
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        aria-label="Delete period"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <ModalSheet open={openAdd} title={`Add Period — ${clsLabel(cls)}`} onClose={() => setOpenAdd(false)}>
        <form onSubmit={savePeriod} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <select value={day} onChange={(e) => setDay(e.target.value as (typeof DAYS)[number])} className="h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white">
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="number" min={1} max={10} value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="Period #" className="h-10 rounded-xl border border-slate-300 px-3 text-sm tabular-nums" />
          </div>
          <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <input value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder="Teacher name" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] text-white text-sm font-semibold">
            Save Period
          </button>
        </form>
      </ModalSheet>
    </div>
  );
}

export function SyllabusView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'syllabus' | 'plan'>('syllabus');
  const [cls, setCls] = useState('5');
  const [newCh, setNewCh] = useState<Record<string, string>>({});
  const [planTopic, setPlanTopic] = useState('');
  const [planWeek, setPlanWeek] = useState('1');
  const [planSub, setPlanSub] = useState('Mathematics');

  const subjects = ensureClassSubjects(db, cls);

  const toggleChapter = (subId: string, chId: string) => {
    onUpdateDB((draft) => {
      const list = ensureClassSubjects(draft, cls).map((sub) => {
        if (sub.id !== subId) return sub;
        return {
          ...sub,
          chapters: sub.chapters.map((ch) =>
            ch.id === chId
              ? { ...ch, done: !ch.done, status: !ch.done ? ('done' as const) : ('pending' as const) }
              : ch
          ),
        };
      });
      return { ...draft, syl: { ...draft.syl, [cls]: list } };
    });
  };

  const addChapter = (subId: string) => {
    const text = (newCh[subId] || '').trim();
    if (!text) return;
    onUpdateDB((draft) => {
      const list = ensureClassSubjects(draft, cls).map((sub) => {
        if (sub.id !== subId) return sub;
        return {
          ...sub,
          chapters: [
            ...sub.chapters,
            { id: uid('ch'), name: text, done: false, status: 'pending' as const },
          ],
        };
      });
      return { ...draft, syl: { ...draft.syl, [cls]: list } };
    });
    setNewCh((prev) => ({ ...prev, [subId]: '' }));
    onToast('Chapter added');
  };

  const addPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTopic.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      plan: [
        ...draft.plan,
        {
          id: uid('pl'),
          cls,
          subject: planSub.trim() || 'General',
          week: Number(planWeek) || 1,
          topic: planTopic.trim(),
          covered: false,
        },
      ],
    }));
    setPlanTopic('');
    onToast('Weekly topic added');
  };

  return (
    <div className="space-y-5 anim-page">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Syllabus &amp; Work Plan</h2>
          <p className="text-xs text-slate-500">Synced live with teachers updating chapters from their portal.</p>
        </div>
        <select
          value={cls}
          onChange={(e) => setCls(e.target.value)}
          className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold self-start"
        >
          {CLASSES.map((c) => <option key={c} value={c}>{clsLabel(c)}</option>)}
        </select>
      </div>

      <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
        {(['syllabus', 'plan'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`h-9 px-4 rounded-lg text-xs font-semibold capitalize ${
              tab === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {t === 'syllabus' ? 'Syllabus' : 'Work Plan'}
          </button>
        ))}
      </div>

      {tab === 'syllabus' ? (
        <div className="space-y-4">
          {subjects.map((sub) => {
            const doneCount = sub.chapters.filter((c) => c.done || c.status === 'done').length;
            const pct = sub.chapters.length ? Math.round((doneCount / sub.chapters.length) * 100) : 0;
            return (
              <div key={sub.id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{sub.name}</h3>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {doneCount}/{sub.chapters.length} done ({pct}%)
                    </p>
                  </div>
                  <div className="w-28 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="divide-y divide-slate-100">
                  {sub.chapters.map((ch, idx) => (
                    <div key={ch.id} className="flex items-center gap-3 py-2">
                      <button
                        type="button"
                        onClick={() => toggleChapter(sub.id, ch.id)}
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                          ch.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300'
                        }`}
                        aria-label="Toggle done"
                      >
                        {ch.done && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <span className={`text-xs flex-1 ${ch.done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}`}>
                        {idx + 1}. {ch.name}
                      </span>
                      {ch.examTag && (
                        <span className="text-[10px] font-semibold uppercase text-amber-700">
                          {ch.examTag}
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <input
                    value={newCh[sub.id] || ''}
                    onChange={(e) => setNewCh((p) => ({ ...p, [sub.id]: e.target.value }))}
                    placeholder={`Add chapter to ${sub.name}...`}
                    className="flex-1 h-9 rounded-xl border border-slate-300 px-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => addChapter(sub.id)}
                    className="h-9 px-3 rounded-xl bg-[#072754] text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <form onSubmit={addPlan} className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input type="number" min={1} value={planWeek} onChange={(e) => setPlanWeek(e.target.value)} placeholder="Week #" className="h-10 rounded-xl border border-slate-300 px-3 text-xs tabular-nums" />
            <input value={planSub} onChange={(e) => setPlanSub(e.target.value)} placeholder="Subject" className="h-10 rounded-xl border border-slate-300 px-3 text-xs" />
            <input required value={planTopic} onChange={(e) => setPlanTopic(e.target.value)} placeholder="Weekly topic" className="h-10 rounded-xl border border-slate-300 px-3 text-xs" />
            <button type="submit" className="h-10 rounded-xl bg-[#072754] text-white text-xs font-semibold">Add Topic</button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100">
            {db.plan.filter((p) => p.cls === cls).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDB((draft) => ({
                      ...draft,
                      plan: draft.plan.map((x) =>
                        x.id === p.id ? { ...x, covered: !x.covered } : x
                      ),
                    }))
                  }
                  className="flex items-center gap-3 text-left flex-1"
                >
                  <span className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${p.covered ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300'}`}>
                    {p.covered && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div>
                    <div className={`text-sm font-medium ${p.covered ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                      Week {p.week} · {p.topic}
                    </div>
                    <div className="text-xs text-slate-500">{p.subject}</div>
                  </div>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
