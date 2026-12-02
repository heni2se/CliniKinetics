import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Info,
  Moon,
  Pill,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { AnimatedPill } from './AnimatedPill';
import { StatusStrip } from './StatusStrip';
import type { SimulationResponse } from '../types/pk';

interface ScheduleCardProps {
  data: SimulationResponse;
}

type TimelineEventType = 'dose' | 'peak' | 'overnight';

interface TimelineMilestone {
  clockTime: string;
  sortMinutes: number;
  icon: 'sun' | 'clock' | 'moon';
  eventType: TimelineEventType;
  title: string;
  description: string;
}

const TIMELINE_EVENT_RING: Record<TimelineEventType, string> = {
  dose: 'border-[var(--status-safe-border)] bg-[var(--status-safe-bg)] text-[var(--status-safe-text)]',
  peak: 'border-[var(--status-elevated-border)] bg-[var(--status-elevated-bg)] text-[var(--status-elevated-text)]',
  overnight:
    'border-[var(--evidence-assumption-border)] bg-[var(--evidence-assumption-bg)] text-[var(--evidence-assumption-text)]',
};

function parseClockToMinutes(clockStr: string): number {
  const match = clockStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return 0;
  let hh = Number(match[1]) % 12;
  const mm = Number(match[2]);
  if (match[3].toUpperCase() === 'PM') hh += 12;
  return hh * 60 + mm;
}

