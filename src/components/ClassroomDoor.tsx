import React, { useRef, useState } from 'react';
import { playDoorChime } from '../utils/sounds';

interface ClassroomDoorProps {
  label: string;
  subtitle: string;
  roomCode: string;
  accentColor?: string;
  icon: React.ReactNode;
  badgeText?: string;
  onEnter: () => void;
  night?: boolean;
  compact?: boolean;
}

/**
 * Interactive 3D Classroom Door card:
 * - Magnetic hover tilt toward cursor
 * - Door leaf physically swings open on hover revealing warm golden light inside
 * - Clicking plays a subtle wooden chime + triggers walkthrough zoom into the room
 */
export const ClassroomDoor: React.FC<ClassroomDoorProps> = ({
  label,
  subtitle,
  roomCode,
  accentColor = '#1d4ed8',
  icon,
  badgeText,
  onEnter,
  night = false,
  compact = false,
}) => {
  const cardRef = useRef<HTMLButtonElement>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [entering, setEntering] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const el = cardRef.current;
    if (!el || entering) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: px * 10, y: -py * 8 });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const handleClick = () => {
    if (entering) return;
    playDoorChime();
    setEntering(true);
    window.setTimeout(() => {
      onEnter();
      window.setTimeout(() => setEntering(false), 300);
    }, 340);
  };

  return (
    <button
      ref={cardRef}
      type="button"
      onClick={handleClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: entering
          ? 'scale(1.06)'
          : `perspective(1000px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg) translateY(${tilt.x || tilt.y ? -4 : 0}px)`,
      }}
      className={`group relative flex flex-col items-center text-left transition-all duration-300 ease-out rounded-3xl p-4 sm:p-5 cursor-pointer ${
        night ? 'night-glass text-white' : 'glass-strong text-[#072754]'
      } ${entering ? 'door-card-open ring-2 ring-amber-400/80 shadow-2xl' : ''} ${
        compact ? 'w-full' : 'w-full'
      }`}
    >
      {/* Top Room Transom Plaque */}
      <div className="w-full flex items-center justify-between gap-2 mb-3">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase text-white shadow-sm"
          style={{ background: accentColor }}
        >
          {roomCode}
        </span>
        {badgeText && (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
              night
                ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {badgeText}
          </span>
        )}
      </div>

      {/* 3D Classroom Door Frame */}
      <div
        className={`relative w-full ${
          compact ? 'h-40 sm:h-44' : 'h-52 sm:h-60'
        } rounded-2xl p-2 bg-gradient-to-b from-[#6b3f1d] via-[#512f15] to-[#3d230f] shadow-[inset_0_2px_6px_rgba(0,0,0,0.45),0_12px_28px_-10px_rgba(4,25,56,0.4)] door-perspective`}
      >
        {/* Warm Glowing Interior Behind Door */}
        <div className="absolute inset-2 rounded-xl overflow-hidden bg-gradient-to-br from-[#fef3c7] via-[#fde68a] to-[#f59e0b]">
          {/* Subtle classroom chalkboard silhouette inside */}
          <div className="absolute inset-x-3 top-6 h-14 rounded bg-[#18382b]/65 border border-[#7c4d25]/60" />
          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#92400e]/40 to-transparent" />
          {/* Warm light beams */}
          <div
            className="door-light absolute inset-0 flex flex-col items-center justify-center p-2 text-center"
            style={{
              background:
                'radial-gradient(circle at 65% 45%, rgba(255,255,255,0.85), rgba(251,191,36,0.5) 55%, rgba(217,119,6,0.35))',
            }}
          >
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#072754] drop-shadow-sm">
              Enter Inside →
            </span>
          </div>
        </div>

        {/* Swinging Classroom Door Leaf */}
        <div
          className="door-leaf relative w-full h-full rounded-xl overflow-hidden border border-white/25 flex flex-col justify-between p-3 shadow-[6px_8px_18px_rgba(0,0,0,0.38)]"
          style={{
            background: `linear-gradient(160deg, ${accentColor} 0%, #072754 100%)`,
          }}
        >
          {/* Glass Sheen Reflection */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background:
                'linear-gradient(120deg, rgba(255,255,255,0.55) 0%, transparent 40%, rgba(255,255,255,0.12) 100%)',
            }}
          />

          {/* Top Glass Classroom Window */}
          <div className="relative mx-auto w-full h-[46%] rounded-lg bg-gradient-to-br from-sky-100/95 via-white/85 to-amber-100/80 border-2 border-amber-300/60 shadow-inner flex flex-col items-center justify-center gap-1 text-[#072754]">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/85 shadow-sm ring-1 ring-[#072754]/10">
              {icon}
            </div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#072754]/85">
              {label}
            </span>
          </div>

          {/* Lower Embossed Door Panel + Brass Handle */}
          <div className="relative flex-1 mt-2.5 rounded-lg border border-white/20 bg-black/15 flex items-center justify-end pr-2.5 shadow-inner">
            {/* Subtle recessed panel line */}
            <div className="absolute inset-2 rounded border border-white/10" />
            {/* Brass Door Handle */}
            <div className="relative z-10 flex flex-col items-center gap-1">
              <div className="h-3.5 w-3.5 rounded-full bg-gradient-to-br from-amber-200 via-amber-400 to-amber-700 shadow-[0_2px_4px_rgba(0,0,0,0.45)] ring-1 ring-amber-100/80" />
              <div className="h-3 w-1.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-700 opacity-85" />
            </div>
          </div>
        </div>
      </div>

      {/* Door Title & Subtitle */}
      <div className="w-full mt-3.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3
            className={`font-display font-bold tracking-tight ${
              compact ? 'text-lg' : 'text-xl sm:text-2xl'
            } ${night ? 'text-white' : 'text-[#072754]'}`}
          >
            {label}
          </h3>
          <p
            className={`text-xs sm:text-[13px] truncate ${
              night ? 'text-blue-200/85' : 'text-slate-600'
            }`}
          >
            {subtitle}
          </p>
        </div>
        <span
          className={`shrink-0 h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-transform duration-300 group-hover:translate-x-1 ${
            night
              ? 'bg-amber-400/20 text-amber-300 border border-amber-300/30'
              : 'bg-[#072754]/8 text-[#072754] group-hover:bg-amber-400 group-hover:text-[#072754]'
          }`}
        >
          →
        </span>
      </div>
    </button>
  );
};
