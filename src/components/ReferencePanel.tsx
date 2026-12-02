import { useEffect, useState } from 'react';
import katex from 'katex';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  FileText,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { EvidenceStatus, SimulationResponse } from '../types/pk';
import { parseHhmmToHours } from '../utils/pkCalculator';
import { StepByStepCalculator } from './StepByStepCalculator';

interface ReferencePanelProps {
  data: SimulationResponse;
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

function useCountUp(target: number, durationMs = 600): number {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(target);

  useEffect(() => {
    if (prefersReducedMotion || typeof window === 'undefined') {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(target * eased);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setDisplayValue(target);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs, prefersReducedMotion]);

  return prefersReducedMotion ? target : displayValue;
}

function KatexBlock({ latex }: { latex: string }) {
  const html = katex.renderToString(latex, {
    displayMode: true,
    throwOnError: false,
    strict: false,
  });
  return (
    <div
      className="ck-opaque-panel overflow-x-auto ck-scrollbar py-3 px-4 text-[var(--ink)]"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
  rightSlot,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--ck-border-subtle)]">
      <div className="flex items-start gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
          aria-hidden="true"
        >
          {icon}
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#030E50]">
            {title}
          </h3>
          <p className="text-sm text-[#475569] mt-0.5 leading-[1.45]">{subtitle}</p>
        </div>
      </div>
      {rightSlot && <div className="shrink-0 flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}

function EvidenceBadge({ status }: { status?: EvidenceStatus }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 text-[12px] font-semibold rounded-full border bg-[var(--evidence-verified-bg)] text-[var(--evidence-verified-text)] border-[var(--evidence-verified-border)] whitespace-nowrap">
        Verified
      </span>
    );
  }
  if (status === 'unverified_paywalled') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 text-[12px] font-semibold rounded-full border bg-[var(--evidence-paywalled-bg)] text-[var(--evidence-paywalled-text)] border-[var(--evidence-paywalled-border)] whitespace-nowrap">
        Unverified (Paywalled)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 text-[12px] font-semibold rounded-full border bg-[var(--evidence-assumption-bg)] text-[var(--evidence-assumption-text)] border-[var(--evidence-assumption-border)] whitespace-nowrap">
      Calibrated Assumption
    </span>
  );
}

