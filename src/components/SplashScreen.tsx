import React, { useEffect, useState } from 'react';
import { EmbossedLogo } from './EmbossedLogo';
import type { TimePhase } from '../types/school';

interface SplashScreenProps {
  phase: TimePhase;
  isSunday: boolean;
  onFinish: () => void;
}

/**
 * Animated splash screen:
 * - School assets (open book, pencil, ruler, graduation cap, chalk, compass star)
 *   converge toward the center and assemble into the custom embossed SVG crest.
 * - Tap anywhere to skip immediately.
 * - Exits with a crisp 3D book page-turn transition into the Home portal.
 */
export const SplashScreen: React.FC<SplashScreenProps> = ({ phase, isSunday, onFinish }) => {
  const [turning, setTurning] = useState(false);

  const triggerTurn = React.useCallback(() => {
    setTurning((prev) => {
      if (prev) return prev;
      window.setTimeout(onFinish, 880);
      return true;
    });
  }, [onFinish]);

  useEffect(() => {
    const autoTimer = window.setTimeout(triggerTurn, 5200);
    return () => window.clearTimeout(autoTimer);
  }, [triggerTurn]);

  const bgGradient =
    phase === 'night'
      ? 'from-[#04142b] via-[#072754] to-[#0f346e]'
      : phase === 'evening'
      ? 'from-[#fff7ed] via-[#dbeafe] to-[#bfdbfe]'
      : phase === 'morning'
      ? 'from-[#fffbeb] via-[#eff6ff] to-[#dbeafe]'
      : 'from-[#f0f7ff] via-[#ffffff] to-[#fef3c7]/70';

  const onDark = phase === 'night';

  return (
    <div
      className="fixed inset-0 z-50 page-turn-stage overflow-hidden cursor-pointer select-none"
      onClick={triggerTurn}
      role="button"
      tabIndex={0}
      aria-label="Tap anywhere to skip intro and open H.K. Hind Public School"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') triggerTurn();
      }}
    >
      {/* Underlying subtle warm home preview glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#072754] via-[#1d4ed8]/85 to-[#f39c12]/35" />

      {/* Turning Book Page Sheet */}
      <div
        className={`page-turn-sheet relative w-full h-full flex flex-col items-center justify-center px-6 bg-gradient-to-br ${bgGradient} ${
          turning ? 'animate-page-turn' : ''
        }`}
      >
        {/* Subtle book spine shadow on left edge */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-[#072754]/18 to-transparent" />
        {/* Subtle page curl edge highlight on right */}
        <div className="pointer-events-none absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-amber-500/20 to-transparent" />

        {/* Ambient radial sun glow */}
        <div
          className="pointer-events-none absolute h-[480px] w-[480px] rounded-full blur-3xl opacity-55"
          style={{
            background: onDark
              ? 'radial-gradient(circle, rgba(251,191,36,0.28), rgba(29,78,216,0.2) 55%, transparent 72%)'
              : 'radial-gradient(circle, rgba(251,191,36,0.34), rgba(59,130,246,0.16) 55%, transparent 72%)',
          }}
        />

        {/* Converging School Assets orbiting into the embossed crest */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
          {/* Pencil (top-left) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-12 w-12 sm:h-14 sm:w-14 text-amber-500"
            style={{ ['--tx' as string]: '-180px', ['--ty' as string]: '-140px', ['--rot' as string]: '-32deg', animationDelay: '0.05s' }}
          >
            <path d="M12 48l6-2 28-28-4-4-28 28-2 6z" fill="#F59E0B" stroke="#072754" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M42 14l4-4 6 6-4 4z" fill="#FDE047" stroke="#072754" strokeWidth="2.5" />
            <path d="M12 48l4-1-3-3-1 4z" fill="#072754" />
          </svg>

          {/* Open Book (top-right) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-14 w-14 sm:h-16 sm:w-16"
            style={{ ['--tx' as string]: '185px', ['--ty' as string]: '-130px', ['--rot' as string]: '22deg', animationDelay: '0.18s' }}
          >
            <path d="M8 20c10-4 18-2 24 4 6-6 14-8 24-4v26c-10-4-18-2-24 4-6-6-14-8-24-4V20z" fill="#FFFFFF" stroke="#072754" strokeWidth="2.6" strokeLinejoin="round" />
            <line x1="32" y1="24" x2="32" y2="50" stroke="#F59E0B" strokeWidth="3" />
          </svg>

          {/* Graduation Cap (left) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-14 w-14 sm:h-16 sm:w-16"
            style={{ ['--tx' as string]: '-210px', ['--ty' as string]: '20px', ['--rot' as string]: '-16deg', animationDelay: '0.28s' }}
          >
            <polygon points="32,14 6,26 32,38 58,26" fill="#072754" stroke="#FBBF24" strokeWidth="2" />
            <path d="M18 32v10c4 5 24 5 28 0V32" fill="#1D4ED8" stroke="#072754" strokeWidth="2" />
            <line x1="54" y1="27" x2="54" y2="43" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          </svg>

          {/* Ruler (bottom-right) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-12 w-12 sm:h-14 sm:w-14"
            style={{ ['--tx' as string]: '195px', ['--ty' as string]: '115px', ['--rot' as string]: '36deg', animationDelay: '0.12s' }}
          >
            <rect x="8" y="22" width="48" height="20" rx="4" fill="#FDE68A" stroke="#072754" strokeWidth="2.5" />
            {[16, 24, 32, 40, 48].map((x) => (
              <line key={x} x1={x} y1="22" x2={x} y2="31" stroke="#072754" strokeWidth="2" />
            ))}
          </svg>

          {/* Chalk & Star (bottom-left) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-11 w-11 sm:h-13 sm:w-13"
            style={{ ['--tx' as string]: '-165px', ['--ty' as string]: '135px', ['--rot' as string]: '-28deg', animationDelay: '0.22s' }}
          >
            <polygon
              points="32,8 39,23 56,25 43,36 47,53 32,44 17,53 21,36 8,25 25,23"
              fill="#FBBF24"
              stroke="#072754"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </svg>

          {/* School Bell (top-center) */}
          <svg
            viewBox="0 0 64 64"
            className="hk-converge-asset absolute h-11 w-11"
            style={{ ['--tx' as string]: '0px', ['--ty' as string]: '-195px', ['--rot' as string]: '14deg', animationDelay: '0.35s' }}
          >
            <path d="M32 10c-9 0-16 7-16 17v11l-5 6h42l-5-6V27c0-10-7-17-16-17z" fill="#F59E0B" stroke="#072754" strokeWidth="2.5" />
            <circle cx="32" cy="48" r="5" fill="#072754" />
          </svg>
        </div>

        {/* Center Glassmorphic Crest Showcase */}
        <div
          className={`relative z-10 w-full max-w-[390px] sm:max-w-[440px] rounded-[36px] px-7 py-8 sm:px-9 sm:py-10 text-center ${
            onDark ? 'night-glass' : 'glass-strong'
          }`}
        >
          {/* Decorative corner brass/gold accents */}
          <span className="absolute top-3.5 left-3.5 h-3 w-3 rounded-tl-lg border-t-2 border-l-2 border-amber-400/80" />
          <span className="absolute top-3.5 right-3.5 h-3 w-3 rounded-tr-lg border-t-2 border-r-2 border-amber-400/80" />
          <span className="absolute bottom-3.5 left-3.5 h-3 w-3 rounded-bl-lg border-b-2 border-l-2 border-amber-400/80" />
          <span className="absolute bottom-3.5 right-3.5 h-3 w-3 rounded-br-lg border-b-2 border-r-2 border-amber-400/80" />

          <EmbossedLogo animated onDark={onDark} className="w-full h-auto mx-auto" />

          <div
            className={`mt-4 inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] ${
              onDark
                ? 'bg-amber-400/15 text-amber-200 border border-amber-300/30'
                : 'bg-[#072754]/6 text-[#072754] border border-[#072754]/12'
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
            {isSunday ? 'Sunday Holiday Edition' : 'Vidhipur · Bisawar · Hathras'}
          </div>
        </div>

        {/* Bottom tap-to-skip cue */}
        <div
          className={`relative z-10 mt-8 flex flex-col items-center gap-2 text-xs font-semibold tracking-wider uppercase ${
            onDark ? 'text-blue-200/80' : 'text-[#072754]/70'
          }`}
        >
          <div className="h-1 w-36 overflow-hidden rounded-full bg-[#072754]/12">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1d4ed8] via-[#f59e0b] to-[#fbbf24]"
              style={{ width: '100%', transition: 'transform 5s linear', transformOrigin: 'left center' }}
            />
          </div>
          <span>Tap anywhere to turn the page →</span>
        </div>
      </div>
    </div>
  );
};
