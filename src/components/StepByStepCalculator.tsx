import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Calculator, Check, ChevronDown, Eye, EyeOff } from 'lucide-react';
import type { DrugMetadata, SimulationResponse } from '../types/pk';
import {
  computeStepByStep,
  formatHoursToClock,
  formatKeValue,
  parseHhmmToHours,
  type CandidateScoreRow,
} from '../utils/pkCalculator';
import {
  buildValueSourceRegistry,
  formatEvidenceLabel,
  type ValueSourceMeta,
  type ValueSourceRegistry,
} from '../utils/valueSources';

interface StepByStepCalculatorProps {
  data: SimulationResponse;
}

export interface ValueUsedItem {
  src: string;
  value: string;
}

const MATH_SERIF_STYLE = {
  fontFamily: '"STIX Two Math", "Cambria Math", "Times New Roman", Georgia, serif',
} as const;

export function Sup({ children }: { children: ReactNode }) {
  return (
    <sup className="text-[0.72em] leading-none align-super font-normal not-italic">
      {children}
    </sup>
  );
}

export function Sub({ children }: { children: ReactNode }) {
  return (
    <sub className="text-[0.72em] leading-none align-sub font-normal not-italic">
      {children}
    </sub>
  );
}

export function Frac({ num, den }: { num: ReactNode; den: ReactNode }) {
  return (
    <span className="inline-flex flex-col items-center align-middle mx-1 leading-[1.15] text-[0.94em]">
      <span className="px-1 pb-0.5 text-center whitespace-nowrap">{num}</span>
      <span className="w-full border-t border-current px-1 pt-0.5 text-center whitespace-nowrap">
        {den}
      </span>
    </span>
  );
}

function getChipStyle(meta?: ValueSourceMeta): {
  chipClass: string;
  dotClass: string | null;
  kindBadgeClass: string;
  kindLabel: string;
} {
  if (!meta || meta.kind === 'calculated') {
    return {
      chipClass: 'text-[#1E3FB2] bg-[#EAF1FF] border border-[#C3D7FC]/85',
      dotClass: null,
      kindBadgeClass: 'bg-[#2875FB] text-white',
      kindLabel: 'CALCULATED',
    };
  }
  if (meta.kind === 'input') {
    return {
      chipClass: 'text-[#0F514C] bg-[#F0FDFA] border border-[#2DD4BF]',
      dotClass: null,
      kindBadgeClass: 'bg-[#0D9488] text-white',
      kindLabel: 'INPUT',
    };
  }
  const dotClass =
    meta.evidence === 'verified'
      ? 'bg-[#0D9488]'
      : meta.evidence === 'math_rule'
        ? 'bg-[#64748B]'
        : 'bg-[#D97706]';
  return {
    chipClass: 'text-[#92400E] bg-[#FFFBEB] border border-[#FBBF24]',
    dotClass,
    kindBadgeClass: 'bg-[#D97706] text-white',
    kindLabel: 'CONSTANT',
  };
}

function formatMetaSummary(meta: ValueSourceMeta): string {
  if (meta.kind === 'input') {
    return meta.source ? `INPUT · ${meta.source}` : 'INPUT';
  }
  if (meta.kind === 'constant') {
    const ev = formatEvidenceLabel(meta.evidence);
    const parts = ['CONSTANT'];
    if (meta.source) parts.push(meta.source);
    if (ev) parts.push(ev);
    return parts.join(' · ');
  }
  const stepPart = meta.fromStep ? `Step ${meta.fromStep}` : 'Calculated';
  return meta.how ? `CALCULATED · ${stepPart} (${meta.how})` : `CALCULATED · ${stepPart}`;
}

