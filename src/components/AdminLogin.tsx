import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck, User, Volume2, VolumeX } from 'lucide-react';
import type { ActiveSession, SchoolDB, TimePhase } from '../types/school';
import { EmbossedLogo } from './EmbossedLogo';
import { playChalkTap, playSuccessChime } from '../utils/sounds';

interface AdminLoginProps {
  db: SchoolDB;
  phase: TimePhase;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBack: () => void;
  onSetupAdmin: (adminId: string, password: string) => void;
  onLoginSuccess: (session: ActiveSession, remember: boolean) => void;
}

/**
 * Wooden-framed classroom blackboard login for Principal / Admin.
 * - Never displays the username/Admin ID above the form.
 * - Plays authentic chalk-on-slate scratch & typing audio as characters are entered.
 * - Animates a glowing chalk tip bouncing at the active input field while typing.
 * - Supports first-time Admin setup persisted to Firebase RTDB.
 */
export const AdminLogin: React.FC<AdminLoginProps> = ({
  db,
  phase,
  soundEnabled,
  onToggleSound,
  onBack,
  onSetupAdmin,
  onLoginSuccess,
}) => {
  const isSetup = db.auth.admin.setupDone && Boolean(db.auth.admin.password);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');
  const [activeField, setActiveField] = useState<'user' | 'pass' | 'confirm' | null>(null);
  const [writingPulse, setWritingPulse] = useState(0);
  const userRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    userRef.current?.focus();
  }, []);

  const triggerChalk = () => {
    playChalkTap();
    setWritingPulse((p) => p + 1);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const idClean = username.trim().toUpperCase();
    const pwClean = password.trim();

    if (!isSetup) {
      if (idClean.length < 3) {
        setError('Enter an Admin ID (at least 3 letters).');
        return;
      }
      if (pwClean.length < 4) {
        setError('Create a password (at least 4 characters).');
        return;
      }
      if (pwClean !== confirmPw.trim()) {
        setError('Passwords do not match.');
        return;
      }
      playSuccessChime();
      onSetupAdmin(idClean, pwClean);
      onLoginSuccess({ role: 'admin', id: idClean, name: 'Principal' }, remember);
      return;
    }

    const expectedId = (db.auth.admin.id || '').trim().toUpperCase();
    if (idClean !== expectedId || pwClean !== db.auth.admin.password) {
      setError('Incorrect username or password. Please try again.');
      return;
    }
    playSuccessChime();
    onLoginSuccess({ role: 'admin', id: expectedId, name: 'Principal' }, remember);
  };

  const onDark = phase === 'night';

  return (
    <div className="mx-auto max-w-xl px-4 pt-6 pb-16 sm:pt-10 animate-fade-up">
      {/* Top back bar */}
      <div className="mb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
            onDark
              ? 'night-glass text-white hover:bg-white/15'
              : 'glass-strong text-[#072754] hover:bg-amber-50'
          }`}
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Campus Doors
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
            onDark ? 'night-glass text-amber-200' : 'glass-strong text-[#072754]'
          }`}
        >
          {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-60" />}
          Chalk Sound {soundEnabled ? 'On' : 'Off'}
        </button>
      </div>

      {/* Wooden Framed Blackboard Login */}
      <div className="relative rounded-[30px] p-3 sm:p-4 chalkboard-frame">
        {/* Decorative tiny crest pinned to top center of frame */}
        <div className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 h-11 w-11 rounded-full bg-white shadow-lg ring-2 ring-amber-400 flex items-center justify-center p-1">
          <EmbossedLogo compact className="h-full w-full" />
        </div>

        <div className="relative rounded-[20px] chalkboard-surface px-5 pt-9 pb-7 sm:px-9 sm:pt-10 sm:pb-8 text-white overflow-hidden">
          {/* Chalk dust texture accent */}
          <div
            className="pointer-events-none absolute -top-12 -left-10 h-36 w-52 rounded-full blur-3xl opacity-15"
            style={{ background: '#ffffff' }}
          />
          <div
            className="pointer-events-none absolute bottom-0 right-0 h-28 w-40 rounded-full blur-2xl opacity-10"
            style={{ background: '#fde68a' }}
          />

          {/* Heading — NO username printed above! */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.24em] text-amber-300/90 mb-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              {isSetup ? 'Principal Office' : 'First-Time Principal Setup'}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              {isSetup ? 'Admin Sign In' : 'Set Principal Login'}
            </h1>
            <p className="mt-1 text-xs text-emerald-100/75">
              {isSetup
                ? 'Write your credentials on the board to enter.'
                : 'Create your Admin ID and password (synced to all devices).'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username Input on Chalkboard */}
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-200/90">
                <span>Username</span>
                {activeField === 'user' && (
                  <span
                    key={`chalk_u_${writingPulse}`}
                    className="animate-chalk-write inline-flex items-center gap-1 text-[10px] text-white/85 normal-case tracking-normal"
                  >
                    <span className="inline-block h-1.5 w-5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]" />
                    writing…
                  </span>
                )}
              </span>
              <div className="relative flex items-center">
                <User className="absolute left-3.5 h-4 w-4 text-amber-200/80" />
                <input
                  ref={userRef}
                  type="text"
                  autoComplete="username"
                  value={username}
                  onFocus={() => setActiveField('user')}
                  onBlur={() => setActiveField(null)}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    triggerChalk();
                  }}
                  placeholder={isSetup ? 'Enter username' : 'Choose Admin ID'}
                  className="w-full rounded-xl border-b-2 border-dashed border-white/55 bg-white/8 pl-10 pr-4 py-3 text-base font-semibold tracking-wider text-white placeholder:text-white/40 focus:border-amber-300 focus:bg-white/12 focus:outline-none transition-all"
                />
              </div>
            </label>

            {/* Password Input on Chalkboard */}
            <label className="block">
              <span className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-200/90">
                <span>Password</span>
                {activeField === 'pass' && (
                  <span
                    key={`chalk_p_${writingPulse}`}
                    className="animate-chalk-write inline-flex items-center gap-1 text-[10px] text-white/85 normal-case tracking-normal"
                  >
                    <span className="inline-block h-1.5 w-5 rounded-full bg-amber-100 shadow-[0_0_6px_rgba(254,243,199,0.85)]" />
                    writing…
                  </span>
                )}
              </span>
              <div className="relative flex items-center">
                <Lock className="absolute left-3.5 h-4 w-4 text-amber-200/80" />
                <input
                  type={showPw ? 'text' : 'password'}
                  autoComplete={isSetup ? 'current-password' : 'new-password'}
                  value={password}
                  onFocus={() => setActiveField('pass')}
                  onBlur={() => setActiveField(null)}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    triggerChalk();
                  }}
                  placeholder={isSetup ? 'Enter password' : 'Create password'}
                  className="w-full rounded-xl border-b-2 border-dashed border-white/55 bg-white/8 pl-10 pr-11 py-3 text-base font-semibold tracking-wider text-white placeholder:text-white/40 focus:border-amber-300 focus:bg-white/12 focus:outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 p-1 text-white/70 hover:text-amber-300 cursor-pointer"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            {/* Confirm Password (first-time setup only) */}
            {!isSetup && (
              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-200/90">
                  <span>Confirm Password</span>
                  {activeField === 'confirm' && (
                    <span
                      key={`chalk_c_${writingPulse}`}
                      className="animate-chalk-write inline-flex items-center gap-1 text-[10px] text-white/85 normal-case tracking-normal"
                    >
                      <span className="inline-block h-1.5 w-5 rounded-full bg-white shadow-[0_0_6px_rgba(255,255,255,0.85)]" />
                      writing…
                    </span>
                  )}
                </span>
                <div className="relative flex items-center">
                  <Lock className="absolute left-3.5 h-4 w-4 text-amber-200/80" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={confirmPw}
                    onFocus={() => setActiveField('confirm')}
                    onBlur={() => setActiveField(null)}
                    onChange={(e) => {
                      setConfirmPw(e.target.value);
                      triggerChalk();
                    }}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border-b-2 border-dashed border-white/55 bg-white/8 pl-10 pr-4 py-3 text-base font-semibold tracking-wider text-white placeholder:text-white/40 focus:border-amber-300 focus:bg-white/12 focus:outline-none transition-all"
                  />
                </div>
              </label>
            )}

            <div className="flex items-center justify-between pt-1 text-xs">
              <label className="inline-flex items-center gap-2 text-emerald-50/85 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded accent-amber-400"
                />
                Remember on this device
              </label>
              <span className="text-[11px] text-amber-200/75 italic">Firebase Live</span>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300/60 bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-100">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full mt-2 rounded-2xl bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#f59e0b] py-3.5 text-sm font-extrabold uppercase tracking-wider text-[#072754] shadow-lg shadow-amber-900/30 transition-all hover:brightness-105 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
            >
              {isSetup ? 'Enter Principal Office →' : 'Save Login & Enter →'}
            </button>
          </form>
        </div>

        {/* Chalk Tray with Animated Chalk Sticks & Duster */}
        <div className="mt-2.5 flex items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <span
              key={`tray_${writingPulse}`}
              className={`h-2 w-10 rounded-full bg-white shadow ${writingPulse ? 'animate-chalk-write' : ''}`}
            />
            <span className="h-2 w-7 rounded-full bg-amber-200 shadow" />
            <span className="h-2 w-6 rounded-full bg-sky-200 shadow" />
          </div>
          <div className="flex items-center overflow-hidden rounded-md shadow-md border border-amber-950/40">
            <span className="h-3 w-14 bg-[#a16207]" />
            <span className="h-3 w-2.5 bg-[#fef3c7]" />
          </div>
        </div>
      </div>

      {/* Subtle Classroom Desk Motif Underneath */}
      <div className="mx-auto mt-4 h-3 w-4/5 rounded-b-xl bg-gradient-to-r from-[#5c3618] via-[#8b5a2b] to-[#5c3618] opacity-60 shadow-lg" />
    </div>
  );
};
