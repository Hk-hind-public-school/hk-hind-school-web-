import type { SchoolStatus, TimePhase } from '../types/school';

interface SchoolBuildingModelProps {
  status: SchoolStatus;
  phase: TimePhase;
  startTime: string;
  lockTime: string;
}

export function SchoolBuildingModel({
  status,
  phase,
  startTime: openTime,
  lockTime: closeTime,
}: SchoolBuildingModelProps) {
  const isClosed = status === 'closed';
  const isSunday = status === 'holiday';
  const isOpen = status === 'open' || status === 'half';
  const isNight = phase === 'night' && !isSunday;

  const windowFill = isOpen
    ? '#fde68a'
    : isSunday
    ? '#e2e8f0'
    : isNight
    ? '#1e293b'
    : '#cbd5e1';

  return (
    <div
      className={`relative rounded-3xl border overflow-hidden transition-colors duration-700 ${
        isNight
          ? 'bg-[#0b1f40]/75 border-white/15 text-white'
          : isSunday
          ? 'bg-emerald-50/80 border-emerald-200/80 text-slate-900'
          : 'bg-white/80 border-slate-200/80 text-slate-900'
      }`}
    >
      <div className="px-5 pt-5 pb-2 flex items-center justify-between gap-3">
        <div>
          <p
            className={`text-xs font-semibold uppercase tracking-wider ${
              isNight ? 'text-amber-300' : isSunday ? 'text-emerald-700' : 'text-[#072754]'
            }`}
          >
            Campus Status
          </p>
          <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold leading-tight">
            {isSunday
              ? 'Sunday Holiday'
              : isClosed
              ? 'School Gates Closed'
              : status === 'half'
              ? 'School Open · Half-Day Window'
              : 'School Open & In Session'}
          </h2>
        </div>
        <div
          className={`text-right text-xs font-medium tabular-nums ${
            isNight ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          <div>{isSunday ? 'Weekly Off' : `${openTime} – ${closeTime}`}</div>
          <div className="mt-0.5">
            {isSunday ? 'Enjoy your Sunday' : isClosed ? 'Opens tomorrow morning' : 'Classes running'}
          </div>
        </div>
      </div>

      {/* Crafted animated SVG school campus */}
      <div className="px-3 sm:px-5 pt-1 pb-2">
        <svg
          viewBox="0 0 560 225"
          className="w-full h-auto block"
          role="img"
          aria-label={`H.K. Hind Public School building currently ${isSunday ? 'closed for Sunday holiday' : isClosed ? 'closed after school hours' : 'open'}`}
        >
          {/* Ground lawn */}
          <rect
            x="0"
            y="186"
            width="560"
            height="39"
            rx="10"
            fill={isNight ? '#15312c' : isSunday ? '#bbf7d0' : '#dcfce7'}
          />
          {/* Pathway */}
          <polygon
            points="232,186 328,186 355,225 205,225"
            fill={isNight ? '#334155' : '#e2e8f0'}
          />

          {/* Flagpole on left lawn */}
          <line x1="76" y1="78" x2="76" y2="188" stroke={isNight ? '#94a3b8' : '#475569'} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="76" cy="76" r="4" fill="#f39c12" />
          <g className={isOpen ? 'anim-flag' : ''}>
            <rect x="78" y="81" width="42" height="9" fill="#FF9933" />
            <rect x="78" y="90" width="42" height="9" fill="#FFFFFF" />
            <circle cx="99" cy="94.5" r="2.8" fill="none" stroke="#072754" strokeWidth="1.2" />
            <rect x="78" y="99" width="42" height="9" fill="#138808" />
          </g>

          {/* Decorative trees */}
          <g>
            <rect x="478" y="156" width="12" height="32" rx="3" fill="#7c4d24" />
            <circle cx="484" cy="140" r="24" fill={isNight ? '#14532d' : '#16a34a'} />
            <circle cx="470" cy="148" r="16" fill={isNight ? '#166534' : '#22c55e'} />
            <circle cx="498" cy="148" r="16" fill={isNight ? '#166534' : '#15803d'} />
          </g>
          <g>
            <rect x="34" y="160" width="10" height="28" rx="3" fill="#7c4d24" />
            <circle cx="39" cy="146" r="20" fill={isNight ? '#14532d' : '#22c55e'} />
          </g>

          {/* Main school building wings */}
          <rect
            x="118"
            y="96"
            width="324"
            height="92"
            rx="4"
            fill={isNight ? '#1e293b' : '#fffaf0'}
            stroke={isNight ? '#475569' : '#cbd5e1'}
            strokeWidth="2"
          />
          {/* Navy roof band */}
          <rect x="110" y="86" width="340" height="14" rx="4" fill="#072754" />
          <rect x="110" y="98" width="340" height="3" fill="#f39c12" />

          {/* Center pediment tower */}
          <rect
            x="212"
            y="50"
            width="136"
            height="138"
            rx="4"
            fill={isNight ? '#1e3a5f' : '#ffffff'}
            stroke={isNight ? '#475569' : '#cbd5e1'}
            strokeWidth="2"
          />
          <polygon points="200,52 280,18 360,52" fill="#072754" />
          <line x1="205" y1="52" x2="355" y2="52" stroke="#f39c12" strokeWidth="3.5" />

          {/* Clock face on tower */}
          <circle cx="280" cy="74" r="13" fill="#ffffff" stroke="#072754" strokeWidth="2.2" />
          <line x1="280" y1="74" x2="280" y2="66" stroke="#072754" strokeWidth="2" strokeLinecap="round" />
          <line
            x1="280"
            y1="74"
            x2={isClosed ? '280' : '287'}
            y2={isClosed ? '82' : '74'}
            stroke="#f39c12"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* School sign board */}
          <rect x="224" y="94" width="112" height="18" rx="3" fill="#072754" />
          <text
            x="280"
            y="106.5"
            textAnchor="middle"
            fontSize="8.5"
            fontWeight="700"
            fill="#FFFFFF"
            letterSpacing="0.8"
          >
            H.K. HIND SCHOOL
          </text>

          {/* Left wing windows */}
          {[134, 174].map((x) => (
            <g key={`lw-${x}`}>
              <rect x={x} y="114" width="26" height="24" rx="3" fill={windowFill} stroke="#072754" strokeWidth="1.5" />
              <line x1={x + 13} y1="114" x2={x + 13} y2="138" stroke="#072754" strokeWidth="1" opacity="0.6" />
              <rect x={x} y="148" width="26" height="24" rx="3" fill={windowFill} stroke="#072754" strokeWidth="1.5" />
              <line x1={x + 13} y1="148" x2={x + 13} y2="172" stroke="#072754" strokeWidth="1" opacity="0.6" />
            </g>
          ))}

          {/* Right wing windows */}
          {[360, 400].map((x) => (
            <g key={`rw-${x}`}>
              <rect x={x} y="114" width="26" height="24" rx="3" fill={windowFill} stroke="#072754" strokeWidth="1.5" />
              <line x1={x + 13} y1="114" x2={x + 13} y2="138" stroke="#072754" strokeWidth="1" opacity="0.6" />
              <rect x={x} y="148" width="26" height="24" rx="3" fill={windowFill} stroke="#072754" strokeWidth="1.5" />
              <line x1={x + 13} y1="148" x2={x + 13} y2="172" stroke="#072754" strokeWidth="1" opacity="0.6" />
            </g>
          ))}

          {/* Main entrance doorway */}
          <rect x="252" y="132" width="56" height="56" rx="4" fill="#041938" />
          {/* Sliding double doors: open when school is open, closed after 3 PM or Sunday */}
          <rect
            x="253"
            y="133"
            width={isOpen ? '10' : '27'}
            height="54"
            rx="1"
            fill="#8b5a2b"
            stroke="#5e3b1b"
            strokeWidth="1"
            style={{ transition: 'width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          <rect
            x={isOpen ? '297' : '280'}
            y="133"
            width={isOpen ? '10' : '27'}
            height="54"
            rx="1"
            fill="#8b5a2b"
            stroke="#5e3b1b"
            strokeWidth="1"
            style={{ transition: 'x 0.7s cubic-bezier(0.22, 1, 0.36, 1), width 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
          />
          {isOpen && (
            <rect x="263" y="133" width="34" height="54" fill="#fef3c7" opacity="0.88" />
          )}

          {/* Front iron gates */}
          <rect x="198" y="176" width="12" height="32" rx="2" fill="#072754" />
          <rect x="350" y="176" width="12" height="32" rx="2" fill="#072754" />
          <g
            style={{
              transform: isOpen ? 'scaleX(0.22)' : 'scaleX(1)',
              transformOrigin: '210px 194px',
              transition: 'transform 0.8s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect x="210" y="182" width="70" height="24" fill="none" stroke="#1e293b" strokeWidth="2.4" />
            {[224, 238, 252, 266].map((gx) => (
              <line key={gx} x1={gx} y1="182" x2={gx} y2="206" stroke="#1e293b" strokeWidth="2" />
            ))}
          </g>
          <g
            style={{
              transform: isOpen ? 'scaleX(0.22)' : 'scaleX(1)',
              transformOrigin: '350px 194px',
              transition: 'transform 0.8s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <rect x="280" y="182" width="70" height="24" fill="none" stroke="#1e293b" strokeWidth="2.4" />
            {[294, 308, 322, 336].map((gx) => (
              <line key={gx} x1={gx} y1="182" x2={gx} y2="206" stroke="#1e293b" strokeWidth="2" />
            ))}
          </g>

          {/* Closed / Holiday placard hanging on the gate */}
          {(isClosed || isSunday) && (
            <g>
              <rect
                x="234"
                y="184"
                width="92"
                height="21"
                rx="5"
                fill={isSunday ? '#15803d' : '#b91c1c'}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                x="280"
                y="198"
                textAnchor="middle"
                fontSize="9"
                fontWeight="800"
                fill="#FFFFFF"
                letterSpacing="0.9"
              >
                {isSunday ? 'SUNDAY HOLIDAY' : 'CLOSED'}
              </text>
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
