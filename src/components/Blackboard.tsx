import React, { useEffect, useState } from 'react';
import { BLACKBOARD_THOUGHTS } from '../data/seed';
import { EmbossedLogo } from './EmbossedLogo';
import { playSuccessChime } from '../utils/sounds';

interface BlackboardProps {
  isSunday: boolean;
}

const KID_MESSAGES = [
  'Keep Learning!',
  'Great Thought!',
  'Stay Curious!',
  'You Rock!',
  'Shine Bright!',
];

/**
 * Wooden-framed classroom blackboard with 5 rotating bilingual thoughts.
 * Locked to "Sunday is a Holiday" on Sundays.
 * Clicking/tapping triggers a cute student in navy-and-white uniform (wearing the
 * H.K. Hind Public School crest on their chest pocket!) walking in, giving a
 * cheerful thumbs-up, and walking back off.
 */
export const Blackboard: React.FC<BlackboardProps> = ({ isSunday }) => {
  const [index, setIndex] = useState(0);
  const [kidRunId, setKidRunId] = useState(0);
  const [kidActive, setKidActive] = useState(false);

  useEffect(() => {
    if (isSunday) return;
    const timer = window.setInterval(() => {
      setIndex((i) => (i + 1) % BLACKBOARD_THOUGHTS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isSunday]);

  const handleTapBoard = () => {
    playSuccessChime();
    setKidActive(true);
    setKidRunId((id) => id + 1);
  };

  useEffect(() => {
    if (!kidActive) return;
    const t = window.setTimeout(() => setKidActive(false), 3850);
    return () => window.clearTimeout(t);
  }, [kidActive, kidRunId]);

  const thought = BLACKBOARD_THOUGHTS[index];
  const kidMsg = KID_MESSAGES[kidRunId % KID_MESSAGES.length];

  return (
    <div className="relative mx-auto w-full max-w-3xl">
      {/* Wooden Frame */}
      <button
        type="button"
        onClick={handleTapBoard}
        title="Tap the blackboard for a surprise from our student!"
        className="group relative w-full text-left rounded-[26px] p-2.5 sm:p-3.5 chalkboard-frame transition-transform duration-300 hover:scale-[1.008] cursor-pointer overflow-visible"
      >
        {/* Green Slate Surface */}
        <div className="relative rounded-[18px] chalkboard-surface px-5 py-6 sm:px-9 sm:py-8 text-white overflow-hidden min-h-[155px] sm:min-h-[172px] flex flex-col justify-center">
          {/* Subtle chalk dust smudge */}
          <div
            className="pointer-events-none absolute -top-10 right-8 h-32 w-44 rounded-full blur-2xl opacity-15"
            style={{ background: '#e2e8f0' }}
          />

          {/* Top chalk heading */}
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-amber-200/90">
              <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(253,224,71,0.8)]" />
              {isSunday ? 'Sunday Notice' : 'Thought of the Day'}
            </span>
            <span className="text-[10px] font-medium text-emerald-100/70">
              {isSunday ? 'Rest & Recharge' : 'Tap board for cheer!'}
            </span>
          </div>

          {isSunday ? (
            <div className="text-center py-2">
              <div className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-amber-200">
                Sunday is a Holiday
              </div>
              <p className="mt-2 text-sm sm:text-base text-emerald-50/90">
                रविवार अवकाश है — Enjoy your day, see you Monday morning at 8:00 AM!
              </p>
            </div>
          ) : (
            <div key={index} className="animate-fade-up pr-2 sm:pr-12">
              <p className="font-display text-lg sm:text-2xl leading-snug text-white/95">
                “{thought.en}”
              </p>
              <p className="mt-2 text-sm sm:text-base text-amber-100/90 leading-relaxed">
                “{thought.hi}”
              </p>
              {thought.author && (
                <div className="mt-2.5 text-xs font-semibold tracking-wide text-amber-300/90">
                  — {thought.author}
                </div>
              )}
            </div>
          )}

          {/* Rotating dots indicator */}
          {!isSunday && (
            <div className="mt-4 flex items-center gap-1.5">
              {BLACKBOARD_THOUGHTS.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === index ? 'w-6 bg-amber-300' : 'w-1.5 bg-white/30'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Animated Walking Student Easter Egg in School Uniform with H.K. Hind Crest! */}
          {kidActive && (
            <div
              key={kidRunId}
              className="animate-kid-timeline pointer-events-none absolute bottom-1 left-4 sm:left-8 z-20 flex items-end gap-2"
              aria-hidden="true"
            >
              {/* Speech Bubble */}
              <div className="animate-kid-bubble absolute -top-11 left-12 whitespace-nowrap rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-xs font-extrabold text-[#072754] shadow-xl ring-2 ring-amber-400">
                👍 {kidMsg}
              </div>

              {/* Cute School Student SVG wearing White Shirt, Navy Shorts/Tie & Chest Crest */}
              <div className="relative h-28 w-24">
                <svg viewBox="0 0 96 116" className="h-full w-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]">
                  {/* Left Leg */}
                  <g className="animate-kid-leg-l">
                    <rect x="35" y="84" width="9" height="20" rx="4" fill="#F1C27D" />
                    <rect x="33" y="99" width="14" height="8" rx="4" fill="#111827" />
                  </g>
                  {/* Right Leg */}
                  <g className="animate-kid-leg-r">
                    <rect x="50" y="84" width="9" height="20" rx="4" fill="#F1C27D" />
                    <rect x="48" y="99" width="14" height="8" rx="4" fill="#111827" />
                  </g>
                  {/* Navy Uniform Shorts */}
                  <rect x="32" y="72" width="30" height="16" rx="4" fill="#072754" />
                  {/* Belt with Gold Buckle */}
                  <rect x="32" y="71" width="30" height="4" fill="#1F2937" />
                  <rect x="44" y="70.5" width="6" height="5" rx="1" fill="#FBBF24" />
                  {/* Left Arm */}
                  <rect x="22" y="47" width="10" height="22" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
                  <circle cx="27" cy="70" r="4.5" fill="#F1C27D" />
                  {/* Crisp White School Uniform Shirt */}
                  <rect x="31" y="45" width="32" height="28" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
                  {/* Navy & Gold School Tie */}
                  <polygon points="47,46 43,51 47,67 51,51" fill="#072754" />
                  <line x1="45" y1="53" x2="49" y2="55" stroke="#FBBF24" strokeWidth="1.5" />
                  <line x1="45" y1="58" x2="49" y2="60" stroke="#FBBF24" strokeWidth="1.5" />
                  {/* Right Arm with Thumbs Up! */}
                  <g className="animate-kid-thumb">
                    <rect x="61" y="46" width="11" height="19" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" transform="rotate(-18 64 52)" />
                    {/* Hand + Raised Thumb */}
                    <circle cx="72" cy="49" r="5" fill="#F1C27D" />
                    <rect x="70" y="38" width="5" height="10" rx="2.5" fill="#F1C27D" />
                  </g>
                  {/* Head */}
                  <circle cx="47" cy="28" r="15" fill="#F6C892" />
                  {/* Hair */}
                  <path d="M32 26c1-12 29-14 30 0-5-5-22-5-30 0z" fill="#1E293B" />
                  {/* Eyes & Happy Smile */}
                  <circle cx="42" cy="27" r="2" fill="#0F172A" />
                  <circle cx="52" cy="27" r="2" fill="#0F172A" />
                  <circle cx="38" cy="31" r="2.2" fill="#FDA4AF" opacity="0.65" />
                  <circle cx="56" cy="31" r="2.2" fill="#FDA4AF" opacity="0.65" />
                  <path d="M41 33 Q47 39 53 33" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
                {/* Tiny H.K. Hind Public School Embossed Crest on Chest Pocket */}
                <div className="pointer-events-none absolute top-[45px] left-[50px] h-3.5 w-3.5 rounded-full bg-white/95 shadow-sm ring-1 ring-amber-400/70 flex items-center justify-center p-[1px]">
                  <EmbossedLogo compact className="h-full w-full" />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Chalk Tray with Chalk Sticks & Wooden Duster */}
        <div className="mt-2 flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-8 rounded-full bg-white shadow-sm" />
            <span className="h-1.5 w-6 rounded-full bg-amber-200 shadow-sm" />
            <span className="h-1.5 w-5 rounded-full bg-sky-200 shadow-sm" />
          </div>
          {/* Duster */}
          <div className="flex items-center overflow-hidden rounded shadow-md border border-amber-900/40">
            <span className="h-2.5 w-11 bg-[#a16207]" />
            <span className="h-2.5 w-2 bg-[#fef3c7]" />
          </div>
        </div>
      </button>
    </div>
  );
};