function MetricTile({
  scientificLabel,
  plainLabel,
  value,
  decimals,
  unit,
  tooltip,
  cardClassName,
  valueClassName,
}: {
  scientificLabel: React.ReactNode;
  plainLabel: string;
  value: number;
  decimals: number;
  unit: string;
  tooltip: string;
  cardClassName?: string;
  valueClassName?: string;
}) {
  const [tipOpen, setTipOpen] = useState(false);
  const animatedVal = useCountUp(value, 600);

  return (
    <div
      className={`relative p-4 rounded-[var(--ck-radius-md)] flex flex-col justify-between gap-2 ${cardClassName ?? 'ck-subcard'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="block text-[13.5px] font-semibold text-[#030E50]">
            {scientificLabel}
          </span>
          <span className="block text-[12.5px] text-[#475569] mt-0.5 leading-snug">
            {plainLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setTipOpen((v) => !v)}
          aria-expanded={tipOpen}
          aria-label={`Explain ${plainLabel}`}
          className="ck-focus p-1 -mr-1 -mt-0.5 rounded-full text-[#475569] hover:text-[#1E3FB2] hover:bg-white/75 transition-colors shrink-0 cursor-pointer"
        >
          <Info className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        className={`font-display text-2xl font-extrabold tabular-nums leading-tight ${valueClassName ?? 'text-[#0B1020]'}`}
      >
        {animatedVal.toFixed(decimals)}
        <span className="text-sm font-normal text-[#475569] ml-1.5">{unit}</span>
      </div>

      {tipOpen && (
        <div
          role="tooltip"
          className="mt-1 rounded-[12px] bg-white border border-[#C3D7FC] px-3 py-2 text-[13px] text-[#334155] leading-[1.45] shadow-xs"
        >
          {tooltip}
        </div>
      )}
    </div>
  );
}

export function ReferencePanel({ data }: ReferencePanelProps) {
  const { drug, active_constants, metrics, toxicity_analysis, warnings, request } = data;
  const finalDay = Math.floor(drug.simulation_hours / 24);
  const evalStart = Math.max(0, drug.simulation_hours - 24);
  const wakeH = parseHhmmToHours(request.wake_time);
  const bedH = parseHhmmToHours(request.bed_time);
  let awakeH = (((bedH - wakeH) % 24) + 24) % 24;
  if (awakeH < 6) awakeH = 15;
  const evalEnd =
    drug.category === 'antidepressant'
      ? drug.simulation_hours
      : Number((evalStart + awakeH).toFixed(2));
  const prefersReducedMotion = usePrefersReducedMotion();

  const [barsReady, setBarsReady] = useState<boolean>(prefersReducedMotion);
  const [showSupportiveSection, setShowSupportiveSection] = useState<boolean>(false);
  const [showEquationsAndProvenance, setShowEquationsAndProvenance] = useState<boolean>(false);
  const [showReferences, setShowReferences] = useState<boolean>(false);

  useEffect(() => {
    if (prefersReducedMotion) {
      setBarsReady(true);
      return;
    }
    setBarsReady(false);
    const raf = window.requestAnimationFrame(() => {
      setBarsReady(true);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [prefersReducedMotion, toxicity_analysis.predicted_cmax_ng_ml, drug.id]);

  const toxBadge =
    toxicity_analysis.status === 'toxic_risk'
      ? {
          label: 'Exceeds Alert Level',
          className:
            'bg-[var(--status-alert-bg)] text-[var(--status-alert-text)] border-[var(--status-alert-border)]',
          Icon: ShieldAlert,
        }
      : toxicity_analysis.status === 'elevated'
        ? {
            label: 'Above Target Range',
            className:
              'bg-[var(--status-elevated-bg)] text-[var(--status-elevated-text)] border-[var(--status-elevated-border)]',
            Icon: AlertTriangle,
          }
        : {
            label: 'Within Target Range',
            className:
              'bg-[var(--status-safe-bg)] text-[var(--status-safe-text)] border-[var(--status-safe-border)]',
            Icon: ShieldCheck,
          };

  const ToxIcon = toxBadge.Icon;

  const statusTextColor =
    toxicity_analysis.status === 'toxic_risk'
      ? 'text-[var(--status-alert-text)]'
      : toxicity_analysis.status === 'elevated'
        ? 'text-[var(--status-elevated-text)]'
        : 'text-[var(--status-safe-text)]';

  const statusCardHighlight =
    toxicity_analysis.status === 'toxic_risk'
      ? 'bg-[var(--status-alert-bg)] border border-[var(--status-alert-border)]'
      : toxicity_analysis.status === 'elevated'
        ? 'bg-[var(--status-elevated-bg)] border border-[var(--status-elevated-border)]'
        : 'bg-[var(--status-safe-bg)] border border-[var(--status-safe-border)]';

  const barScaleMax = Math.max(
    toxicity_analysis.toxicity_threshold_ng_ml * 1.15,
    toxicity_analysis.predicted_cmax_ng_ml * 1.1,
    1
  );
  const targetMaxPct = Math.min(
    100,
    (toxicity_analysis.therapeutic_max_ng_ml / barScaleMax) * 100
  );
  const alertPct = Math.min(
    100,
    (toxicity_analysis.toxicity_threshold_ng_ml / barScaleMax) * 100
  );
  const cmaxPct = Math.min(
    100,
    (toxicity_analysis.predicted_cmax_ng_ml / barScaleMax) * 100
  );

  return (
    <div className="space-y-5">
      {/* 1. Pharmacokinetic & Safety Summary (Unified, Non-Redundant) */}
      <section className="ck-card p-5 sm:p-6 space-y-5 ck-stagger-card ck-stagger-1">
        <SectionHeading
          icon={<BarChart3 className="w-5 h-5" />}
          title="Pharmacokinetic &amp; Safety Summary"
          subtitle="Key exposure metrics and headroom against the reference alert level."
          rightSlot={
            <>
              <span className="ck-badge text-[12.5px] text-[#1E3FB2] tabular-nums">
                {drug.category === 'antidepressant'
                  ? `Day ${finalDay} steady state (${evalStart}–${evalEnd} h)`
                  : `Day ${finalDay} waking (${evalStart}–${evalEnd} h)`}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-semibold rounded-full border whitespace-nowrap ${toxBadge.className}`}
              >
                <ToxIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{toxBadge.label}</span>
              </span>
            </>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <MetricTile
            scientificLabel={
              <>
                Peak <span className="font-mono text-[13px]">Cmax</span>
              </>
            }
            plainLabel="Highest level reached"
            value={metrics.cmax_ng_ml}
            decimals={2}
            unit="ng/mL"
            tooltip="The maximum concentration predicted in the bloodstream during the evaluated day."
            cardClassName={statusCardHighlight}
            valueClassName={statusTextColor}
          />

          <MetricTile
            scientificLabel={
              <>
                Trough <span className="font-mono text-[13px]">Cmin</span>
              </>
            }
            plainLabel="Lowest level between doses"
            value={metrics.cmin_ng_ml}
            decimals={2}
            unit="ng/mL"
            tooltip="The lowest blood concentration measured during the evaluated window."
          />

          <MetricTile
            scientificLabel={
              <>
                Mean <span className="font-mono text-[13px]">Css,avg</span>
              </>
            }
            plainLabel="Average level"
            value={metrics.css_avg_ng_ml}
            decimals={2}
            unit="ng/mL"
            tooltip="The average concentration maintained across the evaluated window."
          />

          <MetricTile
            scientificLabel={
              <>
                Half-Life (<span className="font-mono text-[13px]">t1/2</span>)
              </>
            }
            plainLabel="Time to drop by half"
            value={metrics.half_life_hours}
            decimals={2}
            unit="h"
            tooltip="How many hours it takes for the body to clear half of the medicine from the blood."
          />

          <MetricTile
            scientificLabel="Time in Target (TTR)"
            plainLabel="Time spent in the target zone"
            value={metrics.ttr_pct}
            decimals={1}
            unit="%"
            tooltip="Percentage of evaluated waking or steady-state points inside the target band."
            valueClassName="text-[var(--blue-700)]"
          />

          <div className="ck-subcard p-4 flex flex-col justify-between gap-2">
            <div>
              <span className="block text-[13.5px] font-semibold text-[#030E50]">
                Peak Effect Window
              </span>
              <span className="block text-[12.5px] text-[#475569] mt-0.5">
                Clock time of day&apos;s highest level
              </span>
            </div>
            <div className="font-display text-2xl font-extrabold text-[#0B1020] tabular-nums leading-tight">
              {metrics.peak_effect_clock}
            </div>
          </div>
        </div>

        {/* Compact Safety Margin & Headroom Bar */}
        <div className="ck-opaque-panel p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold text-[#030E50]">
              Alert Margin ({toxicity_analysis.alert_level_label})
            </span>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] tabular-nums">
              <span className={`font-bold ${statusTextColor}`}>
                {toxicity_analysis.safety_margin_ratio.toFixed(2)}× margin
              </span>
              <span className="text-[#475569]">
                {toxicity_analysis.headroom_ng_ml >= 0
                  ? `+${toxicity_analysis.headroom_ng_ml.toFixed(2)} ng/mL headroom`
                  : `${toxicity_analysis.headroom_ng_ml.toFixed(2)} ng/mL over ceiling`}
              </span>
            </div>
          </div>

          <div
            className="relative h-3.5 w-full rounded-full overflow-hidden flex border border-[var(--ck-border)] bg-[var(--ck-bg-subtle)]"
            role="img"
            aria-label={`Predicted Cmax ${toxicity_analysis.predicted_cmax_ng_ml.toFixed(2)} ng/mL compared to target max ${toxicity_analysis.therapeutic_max_ng_ml} ng/mL and alert level ${toxicity_analysis.toxicity_threshold_ng_ml} ng/mL`}
          >
            <div
              className="ck-bar-fill h-full bg-[#0D9488]/30 border-r border-[#0D9488]"
              style={{ width: `${barsReady ? targetMaxPct : 0}%` }}
            />
            <div
              className="ck-bar-fill h-full bg-[#D97706]/25 border-r border-[#E11D48]"
              style={{ width: `${barsReady ? Math.max(0, alertPct - targetMaxPct) : 0}%` }}
            />
            <div className="h-full bg-[#E11D48]/25 flex-1" />
            <div
              className="ck-bar-marker absolute top-0 bottom-0 w-2 -ml-1 rounded-full bg-[var(--blue-900)] ring-2 ring-white shadow-xs"
              style={{ left: `${barsReady ? cmaxPct : 0}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] tabular-nums text-[#475569]">
            <span>
              Peak: <strong className="text-[#0B1020]">{toxicity_analysis.predicted_cmax_ng_ml.toFixed(2)} ng/mL</strong>
            </span>
            <span className="text-[#115E59] font-medium">
              Target max: {toxicity_analysis.therapeutic_max_ng_ml} ng/mL
            </span>
            <span className="text-[#9F1239] font-medium">
              Alert: {toxicity_analysis.toxicity_threshold_ng_ml} ng/mL
            </span>
          </div>
        </div>

        {warnings.length > 0 && (
          <div className="space-y-2">
            {warnings.map((w, idx) => (
              <div
                key={idx}
                className="p-3.5 bg-[var(--status-elevated-bg)] border border-[var(--status-elevated-border)] rounded-[14px] text-sm text-[var(--status-elevated-text)] leading-[1.5]"
              >
                {w}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Worked Step-by-Step Calculation (Kept Intact) */}
      <StepByStepCalculator data={data} />

      {/* 3. Supportive References & Constants (Collapsed by default) */}
      <section className="ck-card overflow-hidden ck-stagger-card ck-stagger-3">
        <button
          type="button"
          aria-expanded={showSupportiveSection}
          onClick={() => setShowSupportiveSection((v) => !v)}
          className="ck-focus w-full p-5 sm:p-6 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FF]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
              aria-hidden="true"
            >
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#030E50]">
                Supportive References &amp; Constants
              </h3>
              <p className="text-sm text-[#475569] mt-0.5 leading-[1.45]">
                {drug.name} · Primary pathway: {drug.primary_enzyme} · {drug.dose_cap_note}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 text-[#1E3FB2] shrink-0 transition-transform duration-200 ${
              showSupportiveSection ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        <div
          className="ck-collapse-grid"
          data-open={showSupportiveSection ? 'true' : 'false'}
          aria-hidden={!showSupportiveSection}
        >
          <div className="ck-collapse-inner">
            <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-4 border-t border-[var(--ck-border-subtle)] space-y-5">
              {/* Compact Active Constants Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {active_constants.map((c, idx) => (
                  <div key={idx} className="ck-subcard p-3.5 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block text-[13px] font-semibold text-[#030E50] leading-snug">
                          {c.name}
                        </span>
                        <span className="font-mono text-[12px] text-[#475569]">{c.symbol}</span>
                      </div>
                      <EvidenceBadge status={c.evidence_status} />
                    </div>
                    <div className="font-display text-lg font-extrabold text-[#0B1020] tabular-nums">
                      {c.value}{' '}
                      <span className="text-[13px] font-normal text-[#475569]">{c.unit}</span>
                    </div>
                    <p className="text-[12.5px] text-[#475569] leading-snug">{c.note}</p>
                  </div>
                ))}
              </div>

              {/* Collapsible Drawer 1: Equations, Provenance & Clinical Notes */}
              <div className="space-y-3">
          <div className="rounded-[18px] border border-[var(--ck-border)] bg-[#F4F7FF]/70 overflow-hidden">
            <button
              type="button"
              aria-expanded={showEquationsAndProvenance}
              onClick={() => setShowEquationsAndProvenance((v) => !v)}
              className="ck-focus w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#EAF1FF]/70 transition-colors cursor-pointer"
            >
              <div>
                <div className="font-display text-[15px] font-bold text-[#030E50]">
                  Equations, Parameter Provenance &amp; Notes
                </div>
                <div className="text-[13px] text-[#475569] mt-0.5">
                  1-compartment equations, literature sources for each constant, and clinical assumptions
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#1E3FB2] shrink-0 transition-transform duration-200 ${
                  showEquationsAndProvenance ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <div
              className="ck-collapse-grid"
              data-open={showEquationsAndProvenance ? 'true' : 'false'}
              aria-hidden={!showEquationsAndProvenance}
            >
              <div className="ck-collapse-inner">
                <div className="p-4 sm:p-5 pt-3 border-t border-[var(--ck-border-subtle)] space-y-5">
                  {/* Equations */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-bold text-[#030E50]">1-Compartment Equations</h4>
                    {drug.equations.map((eq, i) => (
                      <div key={i} className="ck-opaque-panel p-4 space-y-2.5">
                        <div className="text-sm font-bold text-[#030E50]">{eq.label}</div>
                        <KatexBlock latex={eq.latex} />
                        {eq.description && (
                          <p className="text-[13.5px] text-[#334155] leading-[1.5]">
                            {eq.description}
                          </p>
                        )}
                        {eq.variables && eq.variables.length > 0 && (
                          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-[var(--ck-border-subtle)] text-[13px]">
                            {eq.variables.map((v, vIdx) => (
                              <div key={vIdx} className="flex items-baseline gap-2">
                                <dt className="font-mono font-semibold text-[#0B1020] shrink-0">
                                  {v.symbol}:
                                </dt>
                                <dd className="text-[#475569] leading-snug">{v.meaning}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Parameter Provenance Table */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-bold text-[#030E50]">
                      Parameter Provenance &amp; Evidence Status
                    </h4>
                    <div className="ck-opaque-panel overflow-x-auto ck-scrollbar">
                      <table className="w-full min-w-[600px] text-left border-collapse text-[13.5px]">
                        <thead>
                          <tr className="bg-[var(--ck-bg-subtle)] border-b border-[var(--ck-border)] text-[#030E50]">
                            <th className="py-2.5 px-3.5 font-semibold">Parameter</th>
                            <th className="py-2.5 px-3.5 font-semibold">Value</th>
                            <th className="py-2.5 px-3.5 font-semibold">Source</th>
                            <th className="py-2.5 px-3.5 font-semibold">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--ck-border-subtle)]">
                          {drug.parameter_provenance.map((row, idx) => (
                            <tr key={idx}>
                              <td className="py-2.5 px-3.5 font-mono font-semibold text-[#0B1020]">
                                {row.parameter}
                              </td>
                              <td className="py-2.5 px-3.5 tabular-nums font-semibold text-[#0B1020]">
                                {row.value}
                              </td>
                              <td className="py-2.5 px-3.5 text-[#334155] leading-snug">
                                <div>{row.source_location}</div>
                                {row.notes && (
                                  <div className="text-[12.5px] text-[#475569] mt-1">{row.notes}</div>
                                )}
                              </td>
                              <td className="py-2.5 px-3.5">
                                <EvidenceBadge status={row.evidence_status} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Clinical Notes */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold text-[#030E50]">Clinical &amp; Modeling Notes</h4>
                    <ul className="space-y-1.5 text-[13.5px] text-[#334155] list-disc pl-5 leading-[1.5]">
                      {drug.clinical_notes.map((note, idx) => (
                        <li key={idx}>{note}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Collapsible Drawer 2: Peer-Reviewed References */}
          <div className="rounded-[18px] border border-[var(--ck-border)] bg-[#F4F7FF]/70 overflow-hidden">
            <button
              type="button"
              aria-expanded={showReferences}
              onClick={() => setShowReferences((v) => !v)}
              className="ck-focus w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#EAF1FF]/70 transition-colors cursor-pointer"
            >
              <div>
                <div className="font-display text-[15px] font-bold text-[#030E50]">
                  Peer-Reviewed References &amp; FDA Label ({drug.references.length})
                </div>
                <div className="text-[13px] text-[#475569] mt-0.5">
                  PubMed abstracts, full-text PMC articles, DOIs, and prescribing information
                </div>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#1E3FB2] shrink-0 transition-transform duration-200 ${
                  showReferences ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            <div
              className="ck-collapse-grid"
              data-open={showReferences ? 'true' : 'false'}
              aria-hidden={!showReferences}
            >
              <div className="ck-collapse-inner">
                <div className="p-4 sm:p-5 pt-3 border-t border-[var(--ck-border-subtle)] grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {drug.references.map((ref, idx) => {
                    const isFdaLabel =
                      (!ref.pmid && !ref.doi) ||
                      ref.journal.toLowerCase().includes('dailymed');
                    const RefIcon = isFdaLabel ? ClipboardList : FileText;

                    return (
                      <article
                        key={idx}
                        className="ck-opaque-panel p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-[10px] border flex items-center justify-center shrink-0 mt-0.5 ${
                              isFdaLabel
                                ? 'bg-[var(--evidence-verified-bg)] border-[var(--evidence-verified-border)] text-[var(--evidence-verified-text)]'
                                : 'bg-[#EAF1FF] border-[#C3D7FC] text-[#1E3FB2]'
                            }`}
                            aria-hidden="true"
                          >
                            <RefIcon className="w-4 h-4" />
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 text-[11.5px] font-semibold rounded-full border ${
                                isFdaLabel
                                  ? 'bg-[var(--evidence-verified-bg)] text-[var(--evidence-verified-text)] border-[var(--evidence-verified-border)]'
                                  : 'bg-[#F8FAFF] text-[#1E3FB2] border-[#C3D7FC]'
                              }`}
                            >
                              {isFdaLabel ? 'FDA Label' : 'Journal Article'}
                            </span>
                            <h5 className="text-[14px] font-bold text-[#030E50] leading-snug">
                              {ref.title}
                            </h5>
                            <div className="text-[12.5px] text-[#475569] leading-snug">
                              {ref.authors} · {ref.journal} ({ref.year})
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--ck-border-subtle)]">
                          {ref.pubmed_url && ref.pmid ? (
                            <a
                              href={ref.pubmed_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-semibold text-[#1E3FB2] bg-white border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors whitespace-nowrap"
                            >
                              <span>PubMed (PMID {ref.pmid})</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          ) : (
                            <a
                              href={ref.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-semibold text-[var(--evidence-verified-text)] bg-[var(--evidence-verified-bg)] border border-[var(--evidence-verified-border)] rounded-full hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <span>FDA Prescribing Info</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          )}

                          {ref.pmc_url && (
                            <a
                              href={ref.pmc_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-semibold text-[var(--evidence-verified-text)] bg-[var(--evidence-verified-bg)] border border-[var(--evidence-verified-border)] rounded-full hover:opacity-90 transition-opacity whitespace-nowrap"
                            >
                              <span>PMC Full Text</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          )}

                          {ref.doi && (
                            <a
                              href={ref.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[12.5px] font-medium text-[#0B1020] bg-white border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors whitespace-nowrap"
                            >
                              <span>DOI</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
