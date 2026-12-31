import type { DiaryPhotoCloud, SchoolDB } from '../types/school';
import { DEFAULT_DASHBOARD_TILES, createEmptyDB } from '../data/seed';

export const FIREBASE_RTDB_URL = 'https://hk-hind-web-default-rtdb.firebaseio.com';
const SCHOOL_PATH = `${FIREBASE_RTDB_URL}/school`;

export type SyncStatus = 'connecting' | 'live' | 'offline' | 'permission_denied' | 'error';

export function normalizeDB(raw: Partial<SchoolDB> | null | undefined): SchoolDB {
  const blank = createEmptyDB();
  if (!raw || typeof raw !== 'object') return blank;

  const toArray = <T,>(val: unknown): T[] => {
    if (Array.isArray(val)) return val.filter(Boolean) as T[];
    if (val && typeof val === 'object') return Object.values(val).filter(Boolean) as T[];
    return [];
  };

  const merged: SchoolDB = {
    ...blank,
    ...raw,
    students: toArray(raw.students),
    teachers: toArray(raw.teachers),
    drivers: toArray(raw.drivers),
    staffRoles: toArray(raw.staffRoles),
    customStaff: toArray(raw.customStaff),
    tt: toArray(raw.tt),
    holidays: toArray(raw.holidays),
    cal: toArray(raw.cal),
    marks: toArray(raw.marks),
    plan: toArray(raw.plan),
    vehicles: toArray(raw.vehicles),
    leaves: toArray(raw.leaves),
    items: toArray(raw.items),
    issues: toArray(raw.issues),
    fees: toArray(raw.fees).map((f) => ({
      ...(f as SchoolDB['fees'][number]),
      pay: toArray((f as SchoolDB['fees'][number])?.pay),
    })),
    expenses: toArray(raw.expenses),
    notices: toArray(raw.notices),
    att: raw.att && typeof raw.att === 'object' ? raw.att : {},
    stamps: raw.stamps && typeof raw.stamps === 'object' ? raw.stamps : {},
    rpub: raw.rpub && typeof raw.rpub === 'object' ? raw.rpub : {},
    syl:
      raw.syl && typeof raw.syl === 'object'
        ? Object.fromEntries(
            Object.entries(raw.syl).map(([cls, list]) => [
              cls,
              toArray<SchoolDB['syl'][string][number]>(list).map((subj) => ({
                ...subj,
                chapters: toArray(subj?.chapters),
              })),
            ])
          )
        : {},
    exams: {
      fa1: toArray(raw.exams?.fa1),
      fa2: toArray(raw.exams?.fa2),
      fa3: toArray(raw.exams?.fa3),
      fa4: toArray(raw.exams?.fa4),
      half: toArray(raw.exams?.half),
      yearly: toArray(raw.exams?.yearly),
    },
    diaryMeta: raw.diaryMeta && typeof raw.diaryMeta === 'object' ? raw.diaryMeta : {},
    diarySent: raw.diarySent && typeof raw.diarySent === 'object' ? raw.diarySent : {},
    diaryPhotos: raw.diaryPhotos && typeof raw.diaryPhotos === 'object' ? raw.diaryPhotos : {},
    auth: {
      admin: { ...blank.auth.admin, ...(raw.auth?.admin || {}) },
      staff: raw.auth?.staff && typeof raw.auth.staff === 'object' ? raw.auth.staff : {},
    },
    settings: {
      ...blank.settings,
      ...(raw.settings || {}),
      soundEnabled:
        typeof raw.settings?.soundEnabled === 'boolean'
          ? raw.settings.soundEnabled
          : blank.settings.soundEnabled,
      dashboardTiles:
        raw.settings?.dashboardTiles && Array.isArray(raw.settings.dashboardTiles) && raw.settings.dashboardTiles.length > 0
          ? raw.settings.dashboardTiles.filter((t) => t !== 'salary')
          : [...DEFAULT_DASHBOARD_TILES],
    },
  };

  if (!merged.settings.dashboardTiles.includes('main')) {
    merged.settings.dashboardTiles = ['main', ...merged.settings.dashboardTiles];
  }
  return merged;
}

/**
 * Fetch the full SchoolDB from Firebase RTDB once.
 */
