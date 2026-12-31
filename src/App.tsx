import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, ShieldAlert } from 'lucide-react';
import { AdminLogin } from './components/AdminLogin';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { EmbossedLogo } from './components/EmbossedLogo';
import { HomePortal } from './components/HomePortal';
import { SchoolHeader } from './components/SchoolHeader';
import { SplashScreen } from './components/SplashScreen';
import { AdminPortal } from './components/admin/AdminPortal';
import { UserPortal } from './components/user/UserPortal';
import { useLiveClock } from './hooks/useLiveClock';
import {
  FIREBASE_RTDB_URL,
  patchSlicesToRTDB,
  pushFullDBToRTDB,
  subscribeSchoolRTDB,
} from './services/firebaseRTDB';
import type { SyncStatus } from './services/firebaseRTDB';
import { loadDB, loadSession, saveDB, saveSession } from './services/storage';
import type { ActiveSession, PreviewMode, SchoolDB } from './types/school';
import { setSoundEnabled } from './utils/sounds';

type Route = 'splash' | 'home' | 'admin-login' | 'admin' | 'user';

interface PrintPayload {
  title: string;
  rows: Array<{ label: string; value: string }>;
}

const SLICE_KEYS: Array<keyof SchoolDB> = [
  'students',
  'teachers',
  'drivers',
  'staffRoles',
  'customStaff',
  'att',
  'stamps',
  'exams',
  'tt',
  'holidays',
  'cal',
  'syl',
  'marks',
  'plan',
  'rpub',
  'vehicles',
  'leaves',
  'items',
  'issues',
  'fees',
  'expenses',
  'notices',
  'diaryMeta',
  'diarySent',
  'auth',
  'settings',
];

