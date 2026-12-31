import type { ClassName, ExamKey } from '../types/school';

export const SCHOOL_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=H.K.+Hind+Public+School+Vidhipur+Bisawar+Sadabad+Hathras+Uttar+Pradesh';

export const CLASSES: ClassName[] = [
  'Nursery',
  'LKG',
  'UKG',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
];

export const DAYS: Array<'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat'> = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
];

export const EXAM_TABS: Array<{ key: ExamKey; label: string }> = [
  { key: 'fa1', label: 'FA1' },
  { key: 'fa2', label: 'FA2' },
  { key: 'fa3', label: 'FA3' },
  { key: 'fa4', label: 'FA4' },
  { key: 'half', label: 'Half Yearly' },
  { key: 'yearly', label: 'Yearly' },
];

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(iso?: string): Date | null {
  if (!iso) return null;
  const parts = String(iso).split('-').map(Number);
  if (parts.length !== 3 || parts.some((x) => Number.isNaN(x))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2]);
}

export function fmtDate(iso?: string): string {
  const d = parseISO(iso);
  if (!d) return '—';
  return `${pad(d.getDate())} ${MONS[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShortDate(iso?: string): string {
  const d = parseISO(iso);
  if (!d) return '—';
  return `${d.getDate()} ${MONS[d.getMonth()]}`;
}

export function fmtLong(iso?: string): string {
  const d = parseISO(iso);
  if (!d) return '—';
  return `${DOW[d.getDay()].slice(0, 3)}, ${d.getDate()} ${MONS[d.getMonth()]} ${d.getFullYear()}`;
}

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso) ?? new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(m: string): string {
  const [y, mo] = String(m).split('-').map(Number);
  return `${MONTHS[(mo || 1) - 1]} ${y}`;
}

export function monthShift(m: string, n: number): string {
  const [y, mo] = String(m).split('-').map(Number);
  const d = new Date(y, (mo || 1) - 1 + n, 1);
  return monthKey(d);
}

export function daysInMonth(m: string): number {
  const [y, mo] = String(m).split('-').map(Number);
  return new Date(y, mo || 1, 0).getDate();
}

export function timeToMinutes(hhmm?: string): number {
  if (!hhmm) return 0;
  const [h, m] = String(hhmm).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fmtClock12(hhmm?: string): string {
  if (!hhmm) return '—';
  const [hRaw, mRaw] = String(hhmm).split(':').map(Number);
  const h = hRaw || 0;
  const m = mRaw || 0;
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:${pad(m)} ${ampm}`;
}

export function inr(amount: number): string {
  const n = Number(amount) || 0;
  return `₹${n.toLocaleString('en-IN')}`;
}

export function clsLabel(c: string): string {
  return c === 'Nursery' || c === 'LKG' || c === 'UKG' ? c : `Class ${c}`;
}

export function clsRank(c: string): number {
  const i = CLASSES.indexOf(c as ClassName);
  return i < 0 ? 99 : i;
}

export function initials(name?: string): string {
  return String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0))
    .join('')
    .toUpperCase();
}

export function workingDaysInMonth(
  m: string,
  holidays: Array<{ date: string; type?: string }>
): number {
  const count = daysInMonth(m);
  const holidaySet = new Set(
    holidays.filter((h) => h.type !== 'function').map((h) => h.date)
  );
  let total = 0;
  for (let d = 1; d <= count; d++) {
    const iso = `${m}-${pad(d)}`;
    const dt = parseISO(iso);
    if (!dt || dt.getDay() === 0 || holidaySet.has(iso)) continue;
    total++;
  }
  return total;
}

export function parseChaptersText(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^(chapter|ch\.?|lesson|unit|पाठ|अध्याय)\s*[\d०-९]+[.:)\-\s]*/i, '')
        .replace(/^[\d०-९]+[.)\-:\s]+/, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((line) => line.length >= 2);
}

export function isDateInRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

export function whatsappUrl(phone: string, text: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
}

export function whatsappShareTextUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