export async function fetchSchoolDBFromRTDB(): Promise<{ db: SchoolDB | null; status: SyncStatus }> {
  try {
    const res = await fetch(`${SCHOOL_PATH}.json`, { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      return { db: null, status: 'permission_denied' };
    }
    if (!res.ok) {
      return { db: null, status: 'error' };
    }
    const data = await res.json();
    if (!data) {
      return { db: createEmptyDB(), status: 'live' };
    }
    return { db: normalizeDB(data as Partial<SchoolDB>), status: 'live' };
  } catch {
    return { db: null, status: 'offline' };
  }
}

/**
 * Push a full SchoolDB snapshot to Firebase RTDB (used on restore/reset or major changes).
 */
export async function pushFullDBToRTDB(db: SchoolDB): Promise<SyncStatus> {
  try {
    const payload = { ...db, updated: new Date().toISOString() };
    const res = await fetch(`${SCHOOL_PATH}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) return 'permission_denied';
    if (!res.ok) return 'error';
    return 'live';
  } catch {
    return 'offline';
  }
}

/**
 * Targeted diff patch to Firebase RTDB so concurrent edits on different sections
 * (e.g. Teacher A uploads diary while Teacher B marks attendance) never overwrite each other.
 */
export async function patchSlicesToRTDB(
  slices: Partial<SchoolDB>
): Promise<SyncStatus> {
  try {
    const payload = { ...slices, updated: new Date().toISOString() };
    const res = await fetch(`${SCHOOL_PATH}.json`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) return 'permission_denied';
    if (!res.ok) return 'error';
    return 'live';
  } catch {
    return 'offline';
  }
}

/**
 * Upload a compressed base64 diary photo straight to Firebase RTDB so all devices see it instantly.
 */
export async function uploadDiaryPhotoToRTDB(photo: DiaryPhotoCloud): Promise<SyncStatus> {
  try {
    const url = `${SCHOOL_PATH}/diaryPhotos/${encodeURIComponent(photo.date)}/${encodeURIComponent(photo.cls)}/${encodeURIComponent(photo.id)}.json`;
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(photo),
    });
    if (res.status === 401 || res.status === 403) return 'permission_denied';
    if (!res.ok) return 'error';
    return 'live';
  } catch {
    return 'offline';
  }
}

export async function deleteDiaryPhotoFromRTDB(
  date: string,
  cls: string,
  photoId: string
): Promise<SyncStatus> {
  try {
    const url = `${SCHOOL_PATH}/diaryPhotos/${encodeURIComponent(date)}/${encodeURIComponent(cls)}/${encodeURIComponent(photoId)}.json`;
    const res = await fetch(url, { method: 'DELETE' });
    if (res.status === 401 || res.status === 403) return 'permission_denied';
    if (!res.ok) return 'error';
    return 'live';
  } catch {
    return 'offline';
  }
}

/**
 * Deeply apply a Firebase RTDB SSE put/patch payload into an existing JS object.
 */
function setAtPath(obj: Record<string, unknown>, pathParts: string[], value: unknown): void {
  if (pathParts.length === 0) return;
  let cur = obj;
  for (let i = 0; i < pathParts.length - 1; i++) {
    const key = pathParts[i];
    if (!cur[key] || typeof cur[key] !== 'object' || Array.isArray(cur[key])) {
      cur[key] = {};
    }
    cur = cur[key] as Record<string, unknown>;
  }
  const last = pathParts[pathParts.length - 1];
  if (value === null) {
    delete cur[last];
  } else {
    cur[last] = value;
  }
}

/**
 * Subscribe to real-time Firebase RTDB Server-Sent Events (SSE).
 * Returns an unsubscribe cleanup function.
 */
export function subscribeSchoolRTDB(
  onData: (db: SchoolDB) => void,
  onStatus: (status: SyncStatus) => void
): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    onStatus('offline');
    return () => {};
  }

  let closed = false;
  let currentRaw: Record<string, unknown> = {};
  let source: EventSource | null = null;
  let reconnectTimer: number | null = null;

  const connect = () => {
    if (closed) return;
    onStatus('connecting');
    try {
      source = new EventSource(`${SCHOOL_PATH}.json`);
    } catch {
      onStatus('offline');
      return;
    }

    source.addEventListener('open', () => {
      if (!closed) onStatus('live');
    });

    source.addEventListener('put', (evt: MessageEvent) => {
      if (closed) return;
      try {
        const msg = JSON.parse(evt.data) as { path: string; data: unknown };
        if (msg.path === '/') {
          currentRaw = (msg.data && typeof msg.data === 'object' ? msg.data : {}) as Record<string, unknown>;
        } else {
          const parts = msg.path.split('/').filter(Boolean);
          setAtPath(currentRaw, parts, msg.data);
        }
        onStatus('live');
        onData(normalizeDB(currentRaw as Partial<SchoolDB>));
      } catch {
        // Ignore malformed SSE event
      }
    });

    source.addEventListener('patch', (evt: MessageEvent) => {
      if (closed) return;
      try {
        const msg = JSON.parse(evt.data) as { path: string; data: Record<string, unknown> | null };
        if (!msg.data || typeof msg.data !== 'object') return;
        const baseParts = msg.path === '/' ? [] : msg.path.split('/').filter(Boolean);
        Object.entries(msg.data).forEach(([k, v]) => {
          setAtPath(currentRaw, [...baseParts, k], v);
        });
        onStatus('live');
        onData(normalizeDB(currentRaw as Partial<SchoolDB>));
      } catch {
        // Ignore malformed SSE event
      }
    });

    source.addEventListener('auth_revoked', () => {
      if (!closed) onStatus('permission_denied');
    });

    source.addEventListener('cancel', () => {
      if (!closed) onStatus('permission_denied');
    });

    source.onerror = () => {
      if (closed) return;
      source?.close();
      // Check if it's a 401/403 vs network offline
      fetch(`${SCHOOL_PATH}.json`, { cache: 'no-store' })
        .then((res) => {
          if (closed) return;
          if (res.status === 401 || res.status === 403) {
            onStatus('permission_denied');
          } else if (res.ok) {
            onStatus('live');
            if (reconnectTimer) window.clearTimeout(reconnectTimer);
            reconnectTimer = window.setTimeout(connect, 3500);
          } else {
            onStatus('offline');
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        })
        .catch(() => {
          if (!closed) {
            onStatus('offline');
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        });
    };
  };

  connect();

  return () => {
    closed = true;
    if (reconnectTimer) window.clearTimeout(reconnectTimer);
    source?.close();
  };
}
