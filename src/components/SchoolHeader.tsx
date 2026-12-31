import React, { useEffect, useRef, useState } from 'react';
import { Bell, Clock, MapPin, Sun, Moon, Sunset, CalendarOff, Volume2, VolumeX, Cloud, CloudOff, ShieldAlert } from 'lucide-react';
import type { PreviewMode, SchoolStatus, TimePhase } from '../types/school';
import type { SyncStatus } from '../services/firebaseRTDB';
import { EmbossedLogo } from './EmbossedLogo';
import { playSchoolBell } from '../utils/sounds';

interface SchoolHeaderProps {
  now: Date;
  phase: TimePhase;
  status: SchoolStatus;
  previewMode: PreviewMode;
  onChangePreview: (mode: PreviewMode) => void;
  mapsUrl: string;
  schoolName: string;
  soundEnabled: boolean;
  onToggleSound: () => void;
  syncStatus?: SyncStatus;
  leftAction?: React.ReactNode;
  rightExtra?: React.ReactNode;
}

const PREVIEW_OPTIONS: Array<{ mode: PreviewMode; label: string; icon: React.ReactNode }> = [
  { mode: 'live', label: 'Live Clock', icon: <Clock className="h-3.5 w-3.5" /> },
  { mode: 'morning', label: 'Morning (8:15 AM)', icon: <Sun className="h-3.5 w-3.5 text-amber-500" /> },
  { mode: 'day', label: 'Day Open (11:30 AM)', icon: <Sun className="h-3.5 w-3.5 text-sky-500" /> },
  { mode: 'closed', label: 'Closed (3:30 PM)', icon: <Sunset className="h-3.5 w-3.5 text-orange-500" /> },
  { mode: 'night', label: 'Night (9:00 PM)', icon: <Moon className="h-3.5 w-3.5 text-indigo-400" /> },
  { mode: 'sunday', label: 'Sunday Holiday', icon: <CalendarOff className="h-3.5 w-3.5 text-amber-600" /> },
];

