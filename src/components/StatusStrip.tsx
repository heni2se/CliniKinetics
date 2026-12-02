import { AlertTriangle, Check, OctagonAlert } from 'lucide-react';
import { Mascot } from './Mascot';

export type SafetyStatus = 'safe' | 'elevated' | 'toxic_risk';

interface StatusStripProps {
  status: SafetyStatus;
  label: string;
  explanation?: string;
  predictedCmax: number;
  targetMax: number;
  alertThreshold: number;
  headroomText: string;
  variant?: 'full' | 'compact';
}

const STATUS_STYLE: Record<
  SafetyStatus,
  {
    bannerClass: string;
    circleBg: string;
    labelColor: string;
    dotColor: string;
    headroomTextColor: string;
    markerColor: string;
    Icon: typeof Check;
  }
> = {
  safe: {
    bannerClass: 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59]',
    circleBg: 'bg-[#0D9488] text-white shadow-[0_6px_16px_rgba(13,148,136,0.28)]',
    labelColor: 'text-[#0F514C]',
    dotColor: 'bg-[#0D9488]',
    headroomTextColor: 'text-[#0F514C]',
    markerColor: 'bg-[#0D9488]',
    Icon: Check,
  },
  elevated: {
    bannerClass: 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]',
    circleBg: 'bg-[#D97706] text-white shadow-[0_6px_16px_rgba(217,119,6,0.28)]',
    labelColor: 'text-[#78350F]',
    dotColor: 'bg-[#D97706]',
    headroomTextColor: 'text-[#92400E]',
    markerColor: 'bg-[#D97706]',
    Icon: AlertTriangle,
  },
  toxic_risk: {
    bannerClass: 'bg-[#FFF1F2] border-[#FDA4AF] text-[#9F1239]',
    circleBg: 'bg-[#E11D48] text-white shadow-[0_6px_16px_rgba(225,29,72,0.28)]',
    labelColor: 'text-[#881337]',
    dotColor: 'bg-[#E11D48]',
    headroomTextColor: 'text-[#9F1239]',
    markerColor: 'bg-[#E11D48]',
    Icon: OctagonAlert,
  },
};

export function StatusStrip({
  status,
  label,
  explanation,
  predictedCmax,
  targetMax,
  alertThreshold,
  headroomText,
  variant = 'full',
}: StatusStripProps) {
  const style = STATUS_STYLE[status];
  const StatusIcon = style.Icon;

  if (variant === 'compact') {
    return (
      <div className="inline-flex items-center gap-2 text-sm font-semibold">
        <span
          className={`inline-flex items-center justify-center w-5 h-5 rounded-full ${style.circleBg} shrink-0`}
          aria-hidden="true"
        >
          <StatusIcon className="w-3 h-3" strokeWidth={2.75} />
        </span>
        <span className={`w-2 h-2 rounded-full ${style.dotColor} shrink-0`} aria-hidden="true" />
        <span className={style.labelColor}>{label}</span>
      </div>
    );
  }

  const barScaleMax = Math.max(alertThreshold * 1.15, predictedCmax * 1.1, 1);
  const targetPct = Math.min(100, Math.max(8, (targetMax / barScaleMax) * 100));
  const alertPct = Math.min(100, Math.max(targetPct + 6, (alertThreshold / barScaleMax) * 100));
  const peakPct = Math.min(97, Math.max(3, (predictedCmax / barScaleMax) * 100));
  const alignRight = peakPct > 65;

  return (
    <div
      className={`ck-print-clean w-full rounded-[20px] border p-4 sm:p-5 space-y-4 ${style.bannerClass}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${style.circleBg}`}
            aria-hidden="true"
          >
            <StatusIcon className="w-5 h-5" strokeWidth={2.5} />
          </div>

          <div className="min-w-0 space-y-1">
            <div className={`font-display text-lg sm:text-xl font-bold tracking-tight ${style.labelColor}`}>
              {label}
            </div>
            {explanation && (
              <p className="text-[15px] leading-[1.55] text-[var(--ink)]">
                {explanation}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end shrink-0">
          <Mascot
            pose={status === 'safe' ? 'happy' : 'default'}
            size={60}
            label={status === 'safe' ? 'Friendly mascot looking happy' : 'Friendly mascot'}
          />
        </div>
      </div>

      {/* Horizontal Headroom Bar: 0 -> Target Ceiling -> Alert Level */}
      <div className="ck-print-clean rounded-[14px] bg-white/85 border border-white/90 px-4 py-3.5 space-y-2.5">
        {/* Marker-aligned Headroom Readout */}
        <div className="relative h-6 w-full">
          <div
            className={`absolute top-0 inline-flex items-center gap-1.5 text-sm font-bold tabular-nums whitespace-nowrap ${style.headroomTextColor}`}
            style={
              alignRight
                ? { right: `${Math.max(0, 100 - peakPct)}%`, transform: 'translateX(0)' }
                : { left: `${peakPct}%`, transform: 'translateX(-12%)' }
            }
          >
            <span className={`w-2 h-2 rounded-full ${style.markerColor} shrink-0`} aria-hidden="true" />
            <span>Predicted peak · {headroomText}</span>
          </div>
        </div>

        <div
          className="relative h-3.5 w-full rounded-full overflow-hidden flex border border-[#CBD5E1]/70 bg-[#F8FAFC]"
          role="img"
          aria-label={`Predicted peak marker positioned along safety headroom scale: ${headroomText}`}
        >
          <div
            className="h-full bg-[#0D9488]/28 border-r-2 border-[#0D9488]/65"
            style={{ width: `${targetPct}%` }}
          />
          <div
            className="h-full bg-[#D97706]/26 border-r-2 border-[#E11D48]/65"
            style={{ width: `${Math.max(0, alertPct - targetPct)}%` }}
          />
          <div className="h-full bg-[#E11D48]/24 flex-1" />

          {/* Predicted Peak Marker */}
          <div
            className={`absolute top-0 bottom-0 w-2 -ml-1 rounded-full ring-2 ring-white shadow-sm ${style.markerColor}`}
            style={{ left: `${peakPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-[13px] font-medium text-[var(--ck-text-secondary)]">
          <span className="tabular-nums">0</span>
          <span className="text-[#0F514C] font-semibold">Target ceiling</span>
          <span className="text-[#9F1239] font-semibold">Alert level</span>
        </div>
      </div>
    </div>
  );
}