export default function App() {
  const [db, setDb] = useState<SchoolDB>(() => loadDB());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [session, setSession] = useState<ActiveSession | null>(() => loadSession());
  const [route, setRoute] = useState<Route>('splash');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('live');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [printData, setPrintData] = useState<PrintPayload | null>(null);
  const [walkthrough, setWalkthrough] = useState<string | null>(null);

  const dbRef = useRef<SchoolDB>(db);
  dbRef.current = db;

  const clock = useLiveClock(db.settings, previewMode);

  // Sync Web Audio sound toggle with DB setting
  useEffect(() => {
    setSoundEnabled(db.settings.soundEnabled !== false);
  }, [db.settings.soundEnabled]);

  // Subscribe to live Firebase Realtime Database SSE updates
  useEffect(() => {
    const unsubscribe = subscribeSchoolRTDB(
      (remoteDB) => {
        setDb(remoteDB);
        saveDB(remoteDB);
      },
      (status) => {
        setSyncStatus(status);
      }
    );
    return unsubscribe;
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Update DB locally + patch only changed slices to Firebase RTDB
  const handleUpdateDB = useCallback((updater: (draft: SchoolDB) => SchoolDB) => {
    setDb((prev) => {
      const next = updater(prev);
      next.updated = new Date().toISOString();
      saveDB(next);

      const diff: Partial<SchoolDB> = {};
      SLICE_KEYS.forEach((key) => {
        if (next[key] !== prev[key]) {
          (diff as Record<string, unknown>)[key] = next[key];
        }
      });
      if (Object.keys(diff).length > 0) {
        patchSlicesToRTDB(diff).then((st) => {
          setSyncStatus(st);
          if (st === 'permission_denied') {
            showToast('Firebase Rules locked — check Realtime Database Rules');
          }
        });
      }
      return next;
    });
  }, [showToast]);

  // Full DB replace (used on restore backup / clear all)
  const handleReplaceDB = useCallback((next: SchoolDB) => {
    saveDB(next);
    setDb(next);
    pushFullDBToRTDB(next).then((st) => setSyncStatus(st));
  }, []);

  // Walkthrough doorway zoom transition
  const navigateWithWalkthrough = useCallback((target: Route, label: string) => {
    setWalkthrough(label);
    window.setTimeout(() => {
      setRoute(target);
      window.scrollTo({ top: 0 });
    }, 340);
    window.setTimeout(() => {
      setWalkthrough(null);
    }, 700);
  }, []);

  const handleEnterAdmin = () => {
    if (session?.role === 'admin') {
      navigateWithWalkthrough('admin', 'Principal Office');
    } else {
      navigateWithWalkthrough('admin-login', 'Principal Office');
    }
  };

  const handleEnterUser = () => {
    navigateWithWalkthrough('user', 'Staff Classroom Wing');
  };

  const handleLoginSuccess = (newSession: ActiveSession, remember: boolean) => {
    saveSession(newSession, remember);
    setSession(newSession);
    if (newSession.role === 'admin') {
      setRoute('admin');
      showToast('Welcome back, Principal!');
    } else {
      setRoute('user');
      showToast(`Signed in as ${newSession.name}`);
    }
  };

  const handleLogout = () => {
    saveSession(null, false);
    setSession(null);
    setDrawerOpen(false);
    setRoute('home');
    showToast('Signed out');
  };

  const handleSetupAdmin = (adminId: string, password: string) => {
    handleUpdateDB((draft) => ({
      ...draft,
      auth: {
        ...draft.auth,
        admin: { id: adminId, password, setupDone: true },
      },
    }));
  };

  const handleToggleSound = () => {
    const nextEnabled = !(db.settings.soundEnabled !== false);
    setSoundEnabled(nextEnabled);
    handleUpdateDB((draft) => ({
      ...draft,
      settings: { ...draft.settings, soundEnabled: nextEnabled },
    }));
    showToast(nextEnabled ? 'School bell & chalk sounds ON' : 'Sounds muted');
  };

  const handlePrint = useCallback((title: string, rows: Array<{ label: string; value: string }>) => {
    setPrintData({ title, rows });
    window.setTimeout(() => window.print(), 180);
  }, []);

  // Show Splash screen first with 3D book page-turn exit
  if (route === 'splash') {
    return (
      <SplashScreen
        phase={clock.phase}
        isSunday={clock.isSunday}
        onFinish={() => setRoute('home')}
      />
    );
  }

  return (
    <div className="relative min-h-svh flex flex-col">
      {/* Live Time-of-Day Animated Sky & School Motifs Backdrop */}
      <AmbientBackdrop phase={clock.phase} isSunday={clock.isSunday} />

      {/* Walkthrough Door Zoom Overlay */}
      {walkthrough && (
        <div className="fixed inset-0 z-[60] pointer-events-none flex items-center justify-center overflow-hidden">
          <div
            className="animate-walkthrough h-[60vmax] w-[60vmax] rounded-full"
            style={{
              background:
                'radial-gradient(circle, rgba(254,243,199,0.96) 0%, rgba(245,158,11,0.55) 45%, rgba(7,39,84,0.85) 100%)',
            }}
          />
          <span className="absolute font-display text-2xl sm:text-3xl font-bold text-[#072754] drop-shadow">
            Entering {walkthrough}…
          </span>
        </div>
      )}

      {/* Persistent Glass Header (Embossed SVG Logo -> Google Maps, Clock -> School Bell!) */}
      <SchoolHeader
        now={clock.now}
        phase={clock.phase}
        status={clock.status}
        previewMode={previewMode}
        onChangePreview={setPreviewMode}
        mapsUrl={db.settings.mapsUrl}
        schoolName={db.settings.schoolName}
        soundEnabled={db.settings.soundEnabled !== false}
        onToggleSound={handleToggleSound}
        syncStatus={syncStatus}
        leftAction={
          route === 'admin' ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className={`lg:hidden h-9 w-9 rounded-xl flex items-center justify-center cursor-pointer ${
                clock.phase === 'night'
                  ? 'bg-white/10 text-white'
                  : 'bg-[#072754]/8 text-[#072754] hover:bg-amber-100'
              }`}
            >
              <Menu className="h-5 w-5" />
            </button>
          ) : undefined
        }
      />

      {/* Helpful notice only if Firebase RTDB rules are locked */}
      {syncStatus === 'permission_denied' && (
        <div className="mx-auto max-w-5xl w-full px-4 pt-3">
          <div className="rounded-2xl bg-rose-50/95 border border-rose-300 px-4 py-2.5 text-xs text-rose-800 flex items-center gap-2 shadow-sm">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Firebase Realtime Database rules locked ({FIREBASE_RTDB_URL}). Enable read/write in Firebase Console → Realtime Database → Rules so all devices sync live.
            </span>
          </div>
        </div>
      )}

      {/* Active Route View */}
      <div className="flex-1">
        {route === 'home' && (
          <HomePortal
            phase={clock.phase}
            status={clock.status}
            startTime={db.settings.startTime}
            lockTime={db.settings.lock}
            cutoffTime={db.settings.cutoff}
            schoolName={db.settings.schoolName}
            address={db.settings.address}
            isSunday={clock.isSunday}
            onEnterAdmin={handleEnterAdmin}
            onEnterUser={handleEnterUser}
            totalStaffRoles={db.staffRoles.length}
          />
        )}

        {route === 'admin-login' && (
          <AdminLogin
            db={db}
            phase={clock.phase}
            soundEnabled={db.settings.soundEnabled !== false}
            onToggleSound={handleToggleSound}
            onBack={() => setRoute('home')}
            onSetupAdmin={handleSetupAdmin}
            onLoginSuccess={handleLoginSuccess}
          />
        )}

        {route === 'admin' && (
          <AdminPortal
            db={db}
            clock={clock}
            syncStatus={syncStatus}
            drawerOpen={drawerOpen}
            onCloseDrawer={() => setDrawerOpen(false)}
            onHome={() => setRoute('home')}
            onLogout={handleLogout}
            onUpdateDB={handleUpdateDB}
            onReplaceDB={handleReplaceDB}
            onToast={showToast}
            onPrint={handlePrint}
          />
        )}

        {route === 'user' && (
          <UserPortal
            db={db}
            clock={clock}
            session={session}
            onLogin={handleLoginSuccess}
            onLogout={handleLogout}
            onHome={() => setRoute('home')}
            onUpdateDB={handleUpdateDB}
            onToast={showToast}
          />
        )}
      </div>

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] rounded-2xl bg-[#072754] text-white px-5 py-3 text-xs sm:text-sm font-semibold shadow-2xl border border-amber-400/50 animate-scale-in max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}

      {/* Printable Fee Receipt / Report Card using custom Embossed SVG Logo */}
      {printData && (
        <div id="print-area" className="hidden">
          <div style={{ textAlign: 'center', marginBottom: '20px', borderBottom: '2px solid #072754', paddingBottom: '12px' }}>
            <div style={{ width: '96px', margin: '0 auto 8px' }}>
              <EmbossedLogo compact />
            </div>
            <h1 style={{ fontSize: '22px', fontWeight: 800, color: '#072754', margin: 0 }}>
              {db.settings.schoolName}
            </h1>
            <p style={{ fontSize: '12px', color: '#475569', margin: '4px 0 0' }}>
              {db.settings.address}
            </p>
            <h2 style={{ fontSize: '16px', fontWeight: 700, marginTop: '12px', color: '#0f172a' }}>
              {printData.title}
            </h2>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <tbody>
              {printData.rows.map((r, i) => (
                <tr key={i} style={{ borderBottom: '1px solid #cbd5e1' }}>
                  <td style={{ padding: '8px', fontWeight: 600, color: '#334155' }}>{r.label}</td>
                  <td style={{ padding: '8px', textAlign: 'right', color: '#0f172a' }}>{r.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
