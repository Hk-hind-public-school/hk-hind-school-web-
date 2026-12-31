import { useState } from 'react';
import { Cloud, CloudOff, Download, Pin, ShieldAlert, Trash2, Upload } from 'lucide-react';
import { buildOptional2027Calendar } from '../../data/seed';
import { FIREBASE_RTDB_URL, normalizeDB } from '../../services/firebaseRTDB';
import type { SyncStatus } from '../../services/firebaseRTDB';
import { eraseAllData } from '../../services/storage';
import type { CalendarKind, NoticeKind, SchoolDB } from '../../types/school';
import {
  clsLabel,
  fmtDate,
  inr,
  monthKey,
  todayISO,
  uid,
  workingDaysInMonth,
} from '../../utils/date';
import { ConfirmDialog, EmptyState, MonthStepper } from '../ui';

export function HolidaysView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [month, setMonth] = useState(monthKey());
  const [date, setDate] = useState(todayISO());
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'holiday' | 'function'>('holiday');

  const workDays = workingDaysInMonth(month, db.holidays);
  const items = db.holidays
    .filter((h) => h.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date));

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      holidays: [...draft.holidays, { id: uid('ho'), date, title: title.trim(), type }],
    }));
    setTitle('');
    onToast('Saved to holidays');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            Holidays &amp; Working Days
          </h2>
          <p className="text-xs text-slate-600">
            Working days in month (excluding Sundays &amp; holidays):{' '}
            <strong className="tabular-nums text-[#072754]">{workDays}</strong>
          </p>
        </div>
        <MonthStepper month={month} onChange={setMonth} />
      </div>

      <form onSubmit={add} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Holiday / function title" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <select value={type} onChange={(e) => setType(e.target.value as 'holiday' | 'function')} className="h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white">
          <option value="holiday">Holiday</option>
          <option value="function">Function</option>
        </select>
        <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Add</button>
      </form>

      <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
        {items.length === 0 ? (
          <div className="p-6"><EmptyState title="No holidays this month" description="Add holidays or school functions above." /></div>
        ) : (
          items.map((h) => (
            <div key={h.id} className="flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-[#072754]">{h.title}</div>
                <div className="text-xs text-slate-500 tabular-nums capitalize">{fmtDate(h.date)} · {h.type}</div>
              </div>
              <button type="button" onClick={() => onUpdateDB((d) => ({ ...d, holidays: d.holidays.filter((x) => x.id !== h.id) }))} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" aria-label="Delete">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function CalendarView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [date, setDate] = useState('2027-04-15');
  const [name, setName] = useState('');
  const [type, setType] = useState<CalendarKind>('holiday');

  const colorMap: Record<CalendarKind, string> = {
    holiday: 'border-rose-200 bg-rose-50/90 text-rose-800',
    exam: 'border-purple-200 bg-purple-50/90 text-purple-800',
    event: 'border-pink-200 bg-pink-50/90 text-pink-800',
    function: 'border-amber-200 bg-amber-50/90 text-amber-800',
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      cal: [...draft.cal, { id: uid('cd'), date, name: name.trim(), type }].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    }));
    setName('');
    onToast('Event added to yearly calendar');
  };

  const loadOptionalHolidays = () => {
    onUpdateDB((draft) => ({
      ...draft,
      cal: buildOptional2027Calendar(),
    }));
    onToast('Loaded 2027-28 Indian school holidays');
  };

  const sorted = [...db.cal].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
            Yearly Calendar · Session 2027-28
          </h2>
          <p className="text-xs text-slate-600">
            Color key: Holiday (red) · Exam (purple) · Sports/Science (pink) · Function (gold).
          </p>
        </div>
        {db.cal.length === 0 && (
          <button
            type="button"
            onClick={loadOptionalHolidays}
            className="h-9 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#072754] text-xs font-bold cursor-pointer self-start"
          >
            Load 2027-28 Indian Holidays
          </button>
        )}
      </div>

      <form onSubmit={add} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Event name" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <select value={type} onChange={(e) => setType(e.target.value as CalendarKind)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white">
          <option value="holiday">Holiday</option>
          <option value="exam">Exam</option>
          <option value="event">Sports / Science Event</option>
          <option value="function">Function</option>
        </select>
        <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Add Event</button>
      </form>

      {sorted.length === 0 ? (
        <EmptyState
          title="Yearly calendar is empty"
          description='Add your own school dates above or tap "Load 2027-28 Indian Holidays".'
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {sorted.map((ev) => (
            <div key={ev.id} className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 ${colorMap[ev.type]}`}>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{ev.name}</div>
                <div className="text-[11px] opacity-80 tabular-nums capitalize">{fmtDate(ev.date)} · {ev.type}</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateDB((d) => ({ ...d, cal: d.cal.filter((x) => x.id !== ev.id) }))}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Delete event"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function StockView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'stock' | 'issued'>('stock');
  const [name, setName] = useState('');
  const [size, setSize] = useState('Standard');
  const [received, setReceived] = useState('10');
  const [price, setPrice] = useState('100');
  const [issueItem, setIssueItem] = useState(db.items[0]?.id || '');
  const [issueQty, setIssueQty] = useState('1');
  const [issueTo, setIssueTo] = useState('');
  const [issueCls] = useState('5');

  const remaining = (id: string) => {
    const it = db.items.find((x) => x.id === id);
    if (!it) return 0;
    const issued = db.issues.filter((is) => is.itemId === id).reduce((s, x) => s + x.qty, 0);
    return it.received - issued;
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      items: [
        ...draft.items,
        { id: uid('it'), name: name.trim(), size, received: Number(received) || 0, price: Number(price) || 0 },
      ],
    }));
    setName('');
    onToast('Stock item added');
  };

  const addIssue = (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = issueItem || db.items[0]?.id || '';
    const qty = Number(issueQty) || 0;
    if (!chosen || qty <= 0 || !issueTo.trim()) return;
    if (qty > remaining(chosen)) {
      onToast(`Only ${remaining(chosen)} left in stock`);
      return;
    }
    onUpdateDB((draft) => ({
      ...draft,
      issues: [
        { id: uid('is'), itemId: chosen, qty, to: issueTo.trim(), cls: issueCls, date: todayISO(), note: '' },
        ...draft.issues,
      ],
    }));
    setIssueTo('');
    onToast('Stock issued');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Stock &amp; Uniforms</h2>
        <div className="inline-flex rounded-xl glass p-1">
          {(['stock', 'issued'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTab(t)} className={`h-8 px-3.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${tab === t ? 'bg-[#072754] text-white' : 'text-[#072754]'}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === 'stock' ? (
        <>
          <form onSubmit={addItem} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs sm:col-span-2" />
            <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="Size" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
            <input type="number" value={received} onChange={(e) => setReceived(e.target.value)} placeholder="Qty" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs tabular-nums" />
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Price (₹)" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs tabular-nums" />
            <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Add Item</button>
          </form>
          <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
            {db.items.length === 0 ? (
              <div className="p-6"><EmptyState title="No stock items" description="Add uniforms, books, or stationery above." /></div>
            ) : (
              db.items.map((it) => {
                const rem = remaining(it.id);
                return (
                  <div key={it.id} className="px-4 py-3 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-semibold text-[#072754]">{it.name} · {it.size}</div>
                      <div className="text-xs text-slate-500 tabular-nums">{inr(it.price)} each · Received {it.received}</div>
                    </div>
                    <div className={`font-mono text-xs font-bold tabular-nums ${rem <= 10 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {rem} left
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <>
          <form onSubmit={addIssue} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select value={issueItem} onChange={(e) => setIssueItem(e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white sm:col-span-2">
              {db.items.map((it) => <option key={it.id} value={it.id}>{it.name} ({remaining(it.id)} left)</option>)}
            </select>
            <input type="number" min={1} value={issueQty} onChange={(e) => setIssueQty(e.target.value)} placeholder="Qty" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs tabular-nums" />
            <input required value={issueTo} onChange={(e) => setIssueTo(e.target.value)} placeholder="Issued to" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
            <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Issue</button>
          </form>
          <div className="rounded-3xl glass-strong divide-y divide-slate-200/70">
            {db.issues.length === 0 ? (
              <div className="p-6"><EmptyState title="Nothing issued yet" description="Issue uniforms or books from stock above." /></div>
            ) : (
              db.issues.map((is) => {
                const it = db.items.find((x) => x.id === is.itemId);
                return (
                  <div key={is.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[#072754]">{it?.name || 'Item'} × {is.qty}</div>
                      <div className="text-slate-500">{is.to} · {clsLabel(is.cls)} · {fmtDate(is.date)}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function NoticesView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<NoticeKind>('general');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      notices: [
        { id: uid('no'), title: title.trim(), body: body.trim(), date: todayISO(), pinned: false, kind },
        ...draft.notices,
      ],
    }));
    setTitle('');
    setBody('');
    onToast('Notice posted live');
  };

  const sorted = [...db.notices].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));

  return (
    <div className="space-y-5 animate-fade-up">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Notices Board</h2>
      <form onSubmit={add} className="rounded-3xl glass-strong p-4 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notice heading" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm sm:col-span-2" />
          <select value={kind} onChange={(e) => setKind(e.target.value as NoticeKind)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white capitalize">
            <option value="general">General</option>
            <option value="holiday">Holiday</option>
            <option value="exam">Exam</option>
            <option value="event">Event</option>
            <option value="function">Function</option>
          </select>
        </div>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Notice details..." rows={2} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm" />
        <button type="submit" className="h-10 px-5 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Post Notice</button>
      </form>

      <div className="space-y-3">
        {sorted.length === 0 ? (
          <EmptyState title="No notices posted" description="Posted notices appear instantly for all staff across devices." />
        ) : (
          sorted.map((n) => (
            <div key={n.id} className="rounded-2xl glass-strong p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#072754]">{n.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5 capitalize">{fmtDate(n.date)} · {n.kind || 'general'}{n.pinned ? ' · Pinned' : ''}</div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateDB((d) => ({ ...d, notices: d.notices.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)) }))}
                    className={`p-2 rounded-lg border cursor-pointer ${n.pinned ? 'bg-amber-50 border-amber-300 text-amber-700' : 'border-slate-200 bg-white text-slate-400'}`}
                    aria-label="Pin notice"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateDB((d) => ({ ...d, notices: d.notices.filter((x) => x.id !== n.id) }))}
                    className="p-2 rounded-lg border border-slate-200 bg-white text-rose-600 cursor-pointer"
                    aria-label="Delete notice"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {n.body && <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{n.body}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function TransportView({
  db,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [bus, setBus] = useState('');
  const [driverId, setDriverId] = useState(db.drivers[0]?.id || '');
  const [route, setRoute] = useState('');
  const [children, setChildren] = useState('30');

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bus.trim()) return;
    onUpdateDB((draft) => ({
      ...draft,
      vehicles: [...draft.vehicles, { id: uid('ve'), bus: bus.trim().toUpperCase(), driverId: driverId || draft.drivers[0]?.id || '', route: route.trim(), children: Number(children) || 0 }],
    }));
    setBus('');
    setRoute('');
    onToast('Vehicle added');
  };

  return (
    <div className="space-y-5 animate-fade-up">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Transport &amp; Vehicles</h2>
      <form onSubmit={add} className="rounded-3xl glass-strong p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <input required value={bus} onChange={(e) => setBus(e.target.value)} placeholder="Bus / Van No." className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs uppercase" />
        <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className="h-10 rounded-xl border border-slate-300 px-3 text-xs bg-white">
          <option value="">Assign driver</option>
          {db.drivers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <input value={route} onChange={(e) => setRoute(e.target.value)} placeholder="Route" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs" />
        <input type="number" value={children} onChange={(e) => setChildren(e.target.value)} placeholder="Students" className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs tabular-nums" />
        <button type="submit" className="h-10 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">Add Vehicle</button>
      </form>
      {db.vehicles.length === 0 ? (
        <EmptyState title="No vehicles added" description="Add school buses or vans and assign drivers above." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {db.vehicles.map((v) => {
            const drv = db.drivers.find((d) => d.id === v.driverId);
            return (
              <div key={v.id} className="rounded-2xl glass-strong p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#072754]">{v.bus}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{v.route || 'Route TBD'} · {v.children} students</div>
                  <div className="text-xs text-slate-700 mt-1">Driver: <strong>{drv?.name || 'Unassigned'}</strong></div>
                </div>
                <button type="button" onClick={() => onUpdateDB((d) => ({ ...d, vehicles: d.vehicles.filter((x) => x.id !== v.id) }))} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer" aria-label="Delete vehicle">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BackupView({
  db,
  syncStatus,
  onReplaceDB,
  onToast,
}: {
  db: SchoolDB;
  syncStatus: SyncStatus;
  onReplaceDB: (next: SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [confirmErase, setConfirmErase] = useState(false);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hk-hind-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Backup JSON downloaded (includes diary photos)');
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SchoolDB>;
      onReplaceDB(normalizeDB(parsed));
      onToast('Backup restored & pushed live to Firebase!');
    } catch {
      onToast('Invalid backup file');
    }
  };

  return (
    <div className="space-y-5 animate-fade-up max-w-2xl">
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">Backup &amp; Firebase Cloud</h2>
        <p className="text-xs text-slate-600">
          All school records and diary photos sync live with your Firebase Realtime Database.
        </p>
      </div>

      {/* Live Firebase RTDB Connection Status Card */}
      <div className="rounded-3xl glass-strong p-5 space-y-2">
        <div className="flex items-center gap-2.5">
          {syncStatus === 'live' ? (
            <Cloud className="h-5 w-5 text-emerald-600" />
          ) : syncStatus === 'permission_denied' ? (
            <ShieldAlert className="h-5 w-5 text-rose-600" />
          ) : (
            <CloudOff className="h-5 w-5 text-amber-600" />
          )}
          <div className="text-sm font-bold text-[#072754]">
            {syncStatus === 'live'
              ? 'Firebase Realtime Database Connected (Live)'
              : syncStatus === 'permission_denied'
              ? 'Firebase Rules Locked (401/403)'
              : syncStatus === 'connecting'
              ? 'Connecting to Firebase…'
              : 'Offline Mode (Saving Locally)'}
          </div>
        </div>
        <div className="text-xs font-mono text-slate-600 break-all">{FIREBASE_RTDB_URL}</div>
        {syncStatus === 'permission_denied' && (
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
            Open Firebase Console → Realtime Database → Rules and allow read/write so all devices can sync live.
          </p>
        )}
      </div>

      <div className="rounded-3xl glass-strong p-5 flex flex-wrap gap-3">
        <button type="button" onClick={exportBackup} className="inline-flex items-center gap-2 h-11 px-4 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">
          <Download className="w-4 h-4" /> Export Full Backup JSON
        </button>
        <label className="inline-flex items-center gap-2 h-11 px-4 rounded-xl border border-slate-300 bg-white hover:bg-amber-50 text-[#072754] text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" /> Restore Backup JSON
          <input type="file" accept="application/json" className="hidden" onChange={(e) => importBackup(e.target.files?.[0])} />
        </label>
      </div>

      <div className="rounded-3xl border border-rose-200 bg-rose-50/75 p-5 space-y-3">
        <h3 className="text-sm font-bold text-rose-900">Danger Zone</h3>
        <button type="button" onClick={() => setConfirmErase(true)} className="h-10 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
          Clear All School Data
        </button>
      </div>

      <ConfirmDialog
        open={confirmErase}
        title="Clear All School Data?"
        message="This erases all students, staff, attendance, diary photos, fees, and notices from Firebase and starts completely empty."
        confirmLabel="Yes, Clear Everything"
        danger
        onConfirm={() => {
          onReplaceDB(eraseAllData());
          onToast('All data cleared');
        }}
        onCancel={() => setConfirmErase(false)}
      />
    </div>
  );
}

export function SettingsView({
  db,
  syncStatus,
  onUpdateDB,
  onToast,
}: {
  db: SchoolDB;
  syncStatus: SyncStatus;
  onUpdateDB: (updater: (draft: SchoolDB) => SchoolDB) => void;
  onToast: (msg: string) => void;
}) {
  const [startTime, setStartTime] = useState(db.settings.startTime);
  const [cutoff, setCutoff] = useState(db.settings.cutoff);
  const [lock, setLock] = useState(db.settings.lock);
  const [soundEnabled, setSoundEnabled] = useState(db.settings.soundEnabled);
  const [adminId, setAdminId] = useState(db.auth.admin.id);
  const [adminPw, setAdminPw] = useState(db.auth.admin.password);

  const saveTiming = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateDB((draft) => ({
      ...draft,
      settings: { ...draft.settings, startTime, cutoff, lock, soundEnabled },
    }));
    onToast('School timing & sound settings saved');
  };

  const saveAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminId.trim() || adminPw.length < 4) {
      onToast('ID required and password min 4 chars');
      return;
    }
    onUpdateDB((draft) => ({
      ...draft,
      auth: {
        ...draft.auth,
        admin: { id: adminId.trim().toUpperCase(), password: adminPw, setupDone: true },
      },
    }));
    onToast('Admin credentials updated live');
  };

  const allStaffMembers = [
    ...db.teachers.map((t) => ({ id: t.id, name: t.name, role: 'Teacher' })),
    ...db.drivers.map((d) => ({ id: d.id, name: d.name, role: 'Driver' })),
    ...db.customStaff.map((m) => ({
      id: m.id,
      name: m.name,
      role: db.staffRoles.find((r) => r.id === m.roleId)?.name || 'Staff',
    })),
  ];

  return (
    <div className="space-y-5 animate-fade-up max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl sm:text-2xl font-bold text-[#072754]">
          Settings &amp; School Timing
        </h2>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
            syncStatus === 'live'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          {syncStatus === 'live' ? 'Firebase Live' : 'Local Cache'}
        </span>
      </div>

      <form onSubmit={saveTiming} className="rounded-3xl glass-strong p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#072754]">Campus Timing &amp; Audio</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            After late cutoff, self-attendance counts as Half Day. After closing time (default 3:00 PM), school gate closes on the Home model.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Start Time</label>
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Late Cutoff (Half Day)</label>
            <input type="time" value={cutoff} onChange={(e) => setCutoff(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">School Close / Lock</label>
            <input type="time" value={lock} onChange={(e) => setLock(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-[#072754] cursor-pointer">
          <input
            type="checkbox"
            checked={soundEnabled}
            onChange={(e) => setSoundEnabled(e.target.checked)}
            className="h-4 w-4 accent-[#072754]"
          />
          Enable school bell, chalk writing &amp; door sounds
        </label>
        <button type="submit" className="h-10 px-5 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">
          Save Settings
        </button>
      </form>

      <form onSubmit={saveAdmin} className="rounded-3xl glass-strong p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#072754]">Principal Admin Login</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Admin ID</label>
            <input value={adminId} onChange={(e) => setAdminId(e.target.value.toUpperCase())} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm uppercase font-mono" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input type="password" value={adminPw} onChange={(e) => setAdminPw(e.target.value)} className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm" />
          </div>
        </div>
        <button type="submit" className="h-10 px-5 rounded-xl bg-[#072754] hover:bg-[#1d4ed8] text-white text-xs font-semibold cursor-pointer">
          Update Admin Login
        </button>
      </form>

      <div className="rounded-3xl glass-strong p-5">
        <h3 className="text-sm font-bold text-[#072754] mb-3">All Staff Logins Overview</h3>
        {allStaffMembers.length === 0 ? (
          <p className="text-xs text-slate-500">No staff added yet.</p>
        ) : (
          <div className="divide-y divide-slate-200/70 text-xs">
            {allStaffMembers.map((p) => {
              const cred = db.auth.staff[p.id];
              return (
                <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="font-medium text-[#072754]">
                    {p.name} <span className="text-slate-500">({p.role})</span>
                  </span>
                  <span className="font-mono text-slate-700 tabular-nums">
                    {cred?.id || '—'} / {cred?.pin || '—'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
