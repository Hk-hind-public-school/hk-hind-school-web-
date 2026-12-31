import React from 'react';
import type { TimePhase } from '../types/school';

interface AmbientBackdropProps {
  phase: TimePhase;
  isSunday?: boolean;
}

const STARS = [
  { top: '8%', left: '12%', size: 2.5, delay: '0s' },
  { top: '14%', left: '28%', size: 2, delay: '0.6s' },
  { top: '9%', left: '54%', size: 3, delay: '1.1s' },
  { top: '18%', left: '72%', size: 2.5, delay: '0.3s' },
  { top: '11%', left: '86%', size: 2, delay: '1.5s' },
  { top: '26%', left: '19%', size: 2, delay: '0.9s' },
  { top: '24%', left: '41%', size: 1.8, delay: '1.8s' },
  { top: '28%', left: '65%', size: 2.2, delay: '0.4s' },
  { top: '22%', left: '91%', size: 2.8, delay: '1.2s' },
  { top: '34%', left: '8%', size: 2, delay: '2.1s' },
  { top: '36%', left: '81%', size: 2.2, delay: '0.7s' },
  { top: '6%', left: '68%', size: 1.9, delay: '1.4s' },
];

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({ phase, isSunday = false }) => {
  const skyClass =
    phase === 'night'
      ? 'from-[#030d1f] via-[#07214a] to-[#0f346e]'
      : phase === 'evening'
      ? 'from-[#1e3a8a] via-[#60a5fa]/45 to-[#fde68a]/85'
      : phase === 'morning'
      ? 'from-[#dbeafe] via-[#eff6ff] to-[#fef3c7]/80'
      : 'from-[#bfdbfe]/85 via-[#f0f7ff] to-[#ffffff]';

  const onDark = phase === 'night';

  return (
    <div
      className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-b transition-colors duration-1000 ${skyClass}`}
      aria-hidden="true"
    >
      {/* Subtle Golden & Royal Blue Ambient Orbs */}
      <div
        className="absolute -top-24 -left-24 h-80 w-80 rounded-full blur-3xl opacity-45"
        style={{ background: onDark ? 'rgba(29,78,216,0.35)' : 'rgba(251,191,36,0.28)' }}
      />
      <div
        className="absolute top-1/3 -right-24 h-96 w-96 rounded-full blur-3xl opacity-40"
        style={{ background: onDark ? 'rgba(245,158,11,0.22)' : 'rgba(29,78,216,0.18)' }}
      />

      {/* Morning Rising Sun */}
      {phase === 'morning' && (
        <div className="animate-sun-rise absolute top-20 left-[10%] sm:left-[14%]">
          <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-gradient-to-br from-[#fde047] via-[#fbbf24] to-[#f59e0b] shadow-[0_0_70px_rgba(251,191,36,0.7)]" />
          <div className="absolute -inset-6 rounded-full bg-amber-300/25 blur-xl" />
        </div>
      )}

      {/* Day High Sun */}
      {phase === 'day' && (
        <div className="absolute top-16 right-[10%] sm:right-[14%]">
          <div className="relative h-20 w-20 sm:h-24 sm:w-24 rounded-full bg-gradient-to-br from-[#fef08a] via-[#fbbf24] to-[#f59e0b] shadow-[0_0_80px_rgba(251,191,36,0.65)]" />
          <div className="absolute -inset-7 rounded-full bg-amber-200/30 blur-2xl" />
        </div>
      )}

      {/* Evening Sunset */}
      {phase === 'evening' && (
        <div className="absolute top-28 right-[12%] sm:right-[16%]">
          <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full bg-gradient-to-br from-[#fde047] via-[#f59e0b] to-[#ea580c] shadow-[0_0_90px_rgba(245,158,11,0.75)]" />
        </div>
      )}

      {/* Night Moon & Twinkling Stars */}
      {phase === 'night' && (
        <>
          <div className="absolute top-16 right-[10%] sm:right-[14%]">
            <svg viewBox="0 0 80 80" className="h-20 w-20 sm:h-24 sm:w-24 drop-shadow-[0_0_24px_rgba(253,230,138,0.5)]">
              <circle cx="40" cy="40" r="24" fill="#FEF3C7" />
              <circle cx="49" cy="34" r="20" fill="#07214a" />
            </svg>
          </div>
          {STARS.map((s, idx) => (
            <span
              key={idx}
              className="animate-twinkle absolute rounded-full bg-amber-100"
              style={{
                top: s.top,
                left: s.left,
                width: `${s.size}px`,
                height: `${s.size}px`,
                animationDelay: s.delay,
              }}
            />
          ))}
        </>
      )}

      {/* Soft Drifting Clouds (Morning, Day, Evening) */}
      {phase !== 'night' && (
        <>
          <svg
            viewBox="0 0 220 70"
            className="animate-cloud-slow absolute top-24 left-0 h-14 w-44 opacity-65"
          >
            <path
              d="M35 55h145a22 22 0 0 0 0-44 30 30 0 0 0-56-10A26 26 0 0 0 70 18a20 20 0 0 0-35 37z"
              fill="#FFFFFF"
            />
          </svg>
          <svg
            viewBox="0 0 220 70"
            className="animate-cloud-mid absolute top-44 left-0 h-11 w-36 opacity-50"
            style={{ animationDelay: '-18s' }}
          >
            <path
              d="M35 55h145a22 22 0 0 0 0-44 30 30 0 0 0-56-10A26 26 0 0 0 70 18a20 20 0 0 0-35 37z"
              fill="#FFFFFF"
            />
          </svg>
        </>
      )}

      {/* Floating Subtle School Vector Motifs (Books, Pencil, Ruler, Cap) */}
      <svg
        viewBox="0 0 64 64"
        className={`animate-float absolute bottom-20 left-[4%] h-16 w-16 sm:h-20 sm:w-20 ${
          onDark ? 'opacity-15 text-amber-300' : 'opacity-20 text-[#072754]'
        }`}
      >
        <path
          d="M8 20c10-4 18-2 24 4 6-6 14-8 24-4v26c-10-4-18-2-24 4-6-6-14-8-24-4V20z"
          fill="currentColor"
        />
        <line x1="32" y1="24" x2="32" y2="50" stroke="#F59E0B" strokeWidth="3" />
      </svg>

      <svg
        viewBox="0 0 64 64"
        className={`animate-float absolute top-[38%] right-[3%] h-14 w-14 sm:h-16 sm:w-16 ${
          onDark ? 'opacity-15 text-blue-200' : 'opacity-18 text-[#1d4ed8]'
        }`}
        style={{ animationDelay: '-2.2s' }}
      >
        <path d="M12 50l6-2 28-28-4-4-28 28-2 6z" fill="currentColor" />
        <path d="M42 16l4-4 6 6-4 4z" fill="#F59E0B" />
      </svg>

      <svg
        viewBox="0 0 64 64"
        className={`animate-float hidden sm:block absolute bottom-28 right-[8%] h-14 w-14 ${
          onDark ? 'opacity-15 text-amber-200' : 'opacity-18 text-[#072754]'
        }`}
        style={{ animationDelay: '-4s' }}
      >
        <polygon points="32,12 6,25 32,38 58,25" fill="currentColor" />
        <path d="M18 32v11c4 5 24 5 28 0V32" fill="#F59E0B" />
      </svg>

      <svg
        viewBox="0 0 64 64"
        className={`animate-float hidden sm:block absolute top-[55%] left-[6%] h-12 w-12 ${
          onDark ? 'opacity-15 text-amber-300' : 'opacity-16 text-amber-600'
        }`}
        style={{ animationDelay: '-1.5s' }}
      >
        <rect x="8" y="22" width="48" height="18" rx="4" fill="currentColor" />
        <line x1="18" y1="22" x2="18" y2="30" stroke="#072754" strokeWidth="2.5" />
        <line x1="28" y1="22" x2="28" y2="30" stroke="#072754" strokeWidth="2.5" />
        <line x1="38" y1="22" x2="38" y2="30" stroke="#072754" strokeWidth="2.5" />
        <line x1="48" y1="22" x2="48" y2="30" stroke="#072754" strokeWidth="2.5" />
      </svg>

      {/* Subtle Sunday Peaceful Golden Top Ribbon Glow */}
      {isSunday && (
        <div
          className="absolute inset-x-0 top-0 h-28 opacity-40"
          style={{ background: 'linear-gradient(180deg, rgba(251,191,36,0.45), transparent)' }}
        />
      )}

      {/* Rolling Horizon Ground Silhouette */}
      <svg
        viewBox="0 0 1440 160"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-28 sm:h-36 w-full"
      >
        <path
          d="M0 95 Q240 45 480 85 T960 72 T1440 90 L1440 160 L0 160 Z"
          fill={onDark ? 'rgba(4,20,43,0.75)' : 'rgba(29,78,216,0.08)'}
        />
        <path
          d="M0 118 Q360 78 720 112 T1440 102 L1440 160 L0 160 Z"
          fill={onDark ? 'rgba(3,12,28,0.92)' : 'rgba(7,39,84,0.06)'}
        />
      </svg>
    </div>
  );
};