export const SchoolHeader: React.FC<SchoolHeaderProps> = ({
  now,
  phase,
  status,
  previewMode,
  onChangePreview,
  mapsUrl,
  schoolName,
  soundEnabled,
  onToggleSound,
  syncStatus = 'live',
  leftAction,
  rightExtra,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellRinging, setBellRinging] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const onDark = phase === 'night';

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const hours24 = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const ampm = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = String(hours24 % 12 === 0 ? 12 : hours24 % 12).padStart(2, '0');

  const dateStr = now.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const handleClockClick = () => {
    playSchoolBell();
    setBellRinging(false);
    window.requestAnimationFrame(() => {
      setBellRinging(true);
      window.setTimeout(() => setBellRinging(false), 1000);
    });
    setMenuOpen((o) => !o);
  };

  const statusPill =
    status === 'holiday'
      ? { text: 'Sunday Holiday', cls: 'bg-amber-400/20 text-amber-700 border-amber-400/40 dark-text-amber' }
      : status === 'closed'
      ? { text: 'Closed', cls: 'bg-rose-500/15 text-rose-700 border-rose-400/35' }
      : status === 'half'
      ? { text: 'Late · Half Day', cls: 'bg-amber-500/15 text-amber-800 border-amber-400/40' }
      : { text: 'School Open', cls: 'bg-emerald-500/15 text-emerald-700 border-emerald-400/35' };

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-5 sm:pt-3">
      <div
        className={`mx-auto max-w-6xl rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 flex items-center justify-between gap-2 transition-colors ${
          onDark ? 'night-glass text-white' : 'glass-strong text-[#072754]'
        }`}
      >
        {/* Left: Optional Hamburger + Embossed Logo & School Name -> Google Maps */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          {leftAction}
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open H.K. Hind Public School location in Google Maps"
            className="group flex items-center gap-2.5 rounded-xl px-1.5 py-1 transition-all hover:bg-amber-400/15 min-w-0"
          >
            <div className="shrink-0 h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-white/90 shadow-sm ring-1 ring-amber-400/40 flex items-center justify-center p-1 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-2">
              <EmbossedLogo compact className="h-full w-full" />
            </div>
            <div className="min-w-0 leading-tight">
              <div
                className={`font-display font-bold text-sm sm:text-base truncate tracking-tight ${
                  onDark ? 'text-white' : 'text-[#072754]'
                }`}
              >
                {schoolName}
              </div>
              <div
                className={`flex items-center gap-1 text-[10px] sm:text-[11px] font-medium ${
                  onDark ? 'text-amber-200/90' : 'text-amber-700'
                }`}
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="truncate">Tap for Location · Maps</span>
              </div>
            </div>
          </a>
        </div>

        {/* Right: Optional Action + Sound Toggle + Live Glass Clock (rings bell on click!) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {rightExtra}

          {/* Subtle Cloud Sync Indicator Icon */}
          <span
            title={
              syncStatus === 'live'
                ? 'Firebase Realtime Database Connected'
                : syncStatus === 'permission_denied'
                ? 'Firebase Rules Locked — open Realtime Database Rules to allow sync'
                : syncStatus === 'connecting'
                ? 'Connecting to Firebase...'
                : 'Offline — using saved local copy'
            }
            className={`hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-xl border text-xs ${
              syncStatus === 'live'
                ? onDark
                  ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : syncStatus === 'permission_denied'
                ? 'bg-rose-50 border-rose-300 text-rose-600'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            {syncStatus === 'live' ? (
              <Cloud className="h-4 w-4" />
            ) : syncStatus === 'permission_denied' ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <CloudOff className="h-4 w-4" />
            )}
          </span>

          {/* Sound Toggle */}
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute school bell & chalk sounds' : 'Enable school bell & chalk sounds'}
            aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
            className={`h-8 w-8 sm:h-9 sm:w-9 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
              onDark
                ? 'bg-white/10 border-white/20 text-amber-200 hover:bg-white/20'
                : 'bg-white/80 border-[#072754]/12 text-[#072754] hover:bg-amber-50'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-60" />}
          </button>

          {/* Live Clock & School Bell Button */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={handleClockClick}
              title="Click to ring school bell & preview day/night mode"
              className={`group flex items-center gap-2 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-1.5 border transition-all cursor-pointer ${
                onDark
                  ? 'bg-white/10 border-amber-300/35 hover:bg-white/18 text-white'
                  : 'bg-white/85 border-amber-400/45 hover:bg-amber-50/90 text-[#072754] shadow-sm'
              }`}
            >
              <Bell
                className={`h-4 w-4 text-amber-500 shrink-0 ${
                  bellRinging ? 'animate-bell-swing' : 'group-hover:rotate-12 transition-transform'
                }`}
              />
              <div className="text-right leading-none">
                <div className="font-mono-num text-xs sm:text-sm font-bold tracking-tight flex items-center justify-end gap-0.5">
                  <span>{hours12}</span>
                  <span className="text-amber-500 animate-pulse">:</span>
                  <span>{minutes}</span>
                  <span className="hidden sm:inline text-amber-500">:</span>
                  <span key={seconds} className="hidden sm:inline animate-digit-flip text-[11px] opacity-80">
                    {seconds}
                  </span>
                  <span className="ml-1 text-[10px] font-extrabold text-amber-600">{ampm}</span>
                </div>
                <div className={`mt-0.5 text-[10px] font-medium ${onDark ? 'text-blue-200' : 'text-slate-600'}`}>
                  {dateStr}
                </div>
              </div>
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl glass-strong p-2 shadow-2xl border border-amber-300/50 animate-scale-in z-50 text-[#072754]">
                <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-200/80 mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Campus Preview
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${statusPill.cls}`}>
                    {statusPill.text}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {PREVIEW_OPTIONS.map((opt) => (
                    <button
                      key={opt.mode}
                      type="button"
                      onClick={() => {
                        onChangePreview(opt.mode);
                        setMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        previewMode === opt.mode
                          ? 'bg-[#072754] text-white'
                          : 'hover:bg-amber-50 text-[#072754]'
                      }`}
                    >
                      {opt.icon}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
                <div className="mt-1.5 pt-1.5 border-t border-slate-200/80 px-2.5 text-[10px] text-slate-500">
                  Tip: Tap the clock anytime to ring the school bell!
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
