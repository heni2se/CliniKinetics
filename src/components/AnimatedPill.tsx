import { useId } from 'react';

export type PillSafetyStatus = 'safe' | 'elevated' | 'toxic_risk';

interface AnimatedPillProps {
  unitLabel: 'tablet' | 'capsule';
  unitCount: number;
  strengthMg: number;
  status: PillSafetyStatus;
  replayKey: string;
}

const STATUS_GLOW: Record<
  PillSafetyStatus,
  { ring: string; glow: string; label: string }
> = {
  safe: {
    ring: 'border-[var(--status-safe-border)] bg-[var(--status-safe-bg)]',
    glow: '0 0 0 4px rgba(13, 148, 136, 0.16), 0 8px 18px rgba(13, 148, 136, 0.18)',
    label: '#0D9488',
  },
  elevated: {
    ring: 'border-[var(--status-elevated-border)] bg-[var(--status-elevated-bg)]',
    glow: '0 0 0 4px rgba(217, 119, 6, 0.18), 0 8px 18px rgba(217, 119, 6, 0.18)',
    label: '#D97706',
  },
  toxic_risk: {
    ring: 'border-[var(--status-alert-border)] bg-[var(--status-alert-bg)]',
    glow: '0 0 0 4px rgba(225, 29, 72, 0.18), 0 8px 18px rgba(225, 29, 72, 0.20)',
    label: '#E11D48',
  },
};

function WholeTabletSvg({ glowColor }: { glowColor: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 0 5px ${glowColor}44)` }}
    >
      <defs>
        <linearGradient id={`tab-${uid}`} x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCE8FE" />
        </linearGradient>
      </defs>
      {/* Status glow rim */}
      <circle cx="20" cy="20" r="16.5" stroke={glowColor} strokeOpacity="0.45" strokeWidth="1.5" />
      {/* Scored tablet body */}
      <circle
        cx="20"
        cy="20"
        r="14.5"
        fill={`url(#tab-${uid})`}
        stroke="#2875FB"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      {/* Gloss highlight */}
      <path
        d="M12 13.5 C14.5 10.5, 19 9.5, 22.5 10.2"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Center score line */}
      <line
        x1="10.5"
        y1="20"
        x2="29.5"
        y2="20"
        stroke="#1E3FB2"
        strokeOpacity="0.32"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HalfTabletSvg({ glowColor }: { glowColor: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width="34"
      height="34"
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 0 5px ${glowColor}44)` }}
    >
      <defs>
        <linearGradient id={`htab-${uid}`} x1="6" y1="6" x2="26" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DCE8FE" />
        </linearGradient>
      </defs>
      {/* Faint outline of missing second half */}
      <path
        d="M22.5 6.2 A14.2 14.2 0 0 1 22.5 33.8"
        stroke="#2875FB"
        strokeOpacity="0.25"
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
      />
      {/* Left half-tablet body (split along vertical score) */}
      <path
        d="M19.5 5.5 A14.5 14.5 0 0 0 19.5 34.5 L19.5 5.5 Z"
        fill={`url(#htab-${uid})`}
        stroke={glowColor}
        strokeOpacity="0.65"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Crisp scored cut edge */}
      <line
        x1="19.5"
        y1="6.5"
        x2="19.5"
        y2="33.5"
        stroke="#1E3FB2"
        strokeOpacity="0.45"
        strokeWidth="1.4"
      />
      <path
        d="M11 13.5 C12.5 11.2, 14.8 9.8, 17 9.4"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function WholeCapsuleSvg({ glowColor }: { glowColor: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      width="42"
      height="34"
      viewBox="0 0 48 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 0 5px ${glowColor}44)` }}
    >
      <defs>
        <linearGradient id={`capBlue-${uid}`} x1="4" y1="8" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EA5FF" />
          <stop offset="100%" stopColor="#2875FB" />
        </linearGradient>
        <linearGradient id={`capWhite-${uid}`} x1="22" y1="8" x2="44" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E6EEFF" />
        </linearGradient>
      </defs>
      <g transform="rotate(-14 24 18)">
        {/* Glow ring */}
        <rect
          x="3.5"
          y="7.5"
          width="41"
          height="21"
          rx="10.5"
          stroke={glowColor}
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
        {/* Left half (blue) */}
        <path
          d="M14 9 H24 V27 H14 A9 9 0 0 1 14 9 Z"
          fill={`url(#capBlue-${uid})`}
        />
        {/* Right half (white) */}
        <path
          d="M24 9 H34 A9 9 0 0 1 34 27 H24 V9 Z"
          fill={`url(#capWhite-${uid})`}
        />
        {/* Outer capsule outline */}
        <rect
          x="5"
          y="9"
          width="38"
          height="18"
          rx="9"
          stroke="#1E3FB2"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {/* Seam */}
        <line x1="24" y1="9.5" x2="24" y2="26.5" stroke="#1E3FB2" strokeOpacity="0.3" strokeWidth="1.2" />
        {/* Specular shine */}
        <path
          d="M10 13.5 H36"
          stroke="#FFFFFF"
          strokeOpacity="0.65"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function AnimatedPill({
  unitLabel,
  unitCount,
  strengthMg,
  status,
  replayKey,
}: AnimatedPillProps) {
  const wholeUnits = Math.floor(unitCount + 1e-6);
  const hasHalf = unitLabel === 'tablet' && unitCount - wholeUnits >= 0.25;
  const maxVisualUnits = 4;
  const shownWhole = Math.min(wholeUnits, maxVisualUnits);
  const overflowCount = Math.max(0, wholeUnits - maxVisualUnits);

  const glow = STATUS_GLOW[status];
  const items: Array<'whole' | 'half'> = [
    ...Array.from({ length: shownWhole }, () => 'whole' as const),
    ...(hasHalf ? (['half'] as const) : []),
  ];

  return (
    <div
      key={replayKey}
      aria-label={`${unitCount} × ${strengthMg} mg ${unitLabel}`}
      className={`inline-flex items-center gap-2 px-3 py-2 rounded-full border ${glow.ring}`}
      style={{ boxShadow: glow.glow }}
    >
      <div className="flex items-center gap-1.5">
        {items.map((kind, idx) => (
          <div
            key={idx}
            className="ck-pill-drop inline-flex items-center justify-center"
            style={{ animationDelay: `${idx * 75}ms` }}
          >
            <div className="ck-pill-float" style={{ animationDelay: `${idx * 180}ms` }}>
              {unitLabel === 'capsule' ? (
                <WholeCapsuleSvg glowColor={glow.label} />
              ) : kind === 'half' ? (
                <HalfTabletSvg glowColor={glow.label} />
              ) : (
                <WholeTabletSvg glowColor={glow.label} />
              )}
            </div>
          </div>
        ))}
        {overflowCount > 0 && (
          <span className="text-sm tabular-nums font-bold text-[var(--blue-900)] pl-1">
            +{overflowCount}
          </span>
        )}
      </div>

      <span className="text-sm tabular-nums font-bold text-[var(--ink)] pr-1 whitespace-nowrap">
        {unitCount}× {strengthMg}
        <span className="text-xs font-medium text-[var(--ck-text-secondary)] ml-1">mg</span>
      </span>
    </div>
  );
}