function formatHhmmTo12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const hh = Number(hStr) || 0;
  const mm = Number(mStr) || 0;
  const period = hh < 12 ? 'AM' : 'PM';
  const hh12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${period}`;
}

function toPlainWarning(raw: string): string {
  return raw
    .replace(/\(\s*[\d.]+\s*ng\/mL[^)]*\)/gi, '')
    .replace(/\b[\d.]+\s*ng\/mL/gi, 'reference level')
    .replace(/\bCmax\b/gi, 'peak exposure')
    .replace(/\bCL\/F\b/gi, 'clearance')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function formatNaturalList(itemsStr: string): string {
  const parts = itemsStr
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) return itemsStr;
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

function toPlainAlertEffectNote(riskSummary: string): string {
  const body = riskSummary.replace(/^[^:]+:\s*/, '').trim();
  const parenMatch = body.match(/\(([^)]+)\)/);
  if (parenMatch) {
    const plainList = parenMatch[1]
      .replace(/\bdiaphoresis\b/gi, 'sweating')
      .replace(/\bGI distress\b/gi, 'stomach upset')
      .replace(/\btachycardia\b/gi, 'fast heart rate')
      .replace(/\binsomnia\b/gi, 'trouble sleeping')
      .replace(/\bserotonergic adverse effects\b/gi, 'serotonin side effects');
    return `At or above this level, a clinician would review blood levels because of a higher chance of side effects such as ${formatNaturalList(plainList)}.`;
  }
  return 'At or above this level, a clinician would review dosing to limit side effects.';
}

function CardHeading({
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
          <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#030E50]">
            {title}
          </h2>
          <p className="text-sm text-[#475569] mt-0.5 leading-[1.45]">{subtitle}</p>
        </div>
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function ScheduleCard({ data }: ScheduleCardProps) {
  const { drug, regimen, metrics, toxicity_analysis, schedule, request, time_series, warnings } =
    data;
  const [copied, setCopied] = useState(false);

  const frequencyText =
    regimen.doses_per_day === 1
      ? 'once daily'
      : regimen.doses_per_day === 2
        ? 'twice daily'
        : `${regimen.doses_per_day} times daily`;

  const firstDose = schedule[0];
  const heroHeadline = firstDose
    ? `Take ${firstDose.unit_count} × ${firstDose.strength_mg} mg ${firstDose.unit_label} ${frequencyText}`
    : `${regimen.total_daily_dose_mg} mg daily`;

  const bedClock12 = formatHhmmTo12h(request.bed_time);
  const wakeClock12 = formatHhmmTo12h(request.wake_time);

  const plainSummary = useMemo(() => {
    if (drug.category === 'antidepressant') {
      return `Take at ${wakeClock12} each morning. Levels build up over 1 to 2 weeks and then stay steady across the 24 hours.`;
    }
    if (metrics.sleep_cutoff_met) {
      return `Take starting at ${wakeClock12} for daytime coverage. Levels taper to ${metrics.bedtime_concentration_ng_ml?.toFixed(2) ?? '—'} ng/mL by your ${bedClock12} bedtime, staying below the ${drug.sleep_cutoff_ng_ml} ng/mL evening guardrail.`;
    }
    return `Take starting at ${wakeClock12} for daytime coverage. Simulated bedtime level (${metrics.bedtime_concentration_ng_ml?.toFixed(2) ?? '—'} ng/mL) stays above the ${drug.sleep_cutoff_ng_ml} ng/mL evening guardrail — discuss timing with your doctor.`;
  }, [
    drug.category,
    drug.sleep_cutoff_ng_ml,
    metrics.sleep_cutoff_met,
    metrics.bedtime_concentration_ng_ml,
    wakeClock12,
    bedClock12,
  ]);

  const plainWarnings = useMemo(() => warnings.map(toPlainWarning), [warnings]);

  const plainAlertEffectNote = useMemo(
    () => toPlainAlertEffectNote(toxicity_analysis.risk_summary),
    [toxicity_analysis.risk_summary]
  );

  const toxicityPresentation = useMemo(() => {
    if (toxicity_analysis.status === 'toxic_risk') {
      return {
        label: 'Exceeds Alert Level',
        headline:
          'The simulated peak reaches or exceeds this medication’s reference alert level.',
        Icon: ShieldAlert,
        cardAccent: 'border-[var(--status-alert-border)]',
        summaryBoxClass: 'bg-[var(--status-alert-bg)] border-[var(--status-alert-border)]',
        headroomText: 'text-[var(--status-alert-text)]',
      };
    }
    if (toxicity_analysis.status === 'elevated') {
      return {
        label: 'Above Target Range',
        headline:
          'The simulated peak sits above the target range, though still below the reference alert level.',
        Icon: AlertTriangle,
        cardAccent: 'border-[var(--status-elevated-border)]',
        summaryBoxClass:
          'bg-[var(--status-elevated-bg)] border-[var(--status-elevated-border)]',
        headroomText: 'text-[var(--status-elevated-text)]',
      };
    }
    return {
      label: 'Within Target Range',
      headline:
        'The simulated peak stays within the target range and well below the reference alert level.',
      Icon: ShieldCheck,
      cardAccent: 'border-[var(--status-safe-border)]',
      summaryBoxClass: 'bg-[var(--status-safe-bg)] border-[var(--status-safe-border)]',
      headroomText: 'text-[var(--status-safe-text)]',
    };
  }, [toxicity_analysis.status]);

  const milestones: TimelineMilestone[] = useMemo(() => {
    const list: TimelineMilestone[] = [];
    const foodNote =
      drug.id === 'sertraline'
        ? 'Take with breakfast or food to help prevent stomach upset.'
        : 'Take with or without food around the same time each morning.';

    schedule.forEach((dose, idx) => {
      list.push({
        clockTime: dose.clock_time,
        sortMinutes: parseClockToMinutes(dose.clock_time),
        icon: idx === 0 ? 'sun' : 'clock',
        eventType: 'dose',
        title: `Take Dose: ${dose.unit_count} × ${dose.strength_mg} mg ${dose.unit_label}`,
        description: idx === 0 ? foodNote : 'Afternoon booster dose for daytime coverage.',
      });
    });

    // Peak Effect Window always uses the clock time of the day's highest concentration
    const peakClock = metrics.peak_effect_clock;

    list.push({
      clockTime: peakClock,
      sortMinutes: parseClockToMinutes(peakClock) + 1,
      icon: 'clock',
      eventType: 'peak',
      title: 'Peak Effect Window',
      description:
        drug.category === 'stimulant'
          ? `Day's highest simulated blood concentration (${metrics.cmax_ng_ml.toFixed(2)} ng/mL).`
          : `Day's highest simulated blood concentration (${metrics.cmax_ng_ml.toFixed(2)} ng/mL).`,
    });

    if (drug.category === 'stimulant' && drug.sleep_cutoff_ng_ml !== null) {
      const cutoff = drug.sleep_cutoff_ng_ml;
      const evalStartH = Math.max(0, drug.simulation_hours - 24);
      let wearOffClock = bedClock12;
      let passedPeak = false;
      for (const pt of time_series) {
        if (pt.time_h < evalStartH) continue;
        if (pt.concentration_ng_ml >= drug.therapeutic_min_ng_ml) passedPeak = true;
        if (passedPeak && pt.concentration_ng_ml <= cutoff) {
          wearOffClock = pt.clock_time;
          break;
        }
      }
      list.push({
        clockTime: wearOffClock,
        sortMinutes: parseClockToMinutes(wearOffClock) + 2,
        icon: 'moon',
        eventType: 'overnight',
        title: 'Bedtime Check & Wear-Off',
        description:
          metrics.bedtime_concentration_ng_ml !== null
            ? `Predicted bedtime level (${bedClock12}): ${metrics.bedtime_concentration_ng_ml.toFixed(2)} ng/mL vs ${cutoff.toFixed(1)} ng/mL evening guardrail (${metrics.sleep_cutoff_met ? 'passes sleep check' : 'above sleep cutoff'}).`
            : `Evening taper window approaching your ${bedClock12} bedtime.`,
      });
    } else {
      list.push({
        clockTime: bedClock12,
        sortMinutes: parseClockToMinutes(bedClock12) + 2,
        icon: 'moon',
        eventType: 'overnight',
        title: 'Steady Overnight Coverage',
        description: 'Gentle overnight coverage until your next morning dose.',
      });
    }

    const wakeMins = parseClockToMinutes(wakeClock12);
    return list.sort((a, b) => {
      const relA = (a.sortMinutes - wakeMins + 1440) % 1440;
      const relB = (b.sortMinutes - wakeMins + 1440) % 1440;
      return relA - relB;
    });
  }, [
    drug,
    schedule,
    time_series,
    wakeClock12,
    bedClock12,
    metrics.peak_effect_clock,
    metrics.cmax_ng_ml,
    metrics.sleep_cutoff_met,
    metrics.bedtime_concentration_ng_ml,
  ]);

  const handleCopySchedule = async () => {
    const lines = [
      `CliniKinetics Simulated Schedule — ${drug.name}`,
      `1. Regimen: ${heroHeadline} (${regimen.total_daily_dose_mg} mg/day)`,
      `2. Peak & Time in Target Range: ${metrics.cmax_ng_ml.toFixed(2)} ng/mL (Target ${drug.therapeutic_min_ng_ml}–${drug.therapeutic_max_ng_ml} ng/mL) · ${metrics.ttr_pct.toFixed(1)}% TTR`,
      `3. Safety Margin & Headroom: ${toxicity_analysis.safety_margin_ratio.toFixed(2)}× (${toxicity_analysis.headroom_ng_ml >= 0 ? `+${toxicity_analysis.headroom_ng_ml.toFixed(2)}` : toxicity_analysis.headroom_ng_ml.toFixed(2)} ng/mL vs ${drug.toxicity_threshold_ng_ml} ng/mL ${drug.alert_level_label})`,
      `   Body Weight: ${request.patient_weight_kg} kg | Wake: ${wakeClock12} | Bedtime: ${bedClock12}`,
      '',
      '4. Daily Schedule:',
      ...milestones.map((m) => `- ${m.clockTime} — ${m.title}: ${m.description}`),
      '',
      'Reminder: Simulated estimate only. Always confirm exact dosing and timing with your prescribing doctor.',
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const headroomLabel =
    toxicity_analysis.safety_margin_ratio > 1
      ? `${toxicity_analysis.safety_margin_ratio.toFixed(2)}× safety margin`
      : 'At or above alert limit';

  const pillReplayKey = `${drug.id}-${regimen.total_daily_dose_mg}-${firstDose?.unit_count ?? 1}-${firstDose?.strength_mg ?? request.selected_strength_mg}-${toxicity_analysis.status}-${metrics.cmax_ng_ml}-${request.patient_weight_kg}`;

  return (
    <section className="space-y-5">
      {/* Calm Simulated Estimate Notice Bar */}
      <div
        role="note"
        className="ck-print-clean flex items-start sm:items-center gap-2.5 px-4 py-2.5 rounded-[14px] bg-[var(--notice-bg)] border border-[var(--notice-border)] text-[var(--notice-text)]"
      >
        <Info
          className="w-[18px] h-[18px] shrink-0 text-[var(--notice-icon)] mt-0.5 sm:mt-0"
          strokeWidth={2}
          aria-hidden="true"
        />
        <p className="text-[14.5px] leading-[1.45] min-w-0">
          <span className="font-semibold">Simulated Estimate Only</span>
          <span className="font-normal">
            {' '}
            — Always confirm exact dosing and timing with your prescribing doctor.
          </span>
        </p>
      </div>

      {/* 1. Layer 1 "Answer": Regimen Headline + Peak vs Target / TTR */}
      <div className={`ck-card p-5 sm:p-6 space-y-5 ${toxicityPresentation.cardAccent}`}>
        <CardHeading
          icon={<Pill className="w-5 h-5" />}
          title="Your Recommended Regimen"
          subtitle={`What to take · ${drug.name}`}
          rightSlot={
            <StatusStrip
              variant="compact"
              status={toxicity_analysis.status}
              label={toxicityPresentation.label}
              predictedCmax={toxicity_analysis.predicted_cmax_ng_ml}
              targetMax={toxicity_analysis.therapeutic_max_ng_ml}
              alertThreshold={toxicity_analysis.toxicity_threshold_ng_ml}
              headroomText={headroomLabel}
            />
          }
        />

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
          <div className="space-y-3.5 max-w-2xl min-w-0">
            <div className="flex flex-wrap items-center gap-3.5">
              {firstDose && (
                <AnimatedPill
                  unitLabel={drug.unit_label}
                  unitCount={firstDose.unit_count}
                  strengthMg={firstDose.strength_mg}
                  status={toxicity_analysis.status}
                  replayKey={pillReplayKey}
                />
              )}
              <h1 className="font-display text-2xl sm:text-[1.75rem] font-extrabold tracking-tight text-[#030E50] leading-snug">
                {heroHeadline}{' '}
                <span className="text-lg sm:text-xl font-bold text-[#475569] tabular-nums">
                  ({regimen.total_daily_dose_mg} mg/day)
                </span>
              </h1>
            </div>

            <p className="text-[15px] sm:text-base text-[#334155] leading-[1.55]">
              {plainSummary}
            </p>
          </div>

          <div className="pt-3.5 border-t border-[var(--ck-border-subtle)] sm:pt-0 sm:border-t-0 text-left sm:text-right shrink-0 space-y-1.5">
            <span className="block text-sm font-medium text-[#475569]">
              Time in Target Range
            </span>
            <div className="font-display text-2xl sm:text-[1.75rem] font-extrabold text-[var(--blue-700)] tabular-nums leading-none">
              {metrics.ttr_pct.toFixed(1)}%
            </div>
            <div className="text-sm font-medium text-[#334155] tabular-nums">
              Peak {metrics.cmax_ng_ml.toFixed(2)} vs {drug.therapeutic_min_ng_ml}–
              {drug.therapeutic_max_ng_ml} ng/mL
            </div>
          </div>
        </div>

        {/* Result 2: Peak Level vs Target Range & Time in Target Range */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[var(--ck-border-subtle)]">
          <div className={`ck-print-clean p-4 rounded-[16px] border ${toxicityPresentation.summaryBoxClass}`}>
            <span className="block text-sm font-semibold text-[#0B1020]">
              Peak Level (<span className="font-mono text-[13px]">Cmax</span>) vs. Target Range
            </span>
            <div className={`font-display text-xl font-bold tabular-nums mt-1 ${toxicityPresentation.headroomText}`}>
              {metrics.cmax_ng_ml.toFixed(2)}{' '}
              <span className="text-sm font-normal text-[#475569]">ng/mL</span>
            </div>
            <p className="text-sm text-[#334155] mt-1 tabular-nums leading-[1.5]">
              Target zone: {drug.therapeutic_min_ng_ml}–{drug.therapeutic_max_ng_ml} ng/mL ({toxicityPresentation.label})
            </p>
          </div>

          <div className="ck-subcard p-4">
            <span className="block text-sm font-semibold text-[#0B1020]">
              Time in Target Range (TTR)
            </span>
            <div className="font-display text-xl font-bold text-[var(--blue-700)] tabular-nums mt-1">
              {metrics.ttr_pct.toFixed(1)}%
            </div>
            <p className="text-sm text-[#334155] mt-1 leading-[1.5]">
              {drug.category === 'antidepressant'
                ? 'Share of the steady-state 24-hour day spent inside the target window.'
                : 'Share of waking hours on Day 4 spent inside the daytime target band.'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Safety Check Card (Result 3: Safety Margin & Headroom) */}
      <div className={`ck-card p-5 sm:p-6 space-y-5 ${toxicityPresentation.cardAccent}`}>
        <CardHeading
          icon={<ShieldCheck className="w-5 h-5" />}
          title="Safety Check"
          subtitle={`Safety margin and headroom below ${drug.alert_level_label} (${drug.toxicity_threshold_ng_ml} ng/mL)`}
        />

        <StatusStrip
          variant="full"
          status={toxicity_analysis.status}
          label={toxicityPresentation.label}
          explanation={toxicityPresentation.headline}
          predictedCmax={toxicity_analysis.predicted_cmax_ng_ml}
          targetMax={toxicity_analysis.therapeutic_max_ng_ml}
          alertThreshold={toxicity_analysis.toxicity_threshold_ng_ml}
          headroomText={headroomLabel}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className={`ck-print-clean p-4 sm:p-5 rounded-[18px] border ${toxicityPresentation.summaryBoxClass}`}>
            <span className="block text-sm font-semibold text-[#0B1020]">
              Safety margin
            </span>
            <div className={`font-display text-xl font-bold tabular-nums mt-1 ${toxicityPresentation.headroomText}`}>
              {toxicity_analysis.safety_margin_ratio.toFixed(2)}×
            </div>
            <p className="text-sm text-[#334155] mt-1.5 leading-[1.55] tabular-nums">
              Alert level ({drug.toxicity_threshold_ng_ml} ng/mL) ÷ Peak ({metrics.cmax_ng_ml.toFixed(2)} ng/mL)
            </p>
          </div>

          <div className="ck-subcard p-4 sm:p-5">
            <span className="block text-sm font-semibold text-[#0B1020]">
              Headroom below alert level
            </span>
            <div className="font-display text-xl font-bold text-[#0B1020] tabular-nums mt-1">
              {toxicity_analysis.headroom_ng_ml >= 0
                ? `+${toxicity_analysis.headroom_ng_ml.toFixed(2)}`
                : toxicity_analysis.headroom_ng_ml.toFixed(2)}
              <span className="text-sm font-normal text-[#64748B] ml-1.5">ng/mL</span>
            </div>
            <p className="text-sm text-[#334155] mt-1.5 leading-[1.55]">
              Room between peak concentration and {drug.alert_level_label}.
            </p>
          </div>
        </div>

        <div className="ck-print-clean rounded-[16px] bg-[#F8FAFF] border border-[#DCE8FE] p-4 text-[15px] text-[#334155] leading-[1.55]">
          <p>{plainAlertEffectNote}</p>
        </div>

        {plainWarnings.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {plainWarnings.map((msg, i) => (
              <div
                key={i}
                role="alert"
                className="ck-print-clean flex items-start gap-2.5 p-4 rounded-[14px] bg-[var(--status-elevated-bg)] border border-[var(--status-elevated-border)] text-[14.5px] sm:text-[15px] text-[var(--status-elevated-text)] leading-[1.55]"
              >
                <AlertCircle
                  className="w-4 h-4 shrink-0 mt-1 text-[var(--status-elevated)]"
                  aria-hidden="true"
                />
                <span>{msg}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Daily Schedule Timeline (Result 4: Schedule + Peak Effect Time + Bedtime Check) */}
      <div className="ck-card p-5 sm:p-6 space-y-5">
        <CardHeading
          icon={<CalendarClock className="w-5 h-5" />}
          title="Your Daily Schedule"
          subtitle={`When to take each dose, peak-effect time (${metrics.peak_effect_clock}), and bedtime check`}
          rightSlot={
            <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto no-print">
              <button
                type="button"
                onClick={handleCopySchedule}
                className="ck-focus min-h-[40px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 text-sm font-semibold text-[var(--blue-900)] bg-[var(--ck-bg-opaque)] border border-[var(--ck-border)] rounded-full hover:border-[var(--blue-500)] transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <Check className="w-4 h-4 text-[var(--status-safe)]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4 text-[var(--blue-700)]" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied Schedule' : 'Copy Schedule'}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="ck-focus min-h-[40px] sm:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-1.5 text-sm font-semibold text-[var(--white)] bg-[var(--ink)] rounded-full hover:bg-[var(--blue-900)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Export Printable Summary</span>
              </button>
            </div>
          }
        />

        <ol className="space-y-3 ck-scrollbar">
          {milestones.map((item, idx) => {
            const Icon = item.icon === 'sun' ? Sun : item.icon === 'moon' ? Moon : Clock;

            return (
              <li
                key={idx}
                className="ck-subcard flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 p-4"
              >
                <div className="flex items-center gap-3 sm:w-44 shrink-0">
                  <div
                    className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${TIMELINE_EVENT_RING[item.eventType]}`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <span className="font-display text-base font-bold tabular-nums text-[#0B1020] whitespace-nowrap">
                    {item.clockTime}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[15px] sm:text-base font-bold text-[#030E50]">
                    {item.title}
                  </div>
                  <p className="text-[14.5px] sm:text-[15px] text-[#334155] leading-[1.55]">
                    {item.description}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
