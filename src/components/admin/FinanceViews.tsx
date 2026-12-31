import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import type { FeeRecord, SchoolDB } from '../../types/school';
import {
  CLASSES,
  clsLabel,
  fmtDate,
  inr,
  monthLabel,
  todayISO,
  uid,
} from '../../utils/date';
import { EmptyState, ModalSheet } from '../ui';

// Salary module intentionally excluded per user instruction.

export function FeesView({
  db,
  onUpdateDB,
  onToast,
  onPrint,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
  onPrint: (title: string, rows: Array<{ label: string; value: string }>) => void;
}) {
  const [addOpen, setAddOpen] = useState(false);
  const [student, setStudent] = useState('');
  const [cls, setCls] = useState('5');
  const [total, setTotal] = useState('3600');
  const [payTarget, setPayTarget] = useState<FeeRecord | null>(null);
  const [payAmt, setPayAmt] = useState('');
  const [payNote, setPayNote] = useState('');

  const grandTotal = db.fees.reduce((s, f) => s + (Number(f.total) || 0), 0);
  const grandPaid = db.fees.reduce(
    (s, f) => s + f.pay.reduce((ps, p) => ps + (Number(p.amount) || 0), 0),
    0
  );
  const grandDue = Math.max(0, grandTotal - grandPaid);

  const addRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!student.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      fees: [
        { id: uid('fe'), student: student.trim(), cls, total: Number(total) || 0, pay: [] },
        ...draft.fees,
      ],
    }));
    setAddOpen(false);
    setStudent('');
    onToast('Fee record created');
  };

  const addPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmt) || 0;
    if (amt <= 0) return;
    onUpdateDB((draft) => ({
      ...draft,
      fees: draft.fees.map((f) =>
        f.id === payTarget.id
          ? {
              ...f,
              pay: [...f.pay, { id: uid('p'), date: todayISO(), amount: amt, note: payNote.trim() }],
            }
          : f
      ),
    }));
    setPayTarget(null);
    setPayAmt('');
    setPayNote('');
    onToast(`Payment of ${inr(amt)} recorded`);
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Student Fees</h2>
          <p className="text-xs text-slate-600">Track annual totals, instalments, dues, and printable receipts.</p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold self-start cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Fee Account
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl glass-strong p-4">
          <div className="text-[11px] font-bold uppercase text-slate-500">Total</div>
          <div className="mt-1 text-xl font-bold text-[#072754] tabular-nums">{inr(grandTotal)}</div>
        </div>
        <div className="rounded-2xl glass-strong p-4">
          <div className="text-[11px] font-bold uppercase text-emerald-700">Collected</div>
          <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">{inr(grandPaid)}</div>
        </div>
        <div className="rounded-2xl glass-strong p-4">
          <div className="text-[11px] font-bold uppercase text-rose-700">Due</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums">{inr(grandDue)}</div>
        </div>
      </div>

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
        {db.fees.length === 0 ? (
          <div className="p-6">
            <EmptyState title="No fee accounts yet" description='Tap "New Fee Account" above to start tracking student fees.' />
          </div>
        ) : (
          db.fees.map((f) => {
            const paid = f.pay.reduce((s, p) => s + (Number(p.amount) || 0), 0);
            const due = Math.max(0, f.total - paid);
            return (
              <div key={f.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5">
                <div>
                  <div className="text-sm font-semibold text-[#072754]">
                    {f.student} · <span className="text-slate-500 font-normal">{clsLabel(f.cls)}</span>
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums mt-0.5">
                    Total {inr(f.total)} · Paid {inr(paid)} ·{' '}
                    <strong className={due > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {due > 0 ? `Due ${inr(due)}` : 'Fully Paid'}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {due > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayTarget(f);
                        setPayAmt(String(due));
                      }}
                      className="h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Record Payment
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onPrint(`Fee Receipt — ${f.student}`, [
                        { label: 'Student', value: f.student },
                        { label: 'Class', value: clsLabel(f.cls) },
                        { label: 'Annual Fee', value: inr(f.total) },
                        { label: 'Total Paid', value: inr(paid) },
                        { label: 'Balance Due', value: inr(due) },
                        ...f.pay.map((p) => ({
                          label: `Paid ${fmtDate(p.date)}`,
                          value: `${inr(p.amount)}${p.note ? ` (${p.note})` : ''}`,
                        })),
                      ])
                    }
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Receipt
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ModalSheet open={addOpen} title="Add Fee Account" onClose={() => setAddOpen(false)}>
        <form onSubmit={addRecord} className="space-y-3">
          <input required value={student} onChange={(e) => setStudent(e.target.value)} placeholder="Student name" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={cls} onChange={(e) => setCls(e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3 text-sm bg-white">
              {CLASSES.map((c) => <option key={c} value={c}>{clsLabel(c)}</option>)}
            </select>
            <input type="number" value={total} onChange={(e) => setTotal(e.target.value)} placeholder="Total fee" className="h-10 rounded-xl border border-slate-300 px-3 text-sm tabular-nums" />
          </div>
          <button type="submit" className="w-full h-11 rounded-xl bg-[#072754] text-white text-sm font-semibold cursor-pointer">Save Account</button>
        </form>
      </ModalSheet>

      <ModalSheet open={Boolean(payTarget)} title={payTarget ? `Payment for ${payTarget.student}` : ''} onClose={() => setPayTarget(null)}>
        <form onSubmit={addPayment} className="space-y-3">
          <input type="number" required value={payAmt} onChange={(e) => setPayAmt(e.target.value)} placeholder="Amount (₹)" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm tabular-nums" />
          <input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Note (e.g. Receipt # / instalment)" className="w-full h-10 rounded-xl border border-slate-300 px-3 text-sm" />
          <button type="submit" className="w-full h-11 rounded-xl bg-emerald-600 text-white text-sm font-semibold cursor-pointer">Save Payment</button>
        </form>
      </ModalSheet>
    </div>
  );
}

export function ExpensesView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [head, setHead] = useState('');
  const [amount, setAmount] = useState('');
  const [paidTo, setPaidTo] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(todayISO());

  const totalSpent = db.expenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!head.trim() || !amount) return;
    onUpdateDB((draft) => ({
      ...draft,
      expenses: [
        { id: uid('xp'), date, head: head.trim(), amount: Number(amount) || 0, paidTo: paidTo.trim(), note: note.trim() },
        ...draft.expenses,
      ],
    }));
    setHead('');
    setAmount('');
    setPaidTo('');
    setNote('');
    onToast('Expense recorded');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Expenses</h2>
          <p className="text-xs text-slate-600">Total recorded: <strong className="tabular-nums">{inr(totalSpent)}</strong></p>
        </div>
      </div>

      <form onSubmit={add} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <input required value={head} onChange={(e) => setHead(e.target.value)} placeholder="Expense head" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <input required type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount (₹)" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs tabular-nums" />
        <input value={paidTo} onChange={(e) => setPaidTo(e.target.value)} placeholder="Paid to" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Add Expense</button>
      </form>

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
        {db.expenses.length === 0 ? (
          <div className="p-6"><EmptyState title="No expenses yet" description="Add school expenses above." /></div>
        ) : (
          db.expenses.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-[#072754]">{x.head}</div>
                <div className="text-xs text-slate-500">{fmtDate(x.date)} · {x.paidTo || '—'} {x.note ? `· ${x.note}` : ''}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-bold text-[#072754] tabular-nums">{inr(x.amount)}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDB((draft) => ({
                      ...draft,
                      expenses: draft.expenses.filter((item) => item.id !== x.id),
                    }))
                  }
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label="Delete expense"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function SummaryView({ db }: { db: SchoolDB }) {
  const monthsSet = new Set<string>();
  db.fees.forEach((f) => f.pay.forEach((p) => monthsSet.add(p.date.slice(0, 7))));
  db.expenses.forEach((x) => monthsSet.add(x.date.slice(0, 7)));
  const months = Array.from(monthsSet).sort().reverse();

  return (
    <div className="space-y-5 animate-fade-up">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Monthly Summary</h2>
        <p className="text-xs text-slate-600">Fees collected minus expenses by month.</p>
      </div>
      {months.length === 0 ? (
        <EmptyState title="No financial data yet" description="Add fee payments or expenses to view monthly summaries." />
      ) : (
        <div className="rounded-3xl glass-strong overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200/70 text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Fees In</th>
                <th className="py-3 px-4 text-right">Expenses</th>
                <th className="py-3 px-4 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {months.map((m) => {
                const income = db.fees.reduce(
                  (s, f) => s + f.pay.filter((p) => p.date.startsWith(m)).reduce((ps, p) => ps + p.amount, 0),
                  0
                );
                const exp = db.expenses
                  .filter((x) => x.date.startsWith(m))
                  .reduce((s, x) => s + x.amount, 0);
                const bal = income - exp;
                return (
                  <tr key={m}>
                    <td className="py-3 px-4 font-semibold text-[#072754]">{monthLabel(m)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">{inr(income)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-rose-700">{inr(exp)}</td>
                    <td className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${bal >= 0 ? 'text-[#072754]' : 'text-rose-700'}`}>
                      {inr(bal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