export function NumChip({
  children,
  src,
  registry,
}: {
  children: ReactNode;
  src: string;
  registry: ValueSourceRegistry;
}) {
  const meta = registry[src];
  const style = getChipStyle(meta);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const tooltipText = meta ? `${meta.label} · ${formatMetaSummary(meta)}` : src;

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const clampedLeft = Math.max(16, Math.min(window.innerWidth - 16, rect.left + rect.width / 2));
    setCoords({
      left: clampedLeft,
      top: rect.top - 8,
    });
  };

  const handleOpen = () => {
    updatePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <span className="relative inline-flex items-baseline">
      <button
        ref={btnRef}
        type="button"
        aria-label={tooltipText}
        aria-expanded={open}
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            handleOpen();
          }
        }}
        className={`ck-focus inline-flex items-center gap-1 font-sans not-italic font-semibold px-1.5 py-0.5 rounded-[6px] tabular-nums cursor-help transition-opacity hover:opacity-90 ${style.chipClass}`}
      >
        {style.dotClass && (
          <span
            className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${style.dotClass}`}
            aria-hidden="true"
          />
        )}
        <span>{children}</span>
      </button>

      {open && coords && (
        <span
          role="tooltip"
          style={{ left: coords.left, top: coords.top }}
          className="no-print fixed -translate-x-1/2 -translate-y-full z-50 pointer-events-none max-w-[290px] px-2.5 py-1.5 rounded-[10px] bg-[#030E50] text-white text-[12px] font-sans not-italic font-medium shadow-[0_8px_20px_rgba(3,14,80,0.28)] whitespace-normal text-left leading-snug"
        >
          <span className="font-bold">{meta?.label ?? src}</span>
          <span className="block text-[#C3D7FC] mt-0.5">
            {meta ? formatMetaSummary(meta) : src}
          </span>
        </span>
      )}
    </span>
  );
}

function UnitTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center font-sans not-italic text-[11.5px] font-semibold text-[#475569] bg-[#F1F5FF] border border-[#C3D7FC] px-1.5 py-0.5 rounded-[6px] ml-1.5 align-middle">
      {children}
    </span>
  );
}

export function VarWithTooltip({
  children,
  tooltip,
}: {
  children: ReactNode;
  tooltip: string;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  const updatePosition = () => {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const clampedLeft = Math.max(16, Math.min(window.innerWidth - 16, rect.left + rect.width / 2));
    setCoords({
      left: clampedLeft,
      top: rect.top - 8,
    });
  };

  const handleOpen = () => {
    updatePosition();
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  return (
    <span className="relative inline-flex items-baseline">
      <button
        ref={btnRef}
        type="button"
        style={MATH_SERIF_STYLE}
        aria-label={tooltip}
        aria-expanded={open}
        onMouseEnter={handleOpen}
        onMouseLeave={() => setOpen(false)}
        onFocus={handleOpen}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          if (open) {
            setOpen(false);
          } else {
            handleOpen();
          }
        }}
        className="ck-focus italic font-medium text-inherit underline decoration-dotted decoration-[#94A3B8] underline-offset-4 hover:text-[#1E3FB2] hover:decoration-[#2875FB] rounded px-0.5 cursor-help transition-colors"
      >
        {children}
      </button>

      {open && coords && (
        <span
          role="tooltip"
          style={{ left: coords.left, top: coords.top }}
          className="no-print fixed -translate-x-1/2 -translate-y-full z-50 pointer-events-none px-2.5 py-1.5 rounded-[10px] bg-[#030E50] text-white text-[12px] font-sans not-italic font-medium shadow-[0_8px_20px_rgba(3,14,80,0.28)] whitespace-nowrap"
        >
          {tooltip}
        </span>
      )}
    </span>
  );
}

function ValuesUsedList({
  items,
  registry,
}: {
  items: ValueUsedItem[];
  registry: ValueSourceRegistry;
}) {
  if (!items || items.length === 0) return null;

  return (
    <div className="mt-2 pt-2 border-t border-dashed border-[var(--ck-border-subtle)] text-[12px] text-[#475569] leading-[1.45]">
      <span className="font-semibold text-[#334155] mr-1.5">Values used:</span>
      <ul className="mt-1 space-y-1">
        {items.map((item, idx) => {
          const meta = registry[item.src];
          if (!meta) return null;
          const style = getChipStyle(meta);
          const ev = meta.kind === 'constant' ? formatEvidenceLabel(meta.evidence) : null;
          return (
            <li key={`${item.src}-${idx}`} className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold text-[#0B1020] tabular-nums">
                {meta.label} = {item.value}
              </span>
              <span className="text-[#94A3B8]" aria-hidden="true">
                ·
              </span>
              <span
                className={`inline-flex items-center gap-1 px-1.5 py-0.25 text-[10.5px] font-bold rounded-[5px] tracking-wide ${style.chipClass}`}
              >
                {style.dotClass && (
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${style.dotClass}`}
                    aria-hidden="true"
                  />
                )}
                <span>{style.kindLabel}</span>
              </span>
              {meta.kind === 'input' && meta.source && (
                <span className="text-[#475569]">· {meta.source}</span>
              )}
              {meta.kind === 'constant' && (
                <span className="text-[#475569]">
                  {meta.source ? `· ${meta.source}` : ''}
                  {ev ? ` · ${ev}` : ''}
                </span>
              )}
              {meta.kind === 'calculated' && (
                <span className="text-[#475569]">
                  · {meta.fromStep ? `Step ${meta.fromStep}` : 'Calculated'}
                  {meta.how ? ` (${meta.how})` : ''}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function MathRow({
  label,
  lhs,
  formula,
  substituted,
  result,
  unit,
  resultSuffix,
  subNote,
  valuesUsed,
  registry,
  showSources = true,
}: {
  label: string;
  lhs: ReactNode;
  formula: ReactNode;
  substituted: ReactNode;
  result: ReactNode;
  unit?: string;
  resultSuffix?: ReactNode;
  subNote?: ReactNode;
  valuesUsed?: ValueUsedItem[];
  registry?: ValueSourceRegistry;
  showSources?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      {subNote && <div className="text-[12.5px] text-[#475569] leading-snug">{subNote}</div>}

      <div className="overflow-x-auto ck-scrollbar pb-0.5">
        <div className="w-max min-w-full grid grid-cols-[11rem_1.25rem_auto] sm:grid-cols-[13rem_1.25rem_auto] items-baseline gap-y-2 text-[14.5px] leading-[1.6]">
          {/* Line 1: Formula */}
          <div className="pr-3 flex items-baseline justify-between gap-2 min-w-0">
            <span className="font-sans text-[13px] font-medium text-[#475569] truncate">
              {label}
            </span>
            <span
              style={MATH_SERIF_STYLE}
              className="italic font-medium text-[#030E50] whitespace-nowrap shrink-0"
            >
              {lhs}
            </span>
          </div>
          <div className="text-center font-sans text-[#64748B] select-none">=</div>
          <div className="text-[#475569] whitespace-nowrap">{formula}</div>

          {/* Line 2: Numbers plugged in */}
          <div aria-hidden="true" />
          <div className="text-center font-sans text-[#64748B] select-none">=</div>
          <div className="font-sans tabular-nums text-[#0B1020] whitespace-nowrap">{substituted}</div>

          {/* Line 3: Result */}
          <div aria-hidden="true" />
          <div className="text-center font-sans font-bold text-[#030E50] select-none">=</div>
          <div className="font-sans font-bold text-[#030E50] tabular-nums whitespace-nowrap">
            {result}
            {unit && <UnitTag>{unit}</UnitTag>}
            {resultSuffix && (
              <span className="font-sans font-medium text-[12.5px] text-[#475569] ml-2">
                {resultSuffix}
              </span>
            )}
          </div>
        </div>
      </div>

      {showSources && valuesUsed && registry && (
        <ValuesUsedList items={valuesUsed} registry={registry} />
      )}
    </div>
  );
}

function FormulaCard({
  subheading,
  children,
  meaning,
}: {
  subheading?: string;
  children: ReactNode;
  meaning?: string;
}) {
  return (
    <div className="ck-opaque-panel p-4 sm:p-5 space-y-4">
      {subheading && (
        <div className="text-[13px] font-semibold text-[#1E3FB2]">{subheading}</div>
      )}
      <div className="space-y-4">{children}</div>
      {meaning && (
        <p className="text-[13.5px] text-[#334155] leading-[1.55] pt-2.5 border-t border-[var(--ck-border-subtle)]">
          <span className="font-semibold text-[#030E50]">What this means: </span>
          {meaning}
        </p>
      )}
    </div>
  );
}

function StepAccordion({
  stepNumber,
  title,
  summaryBadge,
  purpose,
  isOpen,
  onToggle,
  showSources,
  onToggleSources,
  children,
}: {
  stepNumber: number;
  title: string;
  summaryBadge: string;
  purpose?: { calculates: string; why: string };
  isOpen: boolean;
  onToggle: () => void;
  showSources: boolean;
  onToggleSources: () => void;
  children: ReactNode;
}) {
  return (
    <div className="rounded-[18px] border border-[var(--ck-border)] bg-white/80 overflow-hidden">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="ck-focus w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FF]/80 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[var(--blue-500)] text-white text-xs font-display font-bold tabular-nums shrink-0">
            {stepNumber}
          </span>
          <div className="min-w-0">
            <div className="font-display text-[15px] font-bold text-[#030E50] truncate">
              {title}
            </div>
            <div className="text-[13px] text-[#475569] tabular-nums truncate">
              {summaryBadge}
            </div>
          </div>
        </div>
        <ChevronDown
          className={`w-5 h-5 text-[#1E3FB2] shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <div
        className="ck-collapse-grid"
        data-open={isOpen ? 'true' : 'false'}
        aria-hidden={!isOpen}
      >
        <div className="ck-collapse-inner">
          <div className="p-4 sm:p-5 pt-3 border-t border-[var(--ck-border-subtle)] space-y-3">
            {purpose && (
              <div className="flex flex-wrap items-start justify-between gap-2 rounded-[12px] bg-[#F8FAFF] border border-[#DCE8FE] px-3.5 py-2.5 text-[13px] text-[#475569] leading-[1.45]">
                <div className="space-y-0.5 flex-1 min-w-[220px]">
                  <p>
                    <strong className="font-semibold text-[#030E50]">Calculates:</strong>{' '}
                    {purpose.calculates}
                  </p>
                  <p>
                    <strong className="font-semibold text-[#030E50]">Why:</strong> {purpose.why}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleSources}
                  className="ck-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[12px] font-semibold text-[#1E3FB2] bg-white border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors shrink-0 cursor-pointer"
                >
                  {showSources ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{showSources ? 'Hide sources' : 'Show sources'}</span>
                </button>
              </div>
            )}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function PenaltyBreakdownRows({
  candidate,
  drug,
  registry,
  showSources,
}: {
  candidate: CandidateScoreRow;
  drug: DrugMetadata;
  registry: ValueSourceRegistry;
  showSources: boolean;
}) {
  const isWinner = candidate.isWinner;
  const cmaxSrc = isWinner ? 'cmax' : 'cand_cmax';
  const cavgSrc = isWinner ? 'cavg' : 'cand_cavg';
  const cbedSrc = isWinner ? 'c_bed' : 'cand_c_bed';
  const tabletsSrc = isWinner ? 'tablets_per_day' : 'cand_tablets_per_day';
  const dosesSrc = isWinner ? 'doses_per_day' : 'cand_doses_per_day';
  const toxSrc = isWinner ? 'tox_penalty' : 'cand_tox_penalty';
  const sleepSrc = isWinner ? 'sleep_penalty' : 'cand_sleep_penalty';
  const midPenSrc = isWinner ? 'mid_penalty' : 'cand_mid_penalty';
  const pillSrc = isWinner ? 'pill_penalty' : 'cand_pill_penalty';

  const alertTerm = 5.0 * Math.max(0, candidate.cmax - candidate.alertNgMl);
  const ceilTerm = 0.8 * Math.max(0, candidate.cmax - candidate.targetMaxNgMl);
  const midDisplay = Number(candidate.midTarget.toFixed(2));
  const tabletsDisplay = Number(candidate.totalUnits.toFixed(2));

  const vCmax = <VarWithTooltip tooltip="Cmax: peak blood concentration, ng/mL">C<Sub>max</Sub></VarWithTooltip>;
  const vCavg = <VarWithTooltip tooltip="Cavg: average blood concentration, ng/mL">C<Sub>avg</Sub></VarWithTooltip>;
  const vCbed = <VarWithTooltip tooltip="Cbed: bedtime blood concentration, ng/mL">C<Sub>bed</Sub></VarWithTooltip>;
  const vAlert = <VarWithTooltip tooltip="Alert: laboratory alert level, ng/mL">Alert</VarWithTooltip>;
  const vTargetMin = <VarWithTooltip tooltip="TargetMin: lower target bound, ng/mL">TargetMin</VarWithTooltip>;
  const vTargetMax = <VarWithTooltip tooltip="TargetMax: upper target bound, ng/mL">TargetMax</VarWithTooltip>;
  const vSleepCut = <VarWithTooltip tooltip="SleepCutoff: bedtime ceiling, ng/mL">SleepCutoff</VarWithTooltip>;
  const vMid = <VarWithTooltip tooltip="Mid: midpoint of target range, ng/mL">Mid</VarWithTooltip>;

  return (
    <div className="space-y-4">
      <p className="text-[12.5px] text-[#475569] leading-[1.5] rounded-[10px] bg-[#F8FAFF] border border-[#DCE8FE] px-3 py-2">
        <span className="font-mono font-semibold text-[#030E50]">max(0, x)</span> means: use{' '}
        <span className="font-mono font-semibold text-[#030E50]">x</span> if it is positive,
        otherwise <span className="font-mono font-semibold text-[#030E50]">0</span>. That is why
        many penalties are exactly{' '}
        <span className="font-mono font-semibold text-[#030E50]">0.00</span>.
      </p>

      {/* a) ToxPen */}
      <div className="space-y-1.5">
        <MathRow
          label="ToxPen"
          lhs={<span className="font-sans not-italic font-semibold">ToxPen</span>}
          formula={
            <span>
              5 × max(0, {vCmax} − {vAlert}) + 0.8 × max(0, {vCmax} − {vTargetMax})
            </span>
          }
          substituted={
            <span>
              <NumChip src="weight_tox_alert" registry={registry}>5</NumChip> × max(0,{' '}
              <NumChip src={cmaxSrc} registry={registry}>{candidate.cmax.toFixed(2)}</NumChip> −{' '}
              <NumChip src="alert_level" registry={registry}>{candidate.alertNgMl}</NumChip>) +{' '}
              <NumChip src="weight_tox_ceil" registry={registry}>0.8</NumChip> × max(0,{' '}
              <NumChip src={cmaxSrc} registry={registry}>{candidate.cmax.toFixed(2)}</NumChip> −{' '}
              <NumChip src="target_max" registry={registry}>{candidate.targetMaxNgMl}</NumChip>) ={' '}
              <NumChip src="tox_term_alert" registry={registry}>{alertTerm.toFixed(2)}</NumChip> +{' '}
              <NumChip src="tox_term_ceil" registry={registry}>{ceilTerm.toFixed(2)}</NumChip>
            </span>
          }
          result={
            <NumChip src={toxSrc} registry={registry}>
              {candidate.toxPenalty.toFixed(2)}
            </NumChip>
          }
          unit="pts"
          resultSuffix={
            candidate.toxPenalty < 0.005
              ? `Cmax ${candidate.cmax.toFixed(2)} is below the target max ${candidate.targetMaxNgMl}, so no penalty.`
              : undefined
          }
          valuesUsed={[
            { src: 'weight_tox_alert', value: '5' },
            { src: 'weight_tox_ceil', value: '0.8' },
            { src: 'alert_level', value: `${candidate.alertNgMl} ng/mL` },
            { src: 'target_max', value: `${candidate.targetMaxNgMl} ng/mL` },
            { src: cmaxSrc, value: `${candidate.cmax.toFixed(2)} ng/mL` },
            { src: 'tox_term_alert', value: `${alertTerm.toFixed(2)} pts` },
            { src: 'tox_term_ceil', value: `${ceilTerm.toFixed(2)} pts` },
            { src: toxSrc, value: `${candidate.toxPenalty.toFixed(2)} pts` },
          ]}
          registry={registry}
          showSources={showSources}
        />
        <p className="text-[12.5px] text-[#475569] leading-snug">
          Subtracts points when the highest level goes above the target range (small penalty) or above the alert level (large penalty).
        </p>
      </div>

      {/* b) SleepPen */}
      <div className="pt-3 border-t border-[var(--ck-border-subtle)] space-y-1.5">
        {candidate.sleepCutoffNgMl === null ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-[#475569]">SleepPen:</span>
                <span className="text-[#475569]">Not used for this medicine</span>
              </div>
              <div className="flex items-center font-bold text-[#030E50] tabular-nums">
                <NumChip src={sleepSrc} registry={registry}>
                  0.00
                </NumChip>
                <UnitTag>pts</UnitTag>
              </div>
            </div>
            {showSources && (
              <ValuesUsedList
                items={[{ src: sleepSrc, value: '0.00 pts (no bedtime cutoff)' }]}
                registry={registry}
              />
            )}
          </div>
        ) : (
          <MathRow
            label="SleepPen"
            lhs={<span className="font-sans not-italic font-semibold">SleepPen</span>}
            formula={
              <span>
                8 × max(0, {vCbed} − {vSleepCut})
              </span>
            }
            substituted={
              <span>
                <NumChip src="weight_sleep" registry={registry}>8</NumChip> × max(0,{' '}
                <NumChip src={cbedSrc} registry={registry}>
                  {(candidate.cBed ?? 0).toFixed(2)}
                </NumChip>{' '}
                −{' '}
                <NumChip src="sleep_cutoff" registry={registry}>
                  {candidate.sleepCutoffNgMl}
                </NumChip>
                )
              </span>
            }
            result={
              <NumChip src={sleepSrc} registry={registry}>
                {candidate.sleepPenalty.toFixed(2)}
              </NumChip>
            }
            unit="pts"
            resultSuffix={
              candidate.sleepPenalty < 0.005 && candidate.cBed !== null
                ? `Cbed ${candidate.cBed.toFixed(2)} is below the sleep cutoff ${candidate.sleepCutoffNgMl}, so no penalty.`
                : undefined
            }
            valuesUsed={[
              { src: 'weight_sleep', value: '8' },
              { src: 'sleep_cutoff', value: `${candidate.sleepCutoffNgMl} ng/mL` },
              { src: cbedSrc, value: `${(candidate.cBed ?? 0).toFixed(2)} ng/mL` },
              { src: sleepSrc, value: `${candidate.sleepPenalty.toFixed(2)} pts` },
            ]}
            registry={registry}
            showSources={showSources}
          />
        )}
        <p className="text-[12.5px] text-[#475569] leading-snug">
          Subtracts points when the level at bedtime is above the sleep cutoff.
        </p>
      </div>

      {/* c) MidPen */}
      <div className="pt-3 border-t border-[var(--ck-border-subtle)] space-y-3">
        <MathRow
          label="Midpoint"
          lhs={vMid}
          formula={
            <span>
              ({vTargetMin} + {vTargetMax}) ÷ 2
            </span>
          }
          substituted={
            <span>
              (<NumChip src="target_min" registry={registry}>{drug.therapeutic_min_ng_ml}</NumChip>{' '}
              + <NumChip src="target_max" registry={registry}>{candidate.targetMaxNgMl}</NumChip>) ÷{' '}
              <NumChip src="const_2" registry={registry}>2</NumChip>
            </span>
          }
          result={
            <NumChip src="mid_target" registry={registry}>
              {midDisplay}
            </NumChip>
          }
          unit="ng/mL"
          valuesUsed={[
            { src: 'target_min', value: `${drug.therapeutic_min_ng_ml} ng/mL` },
            { src: 'target_max', value: `${candidate.targetMaxNgMl} ng/mL` },
            { src: 'const_2', value: '2' },
            { src: 'mid_target', value: `${midDisplay} ng/mL` },
          ]}
          registry={registry}
          showSources={showSources}
        />

        <div className="space-y-1.5">
          <MathRow
            label="MidPen"
            lhs={<span className="font-sans not-italic font-semibold">MidPen</span>}
            formula={
              <span>
                |{vCavg} − {vMid}| ÷ {vMid} × 10
              </span>
            }
            substituted={
              <span>
                |<NumChip src={cavgSrc} registry={registry}>{candidate.cavg.toFixed(2)}</NumChip> −{' '}
                <NumChip src="mid_target" registry={registry}>{midDisplay}</NumChip>| ÷{' '}
                <NumChip src="mid_target" registry={registry}>{midDisplay}</NumChip> ×{' '}
                <NumChip src="weight_mid" registry={registry}>10</NumChip>
              </span>
            }
            result={
              <NumChip src={midPenSrc} registry={registry}>
                {candidate.midPenalty.toFixed(2)}
              </NumChip>
            }
            unit="pts"
            resultSuffix={
              candidate.midPenalty < 0.005
                ? `Cavg ${candidate.cavg.toFixed(2)} equals the midpoint ${midDisplay}, so no penalty.`
                : undefined
            }
            valuesUsed={[
              { src: cavgSrc, value: `${candidate.cavg.toFixed(2)} ng/mL` },
              { src: 'mid_target', value: `${midDisplay} ng/mL` },
              { src: 'weight_mid', value: '10' },
              { src: midPenSrc, value: `${candidate.midPenalty.toFixed(2)} pts` },
            ]}
            registry={registry}
            showSources={showSources}
          />
          <p className="text-[12.5px] text-[#475569] leading-snug">
            Prefers an average level near the middle of the target range.
          </p>
        </div>
      </div>

      {/* d) PillPen */}
      <div className="pt-3 border-t border-[var(--ck-border-subtle)] space-y-1.5">
        <MathRow
          label="PillPen"
          lhs={<span className="font-sans not-italic font-semibold">PillPen</span>}
          formula={
            <span>0.6 × tablets per day + 1.2 × doses per day</span>
          }
          substituted={
            <span>
              <NumChip src="weight_pill" registry={registry}>0.6</NumChip> ×{' '}
              <NumChip src={tabletsSrc} registry={registry}>{tabletsDisplay}</NumChip> +{' '}
              <NumChip src="weight_slot" registry={registry}>1.2</NumChip> ×{' '}
              <NumChip src={dosesSrc} registry={registry}>{candidate.dosesPerDay}</NumChip>
            </span>
          }
          result={
            <NumChip src={pillSrc} registry={registry}>
              {candidate.pillPenalty.toFixed(2)}
            </NumChip>
          }
          unit="pts"
          resultSuffix={
            candidate.pillPenalty < 0.005
              ? '0 tablets and 0 doses, so no penalty.'
              : undefined
          }
          valuesUsed={[
            { src: 'weight_pill', value: '0.6' },
            { src: tabletsSrc, value: `${tabletsDisplay} tablets/day` },
            { src: 'weight_slot', value: '1.2' },
            { src: dosesSrc, value: `${candidate.dosesPerDay} doses/day` },
            { src: pillSrc, value: `${candidate.pillPenalty.toFixed(2)} pts` },
          ]}
          registry={registry}
          showSources={showSources}
        />
        <p className="text-[12.5px] text-[#475569] leading-snug">
          Prefers fewer tablets and fewer dosing times for the same result.
        </p>
      </div>
    </div>
  );
}

export function StepByStepCalculator({ data }: StepByStepCalculatorProps) {
  const { drug, metrics, request } = data;

  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({
    1: true,
    2: false,
    3: false,
    4: false,
    5: false,
  });

  const [stepSourcesOpen, setStepSourcesOpen] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: true,
    5: true,
  });

  const [showEachEarlier, setShowEachEarlier] = useState(false);
  const [expandedCandidates, setExpandedCandidates] = useState<Record<number, boolean>>({
    0: true,
  });

  const toggleCandidate = (idx: number) => {
    setExpandedCandidates((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const calc = useMemo(() => computeStepByStep(data), [data]);
  const registry = useMemo(() => buildValueSourceRegistry(data, calc), [data, calc]);

  const matchesSimulation =
    Math.abs(calc.cmaxNgMl - metrics.cmax_ng_ml) < 0.015 &&
    Math.abs(calc.ttrPct - metrics.ttr_pct) < 0.15;

  const toggleStep = (step: number) => {
    setOpenSteps((prev) => ({ ...prev, [step]: !prev[step] }));
  };

  const toggleStepSources = (step: number) => {
    setStepSourcesOpen((prev) => ({ ...prev, [step]: !prev[step] }));
  };

  const isStimulant = drug.category === 'stimulant';
  const keStr = formatKeValue(calc.ke);
  const vdDisplay = Number(calc.vdL.toFixed(1));
  const finalDayNum = Math.floor(drug.simulation_hours / 24);
  const evalEndClean = Number(calc.evalEndHours.toFixed(2));

  const wakeH = parseHhmmToHours(calc.wakeTime);
  const bedH = parseHhmmToHours(calc.bedTime);
  const rawAwakeDiff = Number(((((bedH - wakeH) % 24) + 24) % 24).toFixed(2));
  const usedAwakeFallback = rawAwakeDiff < 6;
  const wakeClock12 = formatHoursToClock(wakeH);
  const bedClock12 = formatHoursToClock(bedH);

  const evalWindowSubheading = isStimulant
    ? `Evaluated window: Day ${finalDayNum}, ${calc.evalStartHours}–${evalEndClean} h (${wakeClock12} → ${bedClock12})`
    : `Evaluated window: Day ${finalDayNum}, ${calc.evalStartHours}–${evalEndClean} h (full 24 h steady-state day)`;

  const peakHoursSinceWake = Number((calc.tPeakDayAbsHours - calc.evalStartHours).toFixed(2));
  const peakMatchesStep3Cmax = Math.abs(calc.totalConcAtDayPeakNgMl - calc.cmaxNgMl) < 0.01;
  const nGaps = Math.max(0, calc.totalGridPoints - 1);

  const statusLabel =
    calc.safetyStatus === 'toxic_risk'
      ? 'Exceeds Alert Level'
      : calc.safetyStatus === 'elevated'
        ? 'Above Target Range'
        : 'Within Target Range';

  const winner = calc.winnerOption;
  const top3Candidates = calc.topCandidates.slice(0, 3);

  // Reusable variable elements with hover/tap tooltips
  const vW = <VarWithTooltip tooltip="W: body weight, kg">W</VarWithTooltip>;
  const vD = <VarWithTooltip tooltip="D: single dose, mg">D</VarWithTooltip>;
  const vCL = <VarWithTooltip tooltip="CL: clearance, L/h">CL</VarWithTooltip>;
  const vVd = (
    <VarWithTooltip tooltip="Vd: volume of distribution, L">
      V<Sub>d</Sub>
    </VarWithTooltip>
  );
  const vKa = (
    <VarWithTooltip tooltip="ka: absorption rate, per hour">
      k<Sub>a</Sub>
    </VarWithTooltip>
  );
  const vKe = (
    <VarWithTooltip tooltip="ke: elimination rate, per hour">
      k<Sub>e</Sub>
    </VarWithTooltip>
  );
  const vThalf = (
    <VarWithTooltip tooltip="t½: half-life, h">
      t<Sub>½</Sub>
    </VarWithTooltip>
  );
  const vT = <VarWithTooltip tooltip="t: time since dose, h">t</VarWithTooltip>;
  const vDeltaT = (
    <VarWithTooltip tooltip="Δt: hours from dose to day peak, h">Δt</VarWithTooltip>
  );
  const vTpeak = (
    <VarWithTooltip tooltip="tpeak: single-dose peak time, h">
      t<Sub>peak</Sub>
    </VarWithTooltip>
  );
  const vTpeakDay = (
    <VarWithTooltip tooltip="tpeak,day: hours after wake when day peak happens">
      t<Sub>peak,day</Sub>
    </VarWithTooltip>
  );
  const vAgut = (
    <VarWithTooltip tooltip="Agut: drug left in gut, mg">
      A<Sub>gut</Sub>
    </VarWithTooltip>
  );
  const vAc = (
    <VarWithTooltip tooltip="Ac: drug in bloodstream, mg">
      A<Sub>c</Sub>
    </VarWithTooltip>
  );
  const vC = <VarWithTooltip tooltip="C: blood concentration, ng/mL">C</VarWithTooltip>;
  const vCpeak = (
    <VarWithTooltip tooltip="Cpeak: day's highest concentration, ng/mL">
      C<Sub>peak</Sub>
    </VarWithTooltip>
  );
  const vCmax = (
    <VarWithTooltip tooltip="Cmax: peak blood concentration, ng/mL">
      C<Sub>max</Sub>
    </VarWithTooltip>
  );
  const vCavg = (
    <VarWithTooltip tooltip="Cavg: average blood concentration, ng/mL">
      C<Sub>avg</Sub>
    </VarWithTooltip>
  );
  const vTTR = <VarWithTooltip tooltip="TTR: time in target range, %">TTR</VarWithTooltip>;
  const vCbed = (
    <VarWithTooltip tooltip="Cbed: bedtime blood concentration, ng/mL">
      C<Sub>bed</Sub>
    </VarWithTooltip>
  );
  const vN = (
    <VarWithTooltip tooltip="N: total sampled readings in scored window">N</VarWithTooltip>
  );
  const vWin = (
    <VarWithTooltip tooltip="Window: scored duration (eval_end − eval_start), h">
      W<Sub>win</Sub>
    </VarWithTooltip>
  );
  const vDt = (
    <VarWithTooltip tooltip="Δt_grid: reading interval (0.5 h or 0.25 h)">
      Δt<Sub>grid</Sub>
    </VarWithTooltip>
  );

  return (
    <section className="ck-card p-5 sm:p-6 space-y-5 ck-stagger-card">
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--ck-border-subtle)]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
            aria-hidden="true"
          >
            <Calculator className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#030E50]">
              Step-by-Step Calculation
            </h3>
            <p className="text-sm text-[#475569] mt-0.5 leading-[1.45]">
              Worked closed-form 1-compartment math using the exact numbers from your simulation.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center px-3.5 py-1.5 text-[13px] font-semibold rounded-full border whitespace-nowrap ${
            matchesSimulation
              ? 'bg-[var(--status-safe-bg)] text-[var(--status-safe-text)] border-[var(--status-safe-border)]'
              : 'bg-[var(--status-elevated-bg)] text-[var(--status-elevated-text)] border-[var(--status-elevated-border)]'
          }`}
        >
          {matchesSimulation ? 'Calculator matches simulation' : 'Synced with simulation'}
        </span>
      </div>

      {/* One-line Value Tag Legend */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-[#475569] px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-bold rounded-[6px] text-[#0F514C] bg-[#F0FDFA] border border-[#2DD4BF]">
            INPUT
          </span>
          <span>(you entered it)</span>
        </span>
        <span className="text-[#94A3B8]" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[11px] font-bold rounded-[6px] text-[#92400E] bg-[#FFFBEB] border border-[#FBBF24]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#0D9488]" aria-hidden="true" />
            CONSTANT
          </span>
          <span>(fixed in the model, with source)</span>
        </span>
        <span className="text-[#94A3B8]" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-bold rounded-[6px] text-[#1E3FB2] bg-[#EAF1FF] border border-[#C3D7FC]/85">
            CALCULATED
          </span>
          <span>(worked out in a step)</span>
        </span>
      </div>

      {/* Read-Only Summary Strip: From your inputs */}
      <div className="ck-subcard px-4 py-3.5 flex flex-wrap items-center gap-y-2.5 gap-x-3 cursor-default select-text">
        <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1E3FB2] mr-1">
          From your inputs
        </span>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[13.5px] font-semibold text-[#030E50] tabular-nums">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--ck-border)]">
            <span style={MATH_SERIF_STYLE} className="italic">
              W
            </span>
            <span>=</span>
            <NumChip src="weight" registry={registry}>
              {calc.weightKg}
            </NumChip>
            <span>kg</span>
          </span>

          <span className="text-[#94A3B8]" aria-hidden="true">
            |
          </span>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--ck-border)]">
            <span style={MATH_SERIF_STYLE} className="italic">
              D
            </span>
            <span>=</span>
            <NumChip src="dose_per_time" registry={registry}>
              {calc.dosePerTimeMg}
            </NumChip>
            <span>mg ×</span>
            <NumChip src="doses_per_day" registry={registry}>
              {calc.dosesPerDay}
            </NumChip>
            <span>/day</span>
          </span>

          <span className="text-[#94A3B8]" aria-hidden="true">
            |
          </span>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--ck-border)]">
            <span style={MATH_SERIF_STYLE} className="italic">
              t
            </span>
            <span>=</span>
            <NumChip src="t_peak_single" registry={registry}>
              {calc.tPeakSingleHours.toFixed(2)}
            </NumChip>
            <span>h</span>
            <span className="text-[12px] font-normal text-[#475569]">(single-dose peak)</span>
          </span>

          <span className="text-[#94A3B8]" aria-hidden="true">
            |
          </span>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--ck-border)]">
            <span>Peak =</span>
            <NumChip src="peak_clock" registry={registry}>
              {calc.peakEffectClock}
            </NumChip>
            <span className="text-[12px] font-normal text-[#475569]">(day&apos;s highest level)</span>
          </span>
        </div>
      </div>

      {/* Collapsible 5 Steps */}
      <div className="space-y-3">
        {/* Step 1: Inputs & Body Numbers */}
        <StepAccordion
          stepNumber={1}
          title="Step 1 · Inputs & Body Numbers"
          summaryBadge={`CL = ${calc.clLh.toFixed(1)} L/h · Vd = ${vdDisplay} L · ke = ${keStr} per hour · t½ = ${calc.tHalfHours.toFixed(2)} h`}
          purpose={{
            calculates:
              'your clearance (CL), volume (Vd), elimination rate (ke) and half-life from your weight and other inputs.',
            why: 'these set how fast your body removes the drug, which shapes every curve after.',
          }}
          isOpen={Boolean(openSteps[1])}
          onToggle={() => toggleStep(1)}
          showSources={Boolean(stepSourcesOpen[1])}
          onToggleSources={() => toggleStepSources(1)}
        >
          <FormulaCard
            meaning={`Your body clears half of each dose every ${calc.tHalfHours.toFixed(2)} hours across ${vdDisplay} L.`}
          >
            {drug.pk_constants.allometric_cl ? (
              <MathRow
                label="Clearance"
                lhs={vCL}
                formula={
                  <span>
                    <VarWithTooltip tooltip="CL_tv: typical 70 kg clearance">CL_tv</VarWithTooltip> × (
                    {vW} ÷ 70)
                    <Sup>0.75</Sup>
                  </span>
                }
                substituted={
                  <span>
                    <NumChip src="cl_tv" registry={registry}>
                      {drug.pk_constants.cl_tv_lh}
                    </NumChip>{' '}
                    × (<NumChip src="weight" registry={registry}>{calc.weightKg}</NumChip> ÷{' '}
                    <NumChip src="ref_weight_70" registry={registry}>70</NumChip>)
                    <Sup>
                      <NumChip src="allometric_exp_075" registry={registry}>0.75</NumChip>
                    </Sup>
                  </span>
                }
                result={
                  <NumChip src="cl_lh" registry={registry}>
                    {calc.clLh.toFixed(1)}
                  </NumChip>
                }
                unit="L/h"
                valuesUsed={[
                  { src: 'cl_tv', value: `${drug.pk_constants.cl_tv_lh} L/h` },
                  { src: 'weight', value: `${calc.weightKg} kg` },
                  { src: 'ref_weight_70', value: '70 kg' },
                  { src: 'allometric_exp_075', value: '0.75' },
                  { src: 'cl_lh', value: `${calc.clLh.toFixed(1)} L/h` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[1])}
              />
            ) : (
              <MathRow
                label="Clearance"
                lhs={vCL}
                formula={<span>fixed population clearance</span>}
                substituted={
                  <NumChip src="cl_tv" registry={registry}>
                    {drug.pk_constants.cl_tv_lh.toFixed(1)}
                  </NumChip>
                }
                result={
                  <NumChip src="cl_lh" registry={registry}>
                    {calc.clLh.toFixed(1)}
                  </NumChip>
                }
                unit="L/h"
                valuesUsed={[
                  { src: 'cl_tv', value: `${drug.pk_constants.cl_tv_lh.toFixed(1)} L/h` },
                  { src: 'cl_lh', value: `${calc.clLh.toFixed(1)} L/h` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[1])}
              />
            )}

            {drug.pk_constants.vd_per_kg_l !== undefined ? (
              <MathRow
                label="Volume"
                lhs={vVd}
                formula={
                  <span>
                    <VarWithTooltip tooltip="Vd/kg: volume per kg body weight">V_d/kg</VarWithTooltip> ×{' '}
                    {vW}
                  </span>
                }
                substituted={
                  <span>
                    <NumChip src="vd_per_kg" registry={registry}>
                      {drug.pk_constants.vd_per_kg_l}
                    </NumChip>{' '}
                    × <NumChip src="weight" registry={registry}>{calc.weightKg}</NumChip>
                  </span>
                }
                result={
                  <NumChip src="vd_l" registry={registry}>
                    {vdDisplay}
                  </NumChip>
                }
                unit="L"
                valuesUsed={[
                  { src: 'vd_per_kg', value: `${drug.pk_constants.vd_per_kg_l} L/kg` },
                  { src: 'weight', value: `${calc.weightKg} kg` },
                  { src: 'vd_l', value: `${vdDisplay} L` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[1])}
              />
            ) : drug.pk_constants.allometric_vd ? (
              <MathRow
                label="Volume"
                lhs={vVd}
                formula={
                  <span>
                    <VarWithTooltip tooltip="Vd_tv: typical 70 kg volume">V_d,tv</VarWithTooltip> × (
                    {vW} ÷ 70)
                  </span>
                }
                substituted={
                  <span>
                    <NumChip src="vd_tv" registry={registry}>
                      {drug.pk_constants.vd_tv_l ?? 1330}
                    </NumChip>{' '}
                    × (<NumChip src="weight" registry={registry}>{calc.weightKg}</NumChip> ÷{' '}
                    <NumChip src="ref_weight_70" registry={registry}>70</NumChip>)
                  </span>
                }
                result={
                  <NumChip src="vd_l" registry={registry}>
                    {vdDisplay}
                  </NumChip>
                }
                unit="L"
                valuesUsed={[
                  { src: 'vd_tv', value: `${drug.pk_constants.vd_tv_l ?? 1330} L` },
                  { src: 'weight', value: `${calc.weightKg} kg` },
                  { src: 'ref_weight_70', value: '70 kg' },
                  { src: 'vd_l', value: `${vdDisplay} L` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[1])}
              />
            ) : (
              <MathRow
                label="Volume"
                lhs={vVd}
                formula={<span>fixed population volume</span>}
                substituted={
                  <NumChip src="vd_tv" registry={registry}>
                    {drug.pk_constants.vd_tv_l ?? 500}
                  </NumChip>
                }
                result={
                  <NumChip src="vd_l" registry={registry}>
                    {vdDisplay}
                  </NumChip>
                }
                unit="L"
                valuesUsed={[
                  { src: 'vd_tv', value: `${drug.pk_constants.vd_tv_l ?? 500} L` },
                  { src: 'vd_l', value: `${vdDisplay} L` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[1])}
              />
            )}

            <MathRow
              label="Elimination rate"
              lhs={vKe}
              formula={
                <span>
                  {vCL} ÷ {vVd}
                </span>
              }
              substituted={
                <span>
                  <NumChip src="cl_lh" registry={registry}>
                    {calc.clLh.toFixed(1)}
                  </NumChip>{' '}
                  ÷ <NumChip src="vd_l" registry={registry}>{vdDisplay}</NumChip>
                </span>
              }
              result={
                <NumChip src="ke" registry={registry}>
                  {keStr}
                </NumChip>
              }
              unit="per hour"
              valuesUsed={[
                { src: 'cl_lh', value: `${calc.clLh.toFixed(1)} L/h` },
                { src: 'vd_l', value: `${vdDisplay} L` },
                { src: 'ke', value: `${keStr} per h` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[1])}
            />

            <MathRow
              label="Half-life"
              lhs={vThalf}
              formula={<span>ln(2) ÷ {vKe}</span>}
              substituted={
                <span>
                  <NumChip src="ln2_0693" registry={registry}>
                    0.693
                  </NumChip>{' '}
                  ÷ <NumChip src="ke" registry={registry}>{keStr}</NumChip>
                </span>
              }
              result={
                <NumChip src="t_half" registry={registry}>
                  {calc.tHalfHours.toFixed(2)}
                </NumChip>
              }
              unit="h"
              valuesUsed={[
                { src: 'ln2_0693', value: '0.693' },
                { src: 'ke', value: `${keStr} per h` },
                { src: 't_half', value: `${calc.tHalfHours.toFixed(2)} h` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[1])}
            />

            <MathRow
              label="Awake window"
              lhs={
                <VarWithTooltip tooltip="Awake hours: bedtime minus wake time (minimum 6 h, else 15 h fallback)">
                  t<Sub>awake</Sub>
                </VarWithTooltip>
              }
              formula={<span>bed − wake (if &lt; 6 h, use 15 h)</span>}
              substituted={
                usedAwakeFallback ? (
                  <span>
                    <NumChip src="bed_time" registry={registry}>{calc.bedTime}</NumChip> −{' '}
                    <NumChip src="wake_time" registry={registry}>{calc.wakeTime}</NumChip> ={' '}
                    {rawAwakeDiff} h &lt; <NumChip src="awake_min_6" registry={registry}>6</NumChip> h
                    → <NumChip src="awake_fallback_15" registry={registry}>15</NumChip> h rule
                  </span>
                ) : (
                  <span>
                    <NumChip src="bed_time" registry={registry}>{calc.bedTime}</NumChip> −{' '}
                    <NumChip src="wake_time" registry={registry}>{calc.wakeTime}</NumChip>
                  </span>
                )
              }
              result={
                <NumChip src="awake_hours" registry={registry}>
                  {calc.awakeHours}
                </NumChip>
              }
              unit="h"
              resultSuffix={`Absorption rate ka = ${calc.ka} h⁻¹`}
              valuesUsed={[
                { src: 'wake_time', value: `${calc.wakeTime} (${wakeClock12})` },
                { src: 'bed_time', value: `${calc.bedTime} (${bedClock12})` },
                ...(usedAwakeFallback
                  ? [
                      { src: 'awake_min_6', value: '6 h' },
                      { src: 'awake_fallback_15', value: '15 h' },
                    ]
                  : []),
                { src: 'awake_hours', value: `${calc.awakeHours} h` },
                { src: 'ka', value: `${calc.ka} per h` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[1])}
            />
          </FormulaCard>
        </StepAccordion>

        {/* Step 2: Level at One Moment */}
        <StepAccordion
          stepNumber={2}
          title="Step 2 · Level at One Moment"
          summaryBadge={`One dose at ${calc.tPeakSingleHours.toFixed(2)} h: ${calc.cSingleNgMl.toFixed(2)} ng/mL · Day peak (${calc.peakEffectClock}): ${calc.totalConcAtDayPeakNgMl.toFixed(2)} ng/mL`}
          purpose={{
            calculates:
              "the blood level from one dose at its peak, then from all doses added together at the day's highest level.",
            why: 'shows how single-dose math builds the real daily curve, because doses stack.',
          }}
          isOpen={Boolean(openSteps[2])}
          onToggle={() => toggleStep(2)}
          showSources={Boolean(stepSourcesOpen[2])}
          onToggleSources={() => toggleStepSources(2)}
        >
          {/* Sub-block 1: Single dose at its own peak */}
          <FormulaCard
            subheading={`Single dose evaluated at its own peak (${calc.tPeakSingleHours.toFixed(2)} h)`}
            meaning={`One dose reaches ${calc.cSingleNgMl.toFixed(2)} ng/mL at its ${calc.tPeakSingleHours.toFixed(2)}-hour single-dose peak.`}
          >
            <MathRow
              label="Single-dose peak"
              lhs={vTpeak}
              formula={
                <span>
                  ln({vKa} ÷ {vKe}) ÷ ({vKa} − {vKe})
                </span>
              }
              substituted={
                <span>
                  ln(<NumChip src="ka" registry={registry}>{calc.ka}</NumChip> ÷{' '}
                  <NumChip src="ke" registry={registry}>{keStr}</NumChip>) ÷ (
                  <NumChip src="ka" registry={registry}>{calc.ka}</NumChip> −{' '}
                  <NumChip src="ke" registry={registry}>{keStr}</NumChip>)
                </span>
              }
              result={
                <NumChip src="t_peak_single" registry={registry}>
                  {calc.tPeakSingleHours.toFixed(2)}
                </NumChip>
              }
              unit="h"
              resultSuffix="single-dose peak"
              valuesUsed={[
                { src: 'ka', value: `${calc.ka} per h` },
                { src: 'ke', value: `${keStr} per h` },
                { src: 't_peak_single', value: `${calc.tPeakSingleHours.toFixed(2)} h` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[2])}
            />

            <MathRow
              label="Gut amount"
              lhs={vAgut}
              formula={
                <span>
                  {vD} × <span style={MATH_SERIF_STYLE} className="italic">e</span>
                  <Sup>
                    −{vKa} × {vT}
                  </Sup>
                </span>
              }
              substituted={
                <span>
                  <NumChip src="dose_per_time" registry={registry}>
                    {calc.dosePerTimeMg}
                  </NumChip>{' '}
                  ×{' '}
                  <span style={MATH_SERIF_STYLE} className="italic">
                    e
                  </span>
                  <Sup>
                    −<NumChip src="ka" registry={registry}>{calc.ka}</NumChip> ×{' '}
                    <NumChip src="t_peak_single" registry={registry}>
                      {calc.tPeakSingleHours.toFixed(2)}
                    </NumChip>
                  </Sup>
                </span>
              }
              result={
                <NumChip src="a_gut" registry={registry}>
                  {calc.aGutMg.toFixed(2)}
                </NumChip>
              }
              unit="mg"
              valuesUsed={[
                { src: 'dose_per_time', value: `${calc.dosePerTimeMg} mg` },
                { src: 'ka', value: `${calc.ka} per h` },
                { src: 't_peak_single', value: `${calc.tPeakSingleHours.toFixed(2)} h` },
                { src: 'a_gut', value: `${calc.aGutMg.toFixed(2)} mg` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[2])}
            />

            <MathRow
              label="Blood amount"
              lhs={vAc}
              formula={
                <span>
                  {vD} ×{' '}
                  <Frac
                    num={vKa}
                    den={
                      <span>
                        {vKa} − {vKe}
                      </span>
                    }
                  />{' '}
                  × (<span style={MATH_SERIF_STYLE} className="italic">e</span>
                  <Sup>
                    −{vKe} × {vT}
                  </Sup>{' '}
                  − <span style={MATH_SERIF_STYLE} className="italic">e</span>
                  <Sup>
                    −{vKa} × {vT}
                  </Sup>
                  )
                </span>
              }
              substituted={
                <span>
                  <NumChip src="dose_per_time" registry={registry}>
                    {calc.dosePerTimeMg}
                  </NumChip>{' '}
                  ×{' '}
                  <Frac
                    num={<NumChip src="ka" registry={registry}>{calc.ka}</NumChip>}
                    den={
                      <span>
                        <NumChip src="ka" registry={registry}>{calc.ka}</NumChip> −{' '}
                        <NumChip src="ke" registry={registry}>{keStr}</NumChip>
                      </span>
                    }
                  />{' '}
                  × (<span style={MATH_SERIF_STYLE} className="italic">e</span>
                  <Sup>
                    −<NumChip src="ke" registry={registry}>{keStr}</NumChip> ×{' '}
                    <NumChip src="t_peak_single" registry={registry}>
                      {calc.tPeakSingleHours.toFixed(2)}
                    </NumChip>
                  </Sup>{' '}
                  − <span style={MATH_SERIF_STYLE} className="italic">e</span>
                  <Sup>
                    −<NumChip src="ka" registry={registry}>{calc.ka}</NumChip> ×{' '}
                    <NumChip src="t_peak_single" registry={registry}>
                      {calc.tPeakSingleHours.toFixed(2)}
                    </NumChip>
                  </Sup>
                  )
                </span>
              }
              result={
                <NumChip src="a_c" registry={registry}>
                  {calc.aCMg.toFixed(2)}
                </NumChip>
              }
              unit="mg"
              valuesUsed={[
                { src: 'dose_per_time', value: `${calc.dosePerTimeMg} mg` },
                { src: 'ka', value: `${calc.ka} per h` },
                { src: 'ke', value: `${keStr} per h` },
                { src: 't_peak_single', value: `${calc.tPeakSingleHours.toFixed(2)} h` },
                { src: 'a_c', value: `${calc.aCMg.toFixed(2)} mg` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[2])}
            />

            <MathRow
              label="Single-dose level"
              lhs={vC}
              formula={
                <span>
                  <Frac num={vAc} den={vVd} /> × 1000
                </span>
              }
              substituted={
                <span>
                  <Frac
                    num={
                      <NumChip src="a_c" registry={registry}>
                        {calc.aCMg.toFixed(2)}
                      </NumChip>
                    }
                    den={
                      <NumChip src="vd_l" registry={registry}>
                        {vdDisplay}
                      </NumChip>
                    }
                  />{' '}
                  ×{' '}
                  <NumChip src="unit_conv_1000" registry={registry}>
                    1000
                  </NumChip>
                </span>
              }
              result={
                <NumChip src="c_single" registry={registry}>
                  {calc.cSingleNgMl.toFixed(2)}
                </NumChip>
              }
              unit="ng/mL"
              valuesUsed={[
                { src: 'a_c', value: `${calc.aCMg.toFixed(2)} mg` },
                { src: 'vd_l', value: `${vdDisplay} L` },
                { src: 'unit_conv_1000', value: '1000' },
                { src: 'c_single', value: `${calc.cSingleNgMl.toFixed(2)} ng/mL` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[2])}
            />
          </FormulaCard>

          {/* Sub-block 2 (Part B): Traceable All Doses at the Day's Peak */}
          <FormulaCard
            subheading={`All doses at the day's peak (${calc.peakEffectClock})`}
            meaning={
              calc.todayDosesAtPeak.length > 1 || calc.earlierDoseCount > 0
                ? `Each active dose decays over its own Δt since ingestion and adds up to ${calc.totalConcAtDayPeakNgMl.toFixed(2)} ng/mL at ${calc.peakEffectClock}.`
                : `Today's single dose reaches ${calc.totalConcAtDayPeakNgMl.toFixed(2)} ng/mL at ${calc.peakEffectClock}.`
            }
          >
            {/* (a) Peak time MathRow */}
            <div className="space-y-1.5">
              <MathRow
                label="Peak time"
                lhs={vTpeakDay}
                formula={
                  <span>
                    (t<Sub>peak,abs</Sub> − t<Sub>day,start</Sub>) → wake + hours
                  </span>
                }
                substituted={
                  <span>
                    (<NumChip src="t_peak_day_abs" registry={registry}>{calc.tPeakDayAbsHours}</NumChip>{' '}
                    − <NumChip src="eval_start" registry={registry}>{calc.evalStartHours}</NumChip>) ={' '}
                    <NumChip src="peak_hours_since_wake" registry={registry}>
                      {peakHoursSinceWake}
                    </NumChip>{' '}
                    h → <NumChip src="wake_time" registry={registry}>{wakeClock12}</NumChip> +{' '}
                    <NumChip src="peak_hours_since_wake" registry={registry}>
                      {peakHoursSinceWake}
                    </NumChip>{' '}
                    h
                  </span>
                }
                result={
                  <NumChip src="peak_clock" registry={registry}>
                    {calc.peakEffectClock}
                  </NumChip>
                }
                resultSuffix={`${peakHoursSinceWake} h after wake`}
                valuesUsed={[
                  { src: 't_peak_day_abs', value: `${calc.tPeakDayAbsHours} h` },
                  { src: 'eval_start', value: `${calc.evalStartHours} h` },
                  { src: 'peak_hours_since_wake', value: `${peakHoursSinceWake} h` },
                  { src: 'wake_time', value: `${calc.wakeTime} (${wakeClock12})` },
                  { src: 'peak_clock', value: calc.peakEffectClock },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[2])}
              />
              <p className="text-[12.5px] text-[#475569] leading-snug">
                Found by checking every 15 min (every 30 min for antidepressants) in the scored hours and taking the highest level.
              </p>
            </div>

            {/* (b) One MathRow per dose taken today */}
            {calc.todayDosesAtPeak.map((dose, idx) => (
              <div
                key={dose.doseNumber}
                className="pt-3 border-t border-[var(--ck-border-subtle)]"
              >
                <MathRow
                  label={`Dose ${dose.doseNumber} · ${dose.clockTime}`}
                  subNote={
                    <span>
                      {vDeltaT} = peak time − dose time ={' '}
                      <NumChip src="peak_clock" registry={registry}>
                        {calc.peakEffectClock}
                      </NumChip>{' '}
                      −{' '}
                      <NumChip src={`dose_clock_${idx}`} registry={registry}>
                        {dose.clockTime}
                      </NumChip>{' '}
                      ={' '}
                      <NumChip src={`dose_delta_t_${idx}`} registry={registry}>
                        {dose.hoursSinceDose.toFixed(2)}
                      </NumChip>{' '}
                      h
                    </span>
                  }
                  lhs={
                    <span>
                      {vC}
                      <Sub>{dose.doseNumber}</Sub>
                    </span>
                  }
                  formula={
                    <span>
                      {vD} × <Frac num={vKa} den={<span>{vKa} − {vKe}</span>} /> × (
                      <span style={MATH_SERIF_STYLE} className="italic">e</span>
                      <Sup>−{vKe} × {vDeltaT}</Sup> −{' '}
                      <span style={MATH_SERIF_STYLE} className="italic">e</span>
                      <Sup>−{vKa} × {vDeltaT}</Sup>) ÷ {vVd} × 1000
                    </span>
                  }
                  substituted={
                    <span>
                      <NumChip src="dose_per_time" registry={registry}>
                        {dose.doseMg}
                      </NumChip>{' '}
                      ×{' '}
                      <Frac
                        num={<NumChip src="ka" registry={registry}>{calc.ka}</NumChip>}
                        den={
                          <span>
                            <NumChip src="ka" registry={registry}>{calc.ka}</NumChip> −{' '}
                            <NumChip src="ke" registry={registry}>{keStr}</NumChip>
                          </span>
                        }
                      />{' '}
                      × (<span style={MATH_SERIF_STYLE} className="italic">e</span>
                      <Sup>
                        −<NumChip src="ke" registry={registry}>{keStr}</NumChip> ×{' '}
                        <NumChip src={`dose_delta_t_${idx}`} registry={registry}>
                          {dose.hoursSinceDose.toFixed(2)}
                        </NumChip>
                      </Sup>{' '}
                      − <span style={MATH_SERIF_STYLE} className="italic">e</span>
                      <Sup>
                        −<NumChip src="ka" registry={registry}>{calc.ka}</NumChip> ×{' '}
                        <NumChip src={`dose_delta_t_${idx}`} registry={registry}>
                          {dose.hoursSinceDose.toFixed(2)}
                        </NumChip>
                      </Sup>
                      ) ÷ <NumChip src="vd_l" registry={registry}>{vdDisplay}</NumChip> ×{' '}
                      <NumChip src="unit_conv_1000" registry={registry}>1000</NumChip>
                    </span>
                  }
                  result={
                    <NumChip src={`dose_contrib_${idx}`} registry={registry}>
                      {dose.contributionNgMl.toFixed(2)}
                    </NumChip>
                  }
                  unit="ng/mL"
                  valuesUsed={[
                    { src: `dose_clock_${idx}`, value: dose.clockTime },
                    { src: `dose_delta_t_${idx}`, value: `${dose.hoursSinceDose.toFixed(2)} h` },
                    { src: 'dose_per_time', value: `${dose.doseMg} mg` },
                    { src: 'ka', value: `${calc.ka} per h` },
                    { src: 'ke', value: `${keStr} per h` },
                    { src: 'vd_l', value: `${vdDisplay} L` },
                    { src: 'unit_conv_1000', value: '1000' },
                    { src: `dose_contrib_${idx}`, value: `${dose.contributionNgMl.toFixed(2)} ng/mL` },
                  ]}
                  registry={registry}
                  showSources={Boolean(stepSourcesOpen[2])}
                />
              </div>
            ))}

            {/* (c) Earlier days' leftover row */}
            <div className="pt-3 border-t border-[var(--ck-border-subtle)] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-[#475569]">Earlier days&apos; leftover:</span>
                  <NumChip src="earlier_dose_count" registry={registry}>
                    {calc.earlierDoseCount}
                  </NumChip>
                  <span className="text-[#475569]">
                    prior dose{calc.earlierDoseCount === 1 ? '' : 's'} =
                  </span>
                  <NumChip src="earlier_dose_sum" registry={registry}>
                    {calc.earlierDoseSumNgMl.toFixed(2)}
                  </NumChip>
                  <UnitTag>ng/mL</UnitTag>
                </div>

                {calc.earlierDoseCount > 0 && (
                  <button
                    type="button"
                    aria-expanded={showEachEarlier}
                    onClick={() => setShowEachEarlier((v) => !v)}
                    className="ck-focus inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-semibold text-[#1E3FB2] bg-[#F4F7FF] border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors cursor-pointer"
                  >
                    <span>
                      {showEachEarlier
                        ? 'Hide each'
                        : `Show each (${calc.earlierDoseCount})`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        showEachEarlier ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              {showEachEarlier && calc.earlierDoses.length > 0 && (
                <ul className="rounded-[12px] bg-[#F8FAFF] border border-[#DCE8FE] p-3 space-y-1.5 text-[12.5px] text-[#334155] tabular-nums">
                  {calc.earlierDoses.map((ed, idx) => (
                    <li
                      key={`${ed.dayIndex}-${ed.tDoseHours}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                    >
                      <span>
                        Day {ed.dayIndex} · {ed.clockTime} · Δt ={' '}
                        <NumChip src="earlier_dose_item" registry={registry}>
                          {ed.hoursSinceDose.toFixed(2)}
                        </NumChip>{' '}
                        h
                      </span>
                      <span>
                        <NumChip src="earlier_dose_item" registry={registry}>
                          {ed.contributionNgMl.toFixed(2)}
                        </NumChip>{' '}
                        ng/mL
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {Boolean(stepSourcesOpen[2]) && (
                <ValuesUsedList
                  items={[
                    { src: 'earlier_dose_count', value: `${calc.earlierDoseCount} doses` },
                    { src: 'earlier_dose_sum', value: `${calc.earlierDoseSumNgMl.toFixed(2)} ng/mL` },
                  ]}
                  registry={registry}
                />
              )}
            </div>

            {/* (d) Total at peak row */}
            <div className="pt-3 border-t border-[var(--ck-border-subtle)] space-y-2">
              <MathRow
                label="Total at peak"
                lhs={vCpeak}
                formula={
                  <span>
                    {calc.todayDosesAtPeak.map((d, idx) => (
                      <Fragment key={d.doseNumber}>
                        {idx > 0 && ' + '}
                        {vC}
                        <Sub>{d.doseNumber}</Sub>
                      </Fragment>
                    ))}
                    {calc.earlierDoseCount > 0 && (
                      <>
                        {calc.todayDosesAtPeak.length > 0 && ' + '}
                        C<Sub>earlier</Sub>
                      </>
                    )}
                  </span>
                }
                substituted={
                  <span>
                    {calc.todayDosesAtPeak.map((d, idx) => (
                      <Fragment key={d.doseNumber}>
                        {idx > 0 && ' + '}
                        <NumChip src={`dose_contrib_${idx}`} registry={registry}>
                          {d.contributionNgMl.toFixed(2)}
                        </NumChip>
                      </Fragment>
                    ))}
                    {calc.earlierDoseCount > 0 && (
                      <>
                        {calc.todayDosesAtPeak.length > 0 && ' + '}
                        <NumChip src="earlier_dose_sum" registry={registry}>
                          {calc.earlierDoseSumNgMl.toFixed(2)}
                        </NumChip>
                      </>
                    )}
                  </span>
                }
                result={
                  <NumChip src="total_at_peak" registry={registry}>
                    {calc.totalConcAtDayPeakNgMl.toFixed(2)}
                  </NumChip>
                }
                unit="ng/mL"
                resultSuffix={
                  peakMatchesStep3Cmax ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-safe-bg)] text-[var(--status-safe-text)] border border-[var(--status-safe-border)] text-[12px] font-semibold">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      Matches Cmax in Step 3 ✓
                    </span>
                  ) : undefined
                }
                valuesUsed={[
                  ...calc.todayDosesAtPeak.map((d, idx) => ({
                    src: `dose_contrib_${idx}`,
                    value: `${d.contributionNgMl.toFixed(2)} ng/mL`,
                  })),
                  ...(calc.earlierDoseCount > 0
                    ? [
                        {
                          src: 'earlier_dose_sum',
                          value: `${calc.earlierDoseSumNgMl.toFixed(2)} ng/mL`,
                        },
                      ]
                    : []),
                  { src: 'total_at_peak', value: `${calc.totalConcAtDayPeakNgMl.toFixed(2)} ng/mL` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[2])}
              />
            </div>

            {/* (e) Callout */}
            <div className="rounded-[12px] bg-[#F4F7FF] border border-[#C3D7FC] px-3.5 py-2.5 text-[13px] text-[#334155] leading-[1.5]">
              <strong className="font-semibold text-[#030E50]">
                Why isn&apos;t the peak at the single-dose peak time after the last dose?{' '}
              </strong>
              Older doses are still falling at that moment, so the combined peak lands earlier than one dose alone would peak.
            </div>
          </FormulaCard>
        </StepAccordion>

        {/* Step 3: Reading the Day */}
        <StepAccordion
          stepNumber={3}
          title="Step 3 · Reading the Day"
          summaryBadge={`N = ${calc.totalGridPoints} · Cmax = ${calc.cmaxNgMl.toFixed(2)} · Cavg = ${calc.cavgNgMl.toFixed(2)} · TTR = ${calc.ttrPct.toFixed(1)}% (${calc.inRangePoints} of ${calc.totalGridPoints} points)`}
          purpose={{
            calculates:
              'the highest level (Cmax), average level (Cavg) and Time in Target (TTR) from the readings taken across the scored window.',
            why: 'turns the curve into three numbers that the scoring can compare.',
          }}
          isOpen={Boolean(openSteps[3])}
          onToggle={() => toggleStep(3)}
          showSources={Boolean(stepSourcesOpen[3])}
          onToggleSources={() => toggleStepSources(3)}
        >
          <FormulaCard
            subheading={evalWindowSubheading}
            meaning={`Across ${calc.totalGridPoints} readings, levels stay inside ${drug.therapeutic_min_ng_ml}–${drug.therapeutic_max_ng_ml} ng/mL for ${calc.inRangePoints} of ${calc.totalGridPoints} points.`}
          >
            {/* Part C: Number of readings, N */}
            <div className="space-y-2 pb-3 border-b border-[var(--ck-border-subtle)]">
              <MathRow
                label="Number of readings, N"
                lhs={vN}
                formula={
                  <span>
                    ⌊ ({vWin} ÷ {vDt}) ⌋ + 1
                  </span>
                }
                substituted={
                  <span>
                    ⌊ ((<NumChip src="eval_end" registry={registry}>{evalEndClean}</NumChip> −{' '}
                    <NumChip src="eval_start" registry={registry}>{calc.evalStartHours}</NumChip>) ={' '}
                    <NumChip src="window_hours" registry={registry}>{calc.windowHours}</NumChip>) ÷{' '}
                    <NumChip src="grid_step" registry={registry}>{calc.gridStepHours}</NumChip> ⌋ +{' '}
                    <NumChip src="grid_plus_1" registry={registry}>1</NumChip>
                  </span>
                }
                result={
                  <NumChip src="n_readings" registry={registry}>
                    {calc.totalGridPoints}
                  </NumChip>
                }
                unit="readings"
                resultSuffix={`${nGaps} gaps + 1 endpoint`}
                valuesUsed={[
                  { src: 'sim_hours', value: `${drug.simulation_hours} h` },
                  { src: 'eval_tail_24', value: '24 h' },
                  { src: 'eval_start', value: `${calc.evalStartHours} h` },
                  ...(isStimulant ? [{ src: 'awake_hours', value: `${calc.awakeHours} h` }] : []),
                  { src: 'eval_end', value: `${evalEndClean} h` },
                  { src: 'window_hours', value: `${calc.windowHours} h` },
                  { src: 'grid_step', value: `${calc.gridStepHours} h` },
                  { src: 'grid_plus_1', value: '1' },
                  { src: 'n_readings', value: `${calc.totalGridPoints} readings` },
                ]}
                registry={registry}
                showSources={Boolean(stepSourcesOpen[3])}
              />

              <ul className="space-y-1 text-[12.5px] text-[#475569] leading-[1.45] list-disc pl-5">
                <li>
                  Window: antidepressants are scored over the full last day (24 h). Stimulants are scored only while awake (wake to bed ={' '}
                  <NumChip src="awake_hours" registry={registry}>
                    {calc.awakeHours}
                  </NumChip>{' '}
                  h).
                </li>
                <li>
                  Step: a reading every{' '}
                  <NumChip src="grid_step" registry={registry}>
                    {calc.gridStepHours}
                  </NumChip>{' '}
                  h (0.5 h for antidepressants, 0.25 h for stimulants, which rise and fall faster).
                </li>
                <li>
                  The +1 counts both the first and the last reading (
                  <NumChip src="n_gaps" registry={registry}>
                    {nGaps}
                  </NumChip>{' '}
                  gaps need{' '}
                  <NumChip src="n_readings" registry={registry}>
                    {calc.totalGridPoints}
                  </NumChip>{' '}
                  readings).
                </li>
                <li>
                  The ⌊ ⌋ (round down) matters when the window is not an exact multiple of the step.
                </li>
              </ul>
            </div>

            <MathRow
              label="Peak level"
              lhs={vCmax}
              formula={
                <span>
                  max {vC}({vT}) across window
                </span>
              }
              substituted={
                <span>
                  highest across <NumChip src="n_readings" registry={registry}>{calc.totalGridPoints}</NumChip> points
                </span>
              }
              result={
                <NumChip src="cmax" registry={registry}>
                  {calc.cmaxNgMl.toFixed(2)}
                </NumChip>
              }
              unit="ng/mL"
              valuesUsed={[
                { src: 'n_readings', value: `${calc.totalGridPoints} readings` },
                { src: 'cmax', value: `${calc.cmaxNgMl.toFixed(2)} ng/mL` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[3])}
            />

            <MathRow
              label="Average level"
              lhs={vCavg}
              formula={
                <Frac
                  num={<span>∑ {vC}</span>}
                  den={
                    <VarWithTooltip tooltip="N: sampled time points in evaluated window">
                      N
                    </VarWithTooltip>
                  }
                />
              }
              substituted={
                <Frac
                  num={
                    <NumChip src="sum_eval_c" registry={registry}>
                      {calc.sumEvalC.toFixed(2)}
                    </NumChip>
                  }
                  den={
                    <NumChip src="n_readings" registry={registry}>
                      {calc.totalGridPoints}
                    </NumChip>
                  }
                />
              }
              result={
                <NumChip src="cavg" registry={registry}>
                  {calc.cavgNgMl.toFixed(2)}
                </NumChip>
              }
              unit="ng/mL"
              valuesUsed={[
                { src: 'sum_eval_c', value: `${calc.sumEvalC.toFixed(2)} ng/mL` },
                { src: 'n_readings', value: `${calc.totalGridPoints} readings` },
                { src: 'cavg', value: `${calc.cavgNgMl.toFixed(2)} ng/mL` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[3])}
            />

            <MathRow
              label="Time in target"
              lhs={vTTR}
              formula={
                <span>
                  <Frac
                    num={
                      <VarWithTooltip tooltip="Nin: points inside therapeutic range">
                        N<Sub>in</Sub>
                      </VarWithTooltip>
                    }
                    den={
                      <VarWithTooltip tooltip="N: sampled time points in evaluated window">
                        N
                      </VarWithTooltip>
                    }
                  />{' '}
                  × 100
                </span>
              }
              substituted={
                <span>
                  <Frac
                    num={
                      <NumChip src="n_in_range" registry={registry}>
                        {calc.inRangePoints}
                      </NumChip>
                    }
                    den={
                      <NumChip src="n_readings" registry={registry}>
                        {calc.totalGridPoints}
                      </NumChip>
                    }
                  />{' '}
                  × <NumChip src="pct_100" registry={registry}>100</NumChip>
                </span>
              }
              result={
                <NumChip src="ttr" registry={registry}>
                  {calc.ttrPct.toFixed(1)}
                </NumChip>
              }
              unit="%"
              resultSuffix={
                <span>
                  target{' '}
                  <NumChip src="target_min" registry={registry}>
                    {drug.therapeutic_min_ng_ml}
                  </NumChip>
                  –
                  <NumChip src="target_max" registry={registry}>
                    {drug.therapeutic_max_ng_ml}
                  </NumChip>{' '}
                  ng/mL
                </span>
              }
              valuesUsed={[
                { src: 'target_min', value: `${drug.therapeutic_min_ng_ml} ng/mL` },
                { src: 'target_max', value: `${drug.therapeutic_max_ng_ml} ng/mL` },
                { src: 'n_in_range', value: `${calc.inRangePoints} readings` },
                { src: 'n_readings', value: `${calc.totalGridPoints} readings` },
                { src: 'pct_100', value: '100' },
                { src: 'ttr', value: `${calc.ttrPct.toFixed(1)}%` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[3])}
            />
          </FormulaCard>
        </StepAccordion>

        {/* Step 4: Scoring the Options */}
        <StepAccordion
          stepNumber={4}
          title="Step 4 · Scoring the Options"
          summaryBadge={`Winner score = ${winner.objective.toFixed(2)} · ${winner.label}`}
          purpose={{
            calculates: 'a score for each dose option (TTR minus penalties).',
            why: 'picks the option that stays in range with the fewest tablets and doses.',
          }}
          isOpen={Boolean(openSteps[4])}
          onToggle={() => toggleStep(4)}
          showSources={Boolean(stepSourcesOpen[4])}
          onToggleSources={() => toggleStepSources(4)}
        >
          <FormulaCard
            meaning="Higher target-range time adds points; high peaks, bedtime levels, and extra tablets subtract points."
          >
            <MathRow
              label="Winner score"
              lhs={<span className="font-sans not-italic font-semibold">Score</span>}
              formula={
                <span>
                  {vTTR} − ToxPen − SleepPen − MidPen − PillPen
                </span>
              }
              substituted={
                <span>
                  <NumChip src="ttr" registry={registry}>{winner.ttrPct.toFixed(1)}</NumChip> −{' '}
                  <NumChip src="tox_penalty" registry={registry}>{winner.toxPenalty.toFixed(2)}</NumChip> −{' '}
                  <NumChip src="sleep_penalty" registry={registry}>{winner.sleepPenalty.toFixed(2)}</NumChip> −{' '}
                  <NumChip src="mid_penalty" registry={registry}>{winner.midPenalty.toFixed(2)}</NumChip> −{' '}
                  <NumChip src="pill_penalty" registry={registry}>{winner.pillPenalty.toFixed(2)}</NumChip>
                </span>
              }
              result={
                <NumChip src="score" registry={registry}>
                  {winner.objective.toFixed(2)}
                </NumChip>
              }
              unit="pts"
              resultSuffix={winner.label}
              valuesUsed={[
                { src: 'ttr', value: `${winner.ttrPct.toFixed(1)}%` },
                { src: 'tox_penalty', value: `${winner.toxPenalty.toFixed(2)} pts` },
                { src: 'sleep_penalty', value: `${winner.sleepPenalty.toFixed(2)} pts` },
                { src: 'mid_penalty', value: `${winner.midPenalty.toFixed(2)} pts` },
                { src: 'pill_penalty', value: `${winner.pillPenalty.toFixed(2)} pts` },
                { src: 'score', value: `${winner.objective.toFixed(2)} pts` },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[4])}
            />

            {/* Schedule constraints (dose caps, strengths, patterns) */}
            <div className="pt-3 border-t border-[var(--ck-border-subtle)] flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-[#334155] leading-[1.6]">
              <span>
                Strengths:{' '}
                <NumChip src="dose_caps" registry={registry}>
                  {drug.available_strengths_mg.join(' / ')} mg
                </NumChip>{' '}
                ({drug.allow_half_tablet ? '0.5× half-tablets allowed' : 'whole tablets only'}, max{' '}
                <NumChip src="dose_caps" registry={registry}>
                  {drug.pk_constants.max_daily_dose_mg}
                </NumChip>{' '}
                mg/day
                {drug.pk_constants.max_single_dose_mg !== undefined &&
                drug.pk_constants.max_single_dose_mg < drug.pk_constants.max_daily_dose_mg ? (
                  <>
                    ,{' '}
                    <NumChip src="dose_caps" registry={registry}>
                      {drug.pk_constants.max_single_dose_mg}
                    </NumChip>{' '}
                    mg/dose
                  </>
                ) : null}
                )
              </span>
              {isStimulant && (
                <>
                  <span className="text-[#94A3B8]" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    Patterns:{' '}
                    <NumChip src="dose_offsets_pattern" registry={registry}>
                      0 h / 0, 4.5 h / 0, 4, 8 h
                    </NumChip>{' '}
                    (2× if awake ≥ <NumChip src="awake_thresh_9" registry={registry}>9</NumChip> h,
                    3× if ≥ <NumChip src="awake_thresh_13" registry={registry}>13</NumChip> h)
                  </span>
                </>
              )}
            </div>
          </FormulaCard>

          {/* How each penalty is calculated (for the winner) */}
          <FormulaCard
            subheading={`How each penalty is calculated (${winner.label})`}
            meaning={`Together these four penalties subtract ${(
              winner.toxPenalty +
              winner.sleepPenalty +
              winner.midPenalty +
              winner.pillPenalty
            ).toFixed(2)} pts from TTR (${winner.ttrPct.toFixed(1)}%), leaving ${winner.objective.toFixed(2)} pts.`}
          >
            <PenaltyBreakdownRows
              candidate={winner}
              drug={drug}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[4])}
            />
          </FormulaCard>

          {/* Top 3 table with expandable per-candidate penalty breakdowns */}
          <div className="ck-opaque-panel overflow-x-auto ck-scrollbar">
            <table className="w-full min-w-[640px] text-left border-collapse text-sm tabular-nums">
              <thead>
                <tr className="bg-[var(--ck-bg-subtle)] border-b border-[var(--ck-border)] text-[#030E50]">
                  <th className="py-2.5 px-3 font-semibold">
                    Top 3 Candidates (
                    <NumChip src="weight" registry={registry}>
                      {calc.weightKg}
                    </NumChip>{' '}
                    kg)
                  </th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">TTR</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">ToxPen</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">SleepPen</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">MidPen</th>
                  <th className="py-2.5 px-2.5 font-semibold text-right">PillPen</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ck-border-subtle)] text-[13px] font-sans">
                {top3Candidates.map((row, idx) => {
                  const isExpanded = Boolean(expandedCandidates[idx]);
                  return (
                    <Fragment key={idx}>
                      <tr
                        className={
                          row.isWinner
                            ? 'bg-[#EAF1FF]/70 font-bold text-[#030E50]'
                            : 'text-[#334155]'
                        }
                      >
                        <td className="py-2 px-3 font-semibold">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>{row.isWinner ? `Winner · ${row.label}` : row.label}</span>
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() => toggleCandidate(idx)}
                              className="ck-focus inline-flex items-center gap-1 px-2 py-0.5 text-[11.5px] font-semibold text-[#1E3FB2] bg-white border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <span>{isExpanded ? 'Hide how' : 'Show how'}</span>
                              <ChevronDown
                                className={`w-3 h-3 transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180' : ''
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <NumChip src={row.isWinner ? 'ttr' : 'cand_metric'} registry={registry}>
                            {row.ttrPct.toFixed(1)}%
                          </NumChip>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <NumChip
                            src={row.isWinner ? 'tox_penalty' : 'cand_tox_penalty'}
                            registry={registry}
                          >
                            {row.toxPenalty.toFixed(2)}
                          </NumChip>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <NumChip
                            src={row.isWinner ? 'sleep_penalty' : 'cand_sleep_penalty'}
                            registry={registry}
                          >
                            {row.sleepPenalty.toFixed(2)}
                          </NumChip>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <NumChip
                            src={row.isWinner ? 'mid_penalty' : 'cand_mid_penalty'}
                            registry={registry}
                          >
                            {row.midPenalty.toFixed(2)}
                          </NumChip>
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          <NumChip
                            src={row.isWinner ? 'pill_penalty' : 'cand_pill_penalty'}
                            registry={registry}
                          >
                            {row.pillPenalty.toFixed(2)}
                          </NumChip>
                        </td>
                        <td className="py-2 px-3 text-right">
                          <NumChip
                            src={row.isWinner ? 'score' : 'cand_score'}
                            registry={registry}
                          >
                            {row.objective.toFixed(2)}
                          </NumChip>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-3 sm:p-4 bg-[#F8FAFF] border-t border-[var(--ck-border-subtle)]"
                          >
                            <div className="space-y-2.5 max-w-full">
                              <div className="text-[12.5px] font-bold text-[#030E50]">
                                Penalty breakdown for {row.label} (Score ={' '}
                                <NumChip
                                  src={row.isWinner ? 'score' : 'cand_score'}
                                  registry={registry}
                                >
                                  {row.objective.toFixed(2)}
                                </NumChip>{' '}
                                pts)
                              </div>
                              <PenaltyBreakdownRows
                                candidate={row}
                                drug={drug}
                                registry={registry}
                                showSources={Boolean(stepSourcesOpen[4])}
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </StepAccordion>

        {/* Step 5: Safety & Schedule */}
        <StepAccordion
          stepNumber={5}
          title="Step 5 · Safety & Schedule"
          summaryBadge={
            `Margin = ${calc.safetyMarginRatio.toFixed(2)}× · Peak = ${calc.peakEffectClock}` +
            (isStimulant && calc.cBedNgMl !== null
              ? ` · Bedtime = ${calc.cBedNgMl.toFixed(2)} ng/mL`
              : '')
          }
          purpose={{
            calculates:
              'safety margin, headroom, status, dose clock times and the bedtime check.',
            why: 'confirms the peak stays below the alert level and fits your wake and bed time.',
          }}
          isOpen={Boolean(openSteps[5])}
          onToggle={() => toggleStep(5)}
          showSources={Boolean(stepSourcesOpen[5])}
          onToggleSources={() => toggleStepSources(5)}
        >
          <FormulaCard
            meaning={
              isStimulant && calc.cBedNgMl !== null && drug.sleep_cutoff_ng_ml !== null
                ? calc.sleepCutoffMet
                  ? `Peak stays ${calc.safetyMarginRatio.toFixed(2)}× below alert, and bedtime drops below ${drug.sleep_cutoff_ng_ml} ng/mL.`
                  : `Peak stays ${calc.safetyMarginRatio.toFixed(2)}× below alert; bedtime exceeds ${drug.sleep_cutoff_ng_ml} ng/mL cutoff.`
                : `Take at ${calc.scheduleClocks[0]?.clockTime ?? calc.wakeTime}; peak stays ${calc.safetyMarginRatio.toFixed(2)}× below ${drug.toxicity_threshold_ng_ml} ng/mL alert.`
            }
          >
            <MathRow
              label="Safety margin"
              lhs={<span className="font-sans not-italic font-semibold">Margin</span>}
              formula={
                <Frac
                  num={
                    <VarWithTooltip tooltip="Alert: laboratory alert level, ng/mL">
                      Alert
                    </VarWithTooltip>
                  }
                  den={vCmax}
                />
              }
              substituted={
                <Frac
                  num={
                    <NumChip src="alert_level" registry={registry}>
                      {drug.toxicity_threshold_ng_ml}
                    </NumChip>
                  }
                  den={
                    <NumChip src="cmax" registry={registry}>
                      {calc.cmaxNgMl.toFixed(2)}
                    </NumChip>
                  }
                />
              }
              result={
                <NumChip src="safety_margin" registry={registry}>
                  {calc.safetyMarginRatio.toFixed(2)}
                </NumChip>
              }
              unit="×"
              resultSuffix={
                <span>
                  <NumChip src="safety_status" registry={registry}>
                    {statusLabel}
                  </NumChip>{' '}
                  (target max{' '}
                  <NumChip src="target_max" registry={registry}>
                    {drug.therapeutic_max_ng_ml}
                  </NumChip>{' '}
                  ng/mL)
                </span>
              }
              valuesUsed={[
                { src: 'alert_level', value: `${drug.toxicity_threshold_ng_ml} ng/mL` },
                { src: 'target_max', value: `${drug.therapeutic_max_ng_ml} ng/mL` },
                { src: 'cmax', value: `${calc.cmaxNgMl.toFixed(2)} ng/mL` },
                { src: 'safety_margin', value: `${calc.safetyMarginRatio.toFixed(2)}×` },
                { src: 'safety_status', value: statusLabel },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[5])}
            />

            <MathRow
              label="Headroom"
              lhs={<span className="font-sans not-italic font-semibold">Headroom</span>}
              formula={
                <span>
                  <VarWithTooltip tooltip="Alert: laboratory alert level, ng/mL">
                    Alert
                  </VarWithTooltip>{' '}
                  − {vCmax}
                </span>
              }
              substituted={
                <span>
                  <NumChip src="alert_level" registry={registry}>
                    {drug.toxicity_threshold_ng_ml}
                  </NumChip>{' '}
                  −{' '}
                  <NumChip src="cmax" registry={registry}>
                    {calc.cmaxNgMl.toFixed(2)}
                  </NumChip>
                </span>
              }
              result={
                <NumChip src="headroom" registry={registry}>
                  {`${calc.headroomNgMl >= 0 ? '+' : ''}${calc.headroomNgMl.toFixed(2)}`}
                </NumChip>
              }
              unit="ng/mL"
              valuesUsed={[
                { src: 'alert_level', value: `${drug.toxicity_threshold_ng_ml} ng/mL` },
                { src: 'cmax', value: `${calc.cmaxNgMl.toFixed(2)} ng/mL` },
                {
                  src: 'headroom',
                  value: `${calc.headroomNgMl >= 0 ? '+' : ''}${calc.headroomNgMl.toFixed(2)} ng/mL`,
                },
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[5])}
            />

            <MathRow
              label="Schedule & peak"
              lhs={
                <VarWithTooltip tooltip="tdose: daily clock times">
                  t<Sub>dose</Sub>
                </VarWithTooltip>
              }
              formula={
                <span>
                  wake + offset
                  {isStimulant && drug.sleep_cutoff_ng_ml !== null && (
                    <>
                      ; {vCbed} ≤ cutoff
                    </>
                  )}
                </span>
              }
              substituted={
                <span>
                  {calc.scheduleClocks.map((s, idx) => (
                    <Fragment key={idx}>
                      {idx > 0 && ' · '}
                      <NumChip src="wake_time" registry={registry}>
                        {wakeClock12}
                      </NumChip>
                      {' + '}
                      <NumChip src={`dose_offset_${idx}`} registry={registry}>
                        {s.offsetHours} h
                      </NumChip>
                      {' = '}
                      <NumChip src={`dose_clock_${idx}`} registry={registry}>
                        {s.clockTime}
                      </NumChip>
                    </Fragment>
                  ))}
                  {isStimulant && calc.cBedNgMl !== null && drug.sleep_cutoff_ng_ml !== null && (
                    <>
                      {' · '}bedtime{' '}
                      <NumChip src="c_bed" registry={registry}>
                        {calc.cBedNgMl.toFixed(2)}
                      </NumChip>{' '}
                      ≤{' '}
                      <NumChip src="sleep_cutoff" registry={registry}>
                        {drug.sleep_cutoff_ng_ml}
                      </NumChip>
                    </>
                  )}
                </span>
              }
              result={
                <span>
                  Peak{' '}
                  <NumChip src="peak_clock" registry={registry}>
                    {calc.peakEffectClock}
                  </NumChip>
                </span>
              }
              resultSuffix={
                isStimulant && calc.cBedNgMl !== null
                  ? `Bedtime (${calc.bedTime}): ${calc.cBedNgMl.toFixed(2)} ng/mL (${
                      calc.sleepCutoffMet ? 'Passes cutoff' : 'Above cutoff'
                    })`
                  : undefined
              }
              valuesUsed={[
                { src: 'wake_time', value: `${request.wake_time} (${wakeClock12})` },
                ...calc.scheduleClocks.flatMap((s, idx) => [
                  { src: `dose_offset_${idx}`, value: `+${s.offsetHours} h` },
                  { src: `dose_clock_${idx}`, value: s.clockTime },
                ]),
                { src: 'peak_clock', value: calc.peakEffectClock },
                ...(isStimulant && calc.cBedNgMl !== null && drug.sleep_cutoff_ng_ml !== null
                  ? [
                      { src: 'bed_time', value: `${calc.bedTime} (${bedClock12})` },
                      { src: 'c_bed', value: `${calc.cBedNgMl.toFixed(2)} ng/mL` },
                      { src: 'sleep_cutoff', value: `${drug.sleep_cutoff_ng_ml} ng/mL` },
                    ]
                  : []),
              ]}
              registry={registry}
              showSources={Boolean(stepSourcesOpen[5])}
            />
          </FormulaCard>
        </StepAccordion>
      </div>
    </section>
  );
}
