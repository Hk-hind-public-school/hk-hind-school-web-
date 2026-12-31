import React from 'react';

interface EmbossedLogoProps {
  /** Compact emblem only (e.g., header / uniform pocket / receipt badge) */
  compact?: boolean;
  /** Play stroke-draw and figure-assembly animations on mount */
  animated?: boolean;
  /** Optional light theme for dark backgrounds like night sky or navy cards */
  onDark?: boolean;
  /** Show text lockup beneath the emblem when not compact */
  showText?: boolean;
  className?: string;
}

/**
 * Faithful 3D embossed SVG recreation of the H.K. Hind Public School crest.
 * Strictly vector-crafted — no raster PNG photo used anywhere on the website.
 */
export const EmbossedLogo: React.FC<EmbossedLogoProps> = ({
  compact = false,
  animated = false,
  onDark = false,
  showText = true,
  className = '',
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const navyGradId = `hkNavy_${uid}`;
  const goldGradId = `hkGold_${uid}`;
  const embossId = `hkEmboss_${uid}`;
  const glowId = `hkGlow_${uid}`;

  const viewBox = compact ? '70 28 260 205' : showText ? '10 20 380 336' : '50 20 300 220';

  return (
    <svg
      viewBox={viewBox}
      className={className}
      role="img"
      aria-label="H.K. Hind Public School Embossed Crest"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* 3D Embossed Navy Metallic Gradient */}
        <linearGradient id={navyGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {onDark ? (
            <>
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="52%" stopColor="#DBEAFE" />
              <stop offset="100%" stopColor="#93C5FD" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#123F82" />
              <stop offset="48%" stopColor="#072754" />
              <stop offset="100%" stopColor="#03132B" />
            </>
          )}
        </linearGradient>

        {/* 3D Embossed Golden Metallic Gradient */}
        <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="45%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>

        {/* Tactile Embossed Bevel & Drop Shadow Filter */}
        <filter id={embossId} x="-15%" y="-15%" width="130%" height="135%">
          <feDropShadow
            dx="0"
            dy={compact ? '1.5' : '3'}
            stdDeviation={compact ? '1.2' : '2.2'}
            floodColor={onDark ? '#020617' : '#072754'}
            floodOpacity={onDark ? '0.55' : '0.28'}
          />
          <feDropShadow
            dx="0"
            dy={compact ? '-0.6' : '-1'}
            stdDeviation="0.6"
            floodColor="#FFFFFF"
            floodOpacity={onDark ? '0.25' : '0.7'}
          />
        </filter>

        {/* Soft Sun Halo */}
        <radialGradient id={glowId} cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.26" />
          <stop offset="70%" stopColor="#F59E0B" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Subtle warm halo behind the rising sun arc */}
      {!compact && <circle cx="200" cy="135" r="102" fill={`url(#${glowId})`} />}

      {/* Rising Golden Sun Arc (tapered embossed crescent stroke) */}
      <g filter={`url(#${embossId})`}>
        {animated ? (
          <path
            d="M 103 145 A 98 98 0 1 1 297 145"
            stroke={`url(#${goldGradId})`}
            strokeWidth="7.5"
            strokeLinecap="round"
            fill="none"
            className="hk-draw-sun"
          />
        ) : (
          <path
            d="M 101 146 A 100 100 0 1 1 299 146 A 93 93 0 1 0 101 146 Z"
            fill={`url(#${goldGradId})`}
          />
        )}
      </g>

      {/* Stylized Adult / Teacher Silhouette */}
      <g filter={`url(#${embossId})`} className={animated ? 'hk-anim-teacher' : ''}>
        {/* Teacher Head (thick hollow ring matching original crest) */}
        <circle
          cx="188"
          cy="94"
          r="26"
          stroke={`url(#${navyGradId})`}
          strokeWidth="12.5"
          fill="none"
        />
        {/* Teacher Left Shoulder sweeping gracefully into book */}
        <path
          d="M 183 121 C 142 123, 108 148, 114 176 L 122 175 C 118 153, 148 131, 188 129 Z"
          fill={`url(#${navyGradId})`}
        />
        {/* Teacher Right Arm curving around child */}
        <path
          d="M 239 128 C 266 135, 286 154, 280 176 L 272 175 C 276 158, 260 142, 237 136 Z"
          fill={`url(#${navyGradId})`}
        />
      </g>

      {/* Stylized Child / Student Silhouette */}
      <g filter={`url(#${embossId})`} className={animated ? 'hk-anim-child' : ''}>
        {/* Subtle crisp halo backing so child overlaps teacher cleanly */}
        <circle cx="218" cy="133" r="24" fill={onDark ? '#0B1D3B' : '#FFFFFF'} opacity={onDark ? '0.65' : '0.88'} />
        {/* Child Head */}
        <circle
          cx="218"
          cy="133"
          r="19"
          stroke={`url(#${navyGradId})`}
          strokeWidth="10"
          fill="none"
        />
        {/* Child Shoulders arch */}
        <path
          d="M 172 182 C 179 159, 198 151, 218 151 C 239 151, 257 160, 267 177 L 258 179 C 249 165, 235 159, 218 159 C 201 159, 187 165, 179 183 Z"
          fill={`url(#${navyGradId})`}
        />
      </g>

      {/* Layered Open Book Pages (Navy / Gold / Navy) */}
      <g filter={`url(#${embossId})`} className={animated ? 'hk-anim-book' : ''}>
        {/* Left Side Pages */}
        <path
          d="M 196 212 C 172 180, 124 176, 86 193 C 122 184, 168 189, 196 212 Z"
          fill={`url(#${navyGradId})`}
        />
        <path
          d="M 196 218 C 166 191, 118 187, 75 203 C 118 196, 164 200, 196 218 Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M 196 225 C 164 202, 120 199, 86 216 C 122 208, 163 212, 196 225 Z"
          fill={`url(#${navyGradId})`}
        />

        {/* Right Side Pages */}
        <path
          d="M 204 212 C 228 180, 276 176, 314 193 C 278 184, 232 189, 204 212 Z"
          fill={`url(#${navyGradId})`}
        />
        <path
          d="M 204 218 C 234 191, 282 187, 325 203 C 282 196, 236 200, 204 218 Z"
          fill={`url(#${goldGradId})`}
        />
        <path
          d="M 204 225 C 236 202, 280 199, 314 216 C 278 208, 237 212, 204 225 Z"
          fill={`url(#${navyGradId})`}
        />
      </g>

      {/* Full Embossed Typography Lockup */}
      {!compact && showText && (
        <g>
          {/* H.K Hind */}
          <text
            x="200"
            y="276"
            textAnchor="middle"
            fill={`url(#${navyGradId})`}
            filter={`url(#${embossId})`}
            fontFamily="Fraunces, Georgia, 'Times New Roman', serif"
            fontSize="60"
            fontWeight="800"
            letterSpacing="0.5"
            className={animated ? 'hk-anim-title' : ''}
          >
            H.K Hind
          </text>

          {/* Golden Flanking Tapered Bars + Public School */}
          <g className={animated ? 'hk-anim-sub' : ''} filter={`url(#${embossId})`}>
            <polygon points="24,302 82,299 82,305" fill={`url(#${goldGradId})`} />
            <text
              x="200"
              y="311"
              textAnchor="middle"
              fill={`url(#${navyGradId})`}
              fontFamily="Fraunces, Georgia, 'Times New Roman', serif"
              fontSize="31"
              fontWeight="700"
              letterSpacing="0.4"
            >
              Public School
            </text>
            <polygon points="376,302 318,299 318,305" fill={`url(#${goldGradId})`} />
          </g>

          {/* Learn • Grow • Excel */}
          <g className={animated ? 'hk-anim-motto' : ''}>
            <text
              x="200"
              y="336"
              textAnchor="middle"
              fill={onDark ? '#E2E8F0' : '#0B2D63'}
              fontFamily="'Plus Jakarta Sans', sans-serif"
              fontSize="16"
              fontWeight="600"
              fontStyle="italic"
              letterSpacing="2.4"
            >
              Learn
              <tspan fill="#F59E0B" fontStyle="normal">  •  </tspan>
              Grow
              <tspan fill="#F59E0B" fontStyle="normal">  •  </tspan>
              Excel
            </text>
          </g>

          {/* Subtle Golden Curved Base Arc */}
          <path
            d="M 118 349 Q 200 338 282 349"
            stroke={`url(#${goldGradId})`}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
            className={animated ? 'hk-anim-arc' : ''}
          />
        </g>
      )}
    </svg>
  );
};
