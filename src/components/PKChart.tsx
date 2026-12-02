import { useEffect, useMemo, useState } from 'react';
import { Activity } from 'lucide-react';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SimulationResponse } from '../types/pk';

interface PKChartProps {
  data: SimulationResponse;
}

interface ChartDatum {
  time_h: number;
  clock_time: string;
  day_index: number;
  concentration_ng_ml: number;
}

function parseHhmm(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) + (m || 0) / 60;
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

export function PKChart({ data }: PKChartProps) {
  const { drug, request, time_series, metrics, toxicity_analysis, regimen } = data;
  const isAntidepressant = drug.category === 'antidepressant';
  const evalStartH = Math.max(0, drug.simulation_hours - 24);
  const finalDayNum = Math.floor(drug.simulation_hours / 24);

  const [horizonView, setHorizonView] = useState<'full' | 'steady'>('full');
  const prefersReducedMotion = usePrefersReducedMotion();

  const wakeH = parseHhmm(request.wake_time);
  const bedH = parseHhmm(request.bed_time);
  let awakeDur = (((bedH - wakeH) % 24) + 24) % 24;
  if (awakeDur < 6) awakeDur = 15;

  const filteredSeries: ChartDatum[] = useMemo(() => {
    const startH = horizonView === 'steady' ? evalStartH : 0;

    return time_series
      .filter((pt) => pt.time_h >= startH - 1e-6)
      .map((pt) => ({
        time_h: pt.time_h,
        clock_time: pt.clock_time,
        day_index: pt.day_index,
        concentration_ng_ml: pt.concentration_ng_ml,
      }));
  }, [time_series, horizonView, evalStartH]);

  const yMax = useMemo(() => {
    let maxVal = drug.therapeutic_max_ng_ml * 1.35;
    for (const pt of filteredSeries) {
      if (pt.concentration_ng_ml > maxVal) maxVal = pt.concentration_ng_ml * 1.15;
    }
    return Math.ceil(maxVal / 10) * 10;
  }, [filteredSeries, drug.therapeutic_max_ng_ml]);

  const chartAnimKey = `${drug.id}-${horizonView}-${regimen.total_daily_dose_mg}-${request.patient_weight_kg}`;

  const whatThisMeans = useMemo(() => {
    const baseText =
      toxicity_analysis.status === 'safe'
        ? 'The blue curve traces predicted blood levels over time, peaking inside the green target zone and staying below the red alert line.'
        : toxicity_analysis.status === 'elevated'
          ? 'The blue curve peaks above the green target zone for part of the day while remaining below the red alert line.'
          : 'The blue curve reaches or passes the red alert line at its daily peak.';

    if (!isAntidepressant && drug.sleep_cutoff_ng_ml !== null) {
      return metrics.sleep_cutoff_met
        ? `${baseText} By bedtime, the level drops below the amber evening guardrail.`
        : `${baseText} Levels remain above the amber evening guardrail near bedtime.`;
    }
    return baseText;
  }, [toxicity_analysis.status, isAntidepressant, drug.sleep_cutoff_ng_ml, metrics.sleep_cutoff_met]);

  return (
    <section className="ck-card p-5 sm:p-6 flex flex-col gap-5 ck-stagger-card">
      {/* Header matching Tab 1 pattern */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--ck-border-subtle)]">
        <div className="flex items-start gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
            aria-hidden="true"
          >
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#030E50]">
              Plasma Concentration-Time Profile
            </h2>
            <p className="text-sm text-[#475569] mt-0.5 leading-[1.45]">
              Simulated blood concentration over time relative to the target zone and alert ceiling.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-[#F4F7FF] rounded-full border border-[var(--ck-border)]">
            <button
              type="button"
              onClick={() => setHorizonView('full')}
              className={`ck-focus min-h-[34px] px-3.5 py-1 text-[13px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                horizonView === 'full'
                  ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-[var(--ck-shadow-sm)]'
                  : 'text-[#475569] hover:text-[#030E50]'
              }`}
            >
              {isAntidepressant ? '14-Day Profile' : `${drug.simulation_hours}h Profile`}
            </button>
            <button
              type="button"
              onClick={() => setHorizonView('steady')}
              className={`ck-focus min-h-[34px] px-3.5 py-1 text-[13px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                horizonView === 'steady'
                  ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-[var(--ck-shadow-sm)]'
                  : 'text-[#475569] hover:text-[#030E50]'
              }`}
            >
              {isAntidepressant ? 'Day 14 Steady' : `Day ${finalDayNum} Cycle`}
            </button>
          </div>
        </div>
      </div>

      {/* Combined Compact Legend & Reference Targets */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-[#334155] tabular-nums">
        <div className="flex items-center gap-2">
          <span className="inline-block w-4 h-0.5 bg-[var(--blue-500)]" aria-hidden="true" />
          <span className="font-medium text-[#0B1020]">
            Plasma <span className="font-mono text-[12.5px]">C(t)</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-3.5 h-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xs"
            aria-hidden="true"
          />
          <span>
            {isAntidepressant ? 'Target' : 'Daytime target'}:{' '}
            <strong className="font-semibold text-[#0B1020]">
              {drug.therapeutic_min_ng_ml}–{drug.therapeutic_max_ng_ml} ng/mL
            </strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block w-3.5 h-3 bg-rose-500/15 border border-rose-400/40 rounded-xs"
            aria-hidden="true"
          />
          <span>
            {drug.alert_level_label}:{' '}
            <strong className="font-semibold text-[var(--status-alert-text)]">
              {drug.toxicity_threshold_ng_ml} ng/mL
            </strong>
          </span>
        </div>
      </div>

      <div
        className={`w-full h-[270px] sm:h-[340px] cursor-crosshair ${
          prefersReducedMotion ? '' : 'ck-chart-animate'
        }`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            key={chartAnimKey}
            data={filteredSeries}
            margin={{ top: 14, right: 12, left: 4, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />

            {/* Sub-therapeutic Zone */}
            <ReferenceArea
              yAxisId="conc"
              y1={0}
              y2={drug.therapeutic_min_ng_ml}
              fill="#94A3B8"
              fillOpacity={0.12}
              ifOverflow="extendDomain"
            />

            {/* Target Therapeutic Window */}
            <ReferenceArea
              yAxisId="conc"
              y1={drug.therapeutic_min_ng_ml}
              y2={drug.therapeutic_max_ng_ml}
              fill="#0D9488"
              fillOpacity={0.14}
              ifOverflow="extendDomain"
            />

            {/* Supratherapeutic / Alert Ceiling Zone */}
            {yMax > drug.toxicity_threshold_ng_ml && (
              <ReferenceArea
                yAxisId="conc"
                y1={drug.toxicity_threshold_ng_ml}
                y2={yMax}
                fill="#E11D48"
                fillOpacity={0.1}
                ifOverflow="extendDomain"
              />
            )}

            <XAxis
              dataKey="time_h"
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(val: number) =>
                horizonView === 'full' ? `D${Math.floor(val / 24) + 1}` : `${val}h`
              }
              tick={{ fontSize: 12, fill: '#475569', fontFamily: 'Plus Jakarta Sans' }}
              stroke="#C3D7FC"
              tickCount={horizonView === 'full' ? 8 : 9}
            />

            <YAxis
              yAxisId="conc"
              domain={[0, yMax]}
              tick={{ fontSize: 12, fill: '#475569', fontFamily: 'Plus Jakarta Sans' }}
              stroke="#C3D7FC"
              width={56}
              label={{
                value: 'ng/mL',
                angle: -90,
                position: 'insideLeft',
                offset: 8,
                style: { fontSize: 12, fill: '#475569', fontFamily: 'Plus Jakarta Sans' },
              }}
            />

            {/* Reference threshold lines */}
            <ReferenceLine
              yAxisId="conc"
              y={drug.therapeutic_min_ng_ml}
              stroke="#0D9488"
              strokeDasharray="4 4"
              strokeOpacity={0.75}
            />
            <ReferenceLine
              yAxisId="conc"
              y={drug.therapeutic_max_ng_ml}
              stroke="#0D9488"
              strokeDasharray="4 4"
              strokeOpacity={0.75}
            />
            {drug.toxicity_threshold_ng_ml <= yMax && (
              <ReferenceLine
                yAxisId="conc"
                y={drug.toxicity_threshold_ng_ml}
                stroke="#E11D48"
                strokeDasharray="3 3"
                strokeOpacity={0.85}
              />
            )}
            {drug.sleep_cutoff_ng_ml !== null && (
              <>
                <ReferenceLine
                  yAxisId="conc"
                  y={drug.sleep_cutoff_ng_ml}
                  stroke="#D97706"
                  strokeDasharray="2 3"
                  label={{
                    value: `Evening sleep guardrail (${drug.sleep_cutoff_ng_ml} ng/mL)`,
                    position: 'insideTopRight',
                    fill: '#92400E',
                    fontSize: 12,
                    fontFamily: 'Plus Jakarta Sans',
                  }}
                />
                <ReferenceLine
                  yAxisId="conc"
                  x={evalStartH + awakeDur}
                  stroke="#030E50"
                  strokeDasharray="4 4"
                  label={{
                    value: `D${finalDayNum} Bed ${request.bed_time}`,
                    position: 'top',
                    fill: '#030E50',
                    fontSize: 12,
                    fontFamily: 'Plus Jakarta Sans',
                  }}
                />
              </>
            )}

            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload || payload.length === 0) return null;
                const pt = payload[0].payload as ChartDatum;
                const c = pt.concentration_ng_ml;
                let zoneLabel = isAntidepressant ? 'In Therapeutic Window' : 'In Daytime Target Band';
                let zoneClass = 'text-[#115E59]';
                if (c < drug.therapeutic_min_ng_ml) {
                  zoneLabel = 'Below Target Band';
                  zoneClass = 'text-[#475569]';
                } else if (c >= drug.toxicity_threshold_ng_ml) {
                  zoneLabel = 'Alert Level Exceeded';
                  zoneClass = 'text-[#9F1239]';
                } else if (c > drug.therapeutic_max_ng_ml) {
                  zoneLabel = 'Above Target Ceiling';
                  zoneClass = 'text-[#92400E]';
                }

                return (
                  <div className="bg-white/95 backdrop-blur-md border border-[#C3D7FC] rounded-[14px] px-3.5 py-2.5 shadow-md text-[13px] tabular-nums space-y-1">
                    <div className="text-[#475569]">
                      Day {pt.day_index} · {pt.clock_time} · t = {pt.time_h.toFixed(2)} h
                    </div>
                    <div className="text-sm font-bold text-[#0B1020]">
                      <span className="font-mono font-semibold">C(t)</span>: {c.toFixed(2)} ng/mL
                    </div>
                    <div className={`font-semibold ${zoneClass}`}>{zoneLabel}</div>
                  </div>
                );
              }}
            />

            {/* Primary Plasma Concentration Curve */}
            <Line
              yAxisId="conc"
              type="monotone"
              dataKey="concentration_ng_ml"
              stroke="#2875FB"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4, fill: '#2875FB', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={!prefersReducedMotion}
              animationDuration={950}
              animationEasing="ease-out"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Plain-Language "What this means" Callout */}
      <div className="ck-print-clean rounded-[16px] bg-[#F4F7FF] border border-[#C3D7FC] px-4 py-3.5 text-[14.5px] leading-[1.55] text-[#1E293B]">
        <span className="font-semibold text-[#030E50]">What this means: </span>
        <span>{whatThisMeans}</span>
      </div>
    </section>
  );
}
