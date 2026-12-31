import type { ActiveSession, SchoolDB, SyllabusSubject } from '../types/school';
import { STANDARD_SUBJECTS, createEmptyDB } from '../data/seed';
import { normalizeDB } from './firebaseRTDB';
import { uid } from '../utils/date';

const CACHE_KEY = 'hkHind.rtdb.cache.v3';
const SESSION_KEY = 'hkHind.session.v3';

export function loadDB(): SchoolDB {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SchoolDB>;
      if (parsed && typeof parsed === 'object') {
        return normalizeDB(parsed);
      }
    }
  } catch {
    // Fallback to empty DB
  }
  const empty = createEmptyDB();
  saveDBCache(empty);
  return empty;
}

export function saveDBCache(db: SchoolDB): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(db));
  } catch {
    // Ignore localStorage quota errors (e.g. if many base64 photos exist — RTDB still holds them)
  }
}

export function saveDB(db: SchoolDB): void {
  db.updated = new Date().toISOString();
  saveDBCache(db);
}

export function loadSession(): ActiveSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ActiveSession;
  } catch {
    return null;
  }
}

export function saveSession(session: ActiveSession | null, remember: boolean): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (!session) return;
    const serialized = JSON.stringify(session);
    if (remember) {
      localStorage.setItem(SESSION_KEY, serialized);
    } else {
      sessionStorage.setItem(SESSION_KEY, serialized);
    }
  } catch {
    // Ignore storage errors
  }
}

export function ensureClassSubjects(db: SchoolDB, cls: string): SyllabusSubject[] {
  const existing = db.syl[cls] ? [...db.syl[cls]] : [];
  const std = STANDARD_SUBJECTS[cls] || [];
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  std.forEach((name) => {
    const target = norm(name);
    const hasIt = existing.some((item) => {
      const n = norm(item.name);
      return n === target || n.startsWith(target) || target.startsWith(n);
    });
    if (!hasIt) {
      existing.push({ id: uid('su'), name, chapters: [] });
    }
  });

  return existing;
}

export function eraseAllData(): SchoolDB {
  localStorage.removeItem(CACHE_KEY);
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
  const fresh = createEmptyDB();
  saveDBCache(fresh);
  return fresh;
}
