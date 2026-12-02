import type { DrugMetadata, EvidenceStatus, ParameterProvenance, SimulationResponse } from '../types/pk';
import type { StepByStepResult } from './pkCalculator';

export type ValueKind = 'input' | 'constant' | 'calculated';

export interface ValueSourceMeta {
  key: string;
  kind: ValueKind;
  label: string;
  source?: string;
  evidence?: EvidenceStatus | 'math_rule';
  fromStep?: number;
  how?: string;
}

export type ValueSourceRegistry = Record<string, ValueSourceMeta>;

function findProvenance(
  drug: DrugMetadata,
  keywords: string[]
): ParameterProvenance | undefined {
  return drug.parameter_provenance.find((row) => {
    const hay = row.parameter.toLowerCase();
    return keywords.some((kw) => hay.includes(kw));
  });
}

export function formatEvidenceLabel(evidence?: EvidenceStatus | 'math_rule'): string | null {
  if (!evidence) return null;
  if (evidence === 'verified') return 'verified';
  if (evidence === 'unverified_paywalled') return 'unverified (paywalled)';
  if (evidence === 'math_rule') return 'fixed math rule';
  return 'assumption';
}

export function buildValueSourceRegistry(
  data: SimulationResponse,
  calc: StepByStepResult
): ValueSourceRegistry {
  const { drug, request } = data;
  const isManual = request.optimization_mode === 'simulate_selected_strength';

  const clProv = findProvenance(drug, ['cl/f', 'clearance']);
  const vdProv = findProvenance(drug, ['vd/f', 'volume']);
  const kaProv = findProvenance(drug, ['ka']);
  const rangeProv = findProvenance(drug, ['therapeutic', 'target range', 'window']);
  const alertProv = findProvenance(drug, ['alert', 'ceiling']);
  const sleepProv = findProvenance(drug, ['sleep']);
  const capProv = findProvenance(drug, ['cap', 'max dose']);
  const scoringProv = findProvenance(drug, ['scoring', 'weights']);

  const alertSource =
    alertProv &&
    drug.alert_level_evidence_status === 'verified' &&
    !alertProv.source_location.toLowerCase().includes(drug.alert_level_label.toLowerCase())
      ? `${drug.alert_level_label} · ${alertProv.source_location}`
      : drug.alert_level_label;

  const sleepSource = sleepProv?.source_location ?? 'Modeling assumption (evening taper guardrail)';

  const registry: ValueSourceRegistry = {
    // --- INPUTS ---
    weight: {
      key: 'weight',
      kind: 'input',
      label: 'W (weight)',
      source: 'Entered by user',
    },
    wake_time: {
      key: 'wake_time',
      kind: 'input',
      label: 'Wake time',
      source: 'Entered by user',
    },
    bed_time: {
      key: 'bed_time',
      kind: 'input',
      label: 'Bedtime',
      source: 'Entered by user',
    },
    selected_strength: {
      key: 'selected_strength',
      kind: 'input',
      label: 'Selected strength',
      source: 'Chosen by user',
    },
    dose_per_time: isManual
      ? {
          key: 'dose_per_time',
          kind: 'input',
          label: 'D (dose)',
          source: 'User-selected strength (manual mode)',
        }
      : {
          key: 'dose_per_time',
          kind: 'calculated',
          label: 'D (dose)',
          fromStep: 4,
          how: 'Chosen by Step 4 optimizer',
        },

    // --- CONSTANTS: Math rules ---
    ref_weight_70: {
      key: 'ref_weight_70',
      kind: 'constant',
      label: '70 kg reference',
      source: 'Standard 70 kg adult allometric reference',
      evidence: 'math_rule',
    },
    allometric_exp_075: {
      key: 'allometric_exp_075',
      kind: 'constant',
      label: '0.75 exponent',
      source: 'Standard 3/4 allometric clearance scaling rule',
      evidence: 'math_rule',
    },
    ln2_0693: {
      key: 'ln2_0693',
      kind: 'constant',
      label: '0.693 (ln 2)',
      source: 'Natural logarithm of 2 (half-life math rule)',
      evidence: 'math_rule',
    },
    unit_conv_1000: {
      key: 'unit_conv_1000',
      kind: 'constant',
      label: '1000',
      source: 'mg/L to ng/mL unit conversion',
      evidence: 'math_rule',
    },
    pct_100: {
      key: 'pct_100',
      kind: 'constant',
      label: '100',
      source: 'Fraction-to-percentage conversion',
      evidence: 'math_rule',
    },
    grid_plus_1: {
      key: 'grid_plus_1',
      kind: 'constant',
      label: '+1 endpoint',
      source: 'Counts both start and end boundary readings',
      evidence: 'math_rule',
    },
    const_2: {
      key: 'const_2',
      kind: 'constant',
      label: '2 (midpoint divisor)',
      source: 'Average of 2 range bounds',
      evidence: 'math_rule',
    },

    // --- CONSTANTS: Drug PK parameters from DrugMetadata ---
    cl_tv: {
      key: 'cl_tv',
      kind: 'constant',
      label: 'Typical CL/F',
      source: clProv?.source_location ?? drug.primary_enzyme,
      evidence: clProv?.evidence_status ?? (drug.category === 'stimulant' ? 'assumption' : 'verified'),
    },
    vd_per_kg: {
      key: 'vd_per_kg',
      kind: 'constant',
      label: 'Vd/F per kg',
      source: vdProv?.source_location ?? 'Model drug database',
      evidence: vdProv?.evidence_status ?? (drug.category === 'stimulant' ? 'assumption' : 'verified'),
    },
    vd_tv: {
      key: 'vd_tv',
      kind: 'constant',
      label: 'Typical Vd/F',
      source: vdProv?.source_location ?? 'Model drug database',
      evidence: vdProv?.evidence_status ?? (drug.category === 'stimulant' ? 'assumption' : 'verified'),
    },
    ka: {
      key: 'ka',
      kind: 'constant',
      label: 'ka',
      source: kaProv?.source_location ?? 'Model drug database',
      evidence: kaProv?.evidence_status ?? (drug.category === 'stimulant' ? 'assumption' : 'verified'),
    },

    // --- CONSTANTS: Design choices & clinical cut-offs ---
    awake_min_6: {
      key: 'awake_min_6',
      kind: 'constant',
      label: '6 h minimum',
      source: 'Project design rule (minimum valid awake window)',
      evidence: 'assumption',
    },
    awake_fallback_15: {
      key: 'awake_fallback_15',
      kind: 'constant',
      label: '15 h fallback',
      source: 'Project design rule used if wake-to-bed < 6 h',
      evidence: 'assumption',
    },
    sim_hours: {
      key: 'sim_hours',
      kind: 'constant',
      label: 'Simulation length',
      source: 'Project design choice (simulation horizon)',
      evidence: 'assumption',
    },
    eval_tail_24: {
      key: 'eval_tail_24',
      kind: 'constant',
      label: '24 h final day',
      source: 'Project design choice (final-day evaluation start)',
      evidence: 'assumption',
    },
    grid_step: {
      key: 'grid_step',
      kind: 'constant',
      label: 'Reading step',
      source: 'Project design choice (0.5 h antidepressant / 0.25 h stimulant)',
      evidence: 'assumption',
    },
    target_min: {
      key: 'target_min',
      kind: 'constant',
      label: 'Target min',
      source: drug.therapeutic_range_note,
      evidence: rangeProv?.evidence_status ?? 'verified',
    },
    target_max: {
      key: 'target_max',
      kind: 'constant',
      label: 'Target max',
      source: drug.therapeutic_range_note,
      evidence: rangeProv?.evidence_status ?? 'verified',
    },
    alert_level: {
      key: 'alert_level',
      kind: 'constant',
      label: 'Alert level',
      source: alertSource,
      evidence: drug.alert_level_evidence_status,
    },
    sleep_cutoff: {
      key: 'sleep_cutoff',
      kind: 'constant',
      label: 'Sleep cutoff',
      source: sleepSource,
      evidence: drug.sleep_cutoff_evidence_status ?? 'assumption',
    },
    dose_caps: {
      key: 'dose_caps',
      kind: 'constant',
      label: 'Dose caps & strengths',
      source: drug.dose_cap_note,
      evidence: capProv?.evidence_status ?? 'verified',
    },
    weight_tox_ceil: {
      key: 'weight_tox_ceil',
      kind: 'constant',
      label: '0.8 ceiling weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    weight_tox_alert: {
      key: 'weight_tox_alert',
      kind: 'constant',
      label: '5.0 alert weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    weight_sleep: {
      key: 'weight_sleep',
      kind: 'constant',
      label: '8.0 sleep weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    weight_mid: {
      key: 'weight_mid',
      kind: 'constant',
      label: '10.0 midpoint weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    weight_pill: {
      key: 'weight_pill',
      kind: 'constant',
      label: '0.6 tablet weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    weight_slot: {
      key: 'weight_slot',
      kind: 'constant',
      label: '1.2 dose-count weight',
      source: scoringProv?.source_location ?? 'Project design choice',
      evidence: scoringProv?.evidence_status ?? 'assumption',
    },
    awake_thresh_9: {
      key: 'awake_thresh_9',
      kind: 'constant',
      label: '9 h threshold',
      source: 'Project design choice (enables 2×/day schedule when awake ≥ 9 h)',
      evidence: 'assumption',
    },
    awake_thresh_13: {
      key: 'awake_thresh_13',
      kind: 'constant',
      label: '13 h threshold',
      source: 'Project design choice (enables 3×/day schedule when awake ≥ 13 h)',
      evidence: 'assumption',
    },
    dose_offsets_pattern: {
      key: 'dose_offsets_pattern',
      kind: 'constant',
      label: 'Timing patterns',
      source: 'Project design choice (0 h; 0, 4.5 h; 0, 4, 8 h after wake)',
      evidence: 'assumption',
    },

    // --- CALCULATED: Step 1 ---
    awake_hours: {
      key: 'awake_hours',
      kind: 'calculated',
      label: 'Awake hours',
      fromStep: 1,
      how: 'bed − wake (falls back to 15 h if < 6 h)',
    },
    cl_lh: {
      key: 'cl_lh',
      kind: 'calculated',
      label: 'CL',
      fromStep: 1,
      how: drug.pk_constants.allometric_cl ? 'CL_tv × (W ÷ 70)^0.75' : 'Fixed population clearance',
    },
    vd_l: {
      key: 'vd_l',
      kind: 'calculated',
      label: 'Vd',
      fromStep: 1,
      how:
        drug.pk_constants.vd_per_kg_l !== undefined
          ? 'Vd/kg × W'
          : 'Vd_tv × (W ÷ 70)',
    },
    ke: {
      key: 'ke',
      kind: 'calculated',
      label: 'ke',
      fromStep: 1,
      how: 'CL ÷ Vd',
    },
    t_half: {
      key: 't_half',
      kind: 'calculated',
      label: 't½',
      fromStep: 1,
      how: 'ln(2) ÷ ke',
    },

    // --- CALCULATED: Step 2 ---
    t_peak_single: {
      key: 't_peak_single',
      kind: 'calculated',
      label: 'tpeak (single)',
      fromStep: 2,
      how: 'ln(ka ÷ ke) ÷ (ka − ke)',
    },
    a_gut: {
      key: 'a_gut',
      kind: 'calculated',
      label: 'Agut',
      fromStep: 2,
      how: 'D × e^(−ka × tpeak)',
    },
    a_c: {
      key: 'a_c',
      kind: 'calculated',
      label: 'Ac',
      fromStep: 2,
      how: 'D × ka/(ka − ke) × (e^(−ke×t) − e^(−ka×t))',
    },
    c_single: {
      key: 'c_single',
      kind: 'calculated',
      label: 'C (single)',
      fromStep: 2,
      how: '(Ac ÷ Vd) × 1000',
    },
    t_peak_day_abs: {
      key: 't_peak_day_abs',
      kind: 'calculated',
      label: 'Peak sim time',
      fromStep: 2,
      how: 'Simulation hour of highest reading in scored window',
    },
    peak_hours_since_wake: {
      key: 'peak_hours_since_wake',
      kind: 'calculated',
      label: 'Peak hours since wake',
      fromStep: 2,
      how: 't_peak,abs − t_eval,start',
    },
    peak_clock: {
      key: 'peak_clock',
      kind: 'calculated',
      label: 'Peak clock time',
      fromStep: 2,
      how: 'Wake time (INPUT) + hours since wake',
    },
    earlier_dose_count: {
      key: 'earlier_dose_count',
      kind: 'calculated',
      label: 'Earlier dose count',
      fromStep: 2,
      how: 'Prior-day doses before scored day start',
    },
    earlier_dose_sum: {
      key: 'earlier_dose_sum',
      kind: 'calculated',
      label: 'Earlier leftover',
      fromStep: 2,
      how: 'Sum of residual single-dose levels from prior days',
    },
    earlier_dose_item: {
      key: 'earlier_dose_item',
      kind: 'calculated',
      label: 'Prior-day dose',
      fromStep: 2,
      how: 'Bateman single-dose level at Δt since prior dose',
    },
    total_at_peak: {
      key: 'total_at_peak',
      kind: 'calculated',
      label: 'Cpeak (total)',
      fromStep: 2,
      how: 'Sum of today’s doses + earlier leftover at peak',
    },

    // --- CALCULATED: Step 3 ---
    eval_start: {
      key: 'eval_start',
      kind: 'calculated',
      label: 'Window start',
      fromStep: 3,
      how: 'Simulation length − 24 h',
    },
    eval_end: {
      key: 'eval_end',
      kind: 'calculated',
      label: 'Window end',
      fromStep: 3,
      how:
        drug.category === 'antidepressant'
          ? 'Simulation length (full 24 h)'
          : 'Window start + awake hours',
    },
    window_hours: {
      key: 'window_hours',
      kind: 'calculated',
      label: 'Window length',
      fromStep: 3,
      how: 'eval_end − eval_start',
    },
    n_readings: {
      key: 'n_readings',
      kind: 'calculated',
      label: 'N (readings)',
      fromStep: 3,
      how: '⌊window length ÷ step⌋ + 1',
    },
    n_gaps: {
      key: 'n_gaps',
      kind: 'calculated',
      label: 'Gaps',
      fromStep: 3,
      how: 'N − 1',
    },
    n_in_range: {
      key: 'n_in_range',
      kind: 'calculated',
      label: 'Nin (in target)',
      fromStep: 3,
      how: 'Count of readings with Target min ≤ C ≤ Target max',
    },
    sum_eval_c: {
      key: 'sum_eval_c',
      kind: 'calculated',
      label: '∑C',
      fromStep: 3,
      how: 'Sum of all N concentration readings in scored window',
    },
    cmax: {
      key: 'cmax',
      kind: 'calculated',
      label: 'Cmax',
      fromStep: 3,
      how: 'Highest reading across the N scored points',
    },
    cavg: {
      key: 'cavg',
      kind: 'calculated',
      label: 'Cavg',
      fromStep: 3,
      how: '∑C ÷ N',
    },
    ttr: {
      key: 'ttr',
      kind: 'calculated',
      label: 'TTR',
      fromStep: 3,
      how: '(Nin ÷ N) × 100',
    },

    // --- CALCULATED: Step 4 ---
    mid_target: {
      key: 'mid_target',
      kind: 'calculated',
      label: 'Target midpoint',
      fromStep: 4,
      how: '(Target min + Target max) ÷ 2',
    },
    doses_per_day: {
      key: 'doses_per_day',
      kind: 'calculated',
      label: 'Doses/day',
      fromStep: 4,
      how: isManual ? '1×/day or selected schedule' : 'Chosen by Step 4 optimizer',
    },
    tablets_per_day: {
      key: 'tablets_per_day',
      kind: 'calculated',
      label: 'Tablets/day',
      fromStep: 4,
      how: 'Units per dose × doses/day',
    },
    c_bed: {
      key: 'c_bed',
      kind: 'calculated',
      label: 'Cbed (bedtime level)',
      fromStep: 4,
      how: 'Simulated level closest to bedtime',
    },
    tox_penalty: {
      key: 'tox_penalty',
      kind: 'calculated',
      label: 'ToxPen',
      fromStep: 4,
      how: '0.8× above target max + 5.0× above alert level',
    },
    sleep_penalty: {
      key: 'sleep_penalty',
      kind: 'calculated',
      label: 'SleepPen',
      fromStep: 4,
      how: '8.0× above sleep cutoff at bedtime',
    },
    mid_penalty: {
      key: 'mid_penalty',
      kind: 'calculated',
      label: 'MidPen',
      fromStep: 4,
      how: '(|Cavg − midpoint| ÷ midpoint) × 10',
    },
    pill_penalty: {
      key: 'pill_penalty',
      kind: 'calculated',
      label: 'PillPen',
      fromStep: 4,
      how: '0.6 × tablets/day + 1.2 × doses/day',
    },
    score: {
      key: 'score',
      kind: 'calculated',
      label: 'Score',
      fromStep: 4,
      how: 'TTR − ToxPen − SleepPen − MidPen − PillPen',
    },
    tox_term_alert: {
      key: 'tox_term_alert',
      kind: 'calculated',
      label: 'Alert overshoot term',
      fromStep: 4,
      how: '5 × max(0, Cmax − Alert)',
    },
    tox_term_ceil: {
      key: 'tox_term_ceil',
      kind: 'calculated',
      label: 'Target-ceiling term',
      fromStep: 4,
      how: '0.8 × max(0, Cmax − TargetMax)',
    },
    cand_metric: {
      key: 'cand_metric',
      kind: 'calculated',
      label: 'Candidate metric',
      fromStep: 4,
      how: 'Evaluated candidate TTR, penalties, or score',
    },
    cand_cmax: {
      key: 'cand_cmax',
      kind: 'calculated',
      label: 'Candidate Cmax',
      fromStep: 3,
      how: 'Highest reading across this candidate’s scored window',
    },
    cand_cavg: {
      key: 'cand_cavg',
      kind: 'calculated',
      label: 'Candidate Cavg',
      fromStep: 3,
      how: 'Average reading across this candidate’s scored window',
    },
    cand_c_bed: {
      key: 'cand_c_bed',
      kind: 'calculated',
      label: 'Candidate Cbed',
      fromStep: 4,
      how: 'Simulated level closest to bedtime for this candidate',
    },
    cand_doses_per_day: {
      key: 'cand_doses_per_day',
      kind: 'calculated',
      label: 'Candidate doses/day',
      fromStep: 4,
      how: 'Number of daily doses in this candidate schedule',
    },
    cand_tablets_per_day: {
      key: 'cand_tablets_per_day',
      kind: 'calculated',
      label: 'Candidate tablets/day',
      fromStep: 4,
      how: 'Units per dose × doses/day for this candidate',
    },
    cand_tox_penalty: {
      key: 'cand_tox_penalty',
      kind: 'calculated',
      label: 'Candidate ToxPen',
      fromStep: 4,
      how: '5 × max(0, Cmax − Alert) + 0.8 × max(0, Cmax − TargetMax)',
    },
    cand_sleep_penalty: {
      key: 'cand_sleep_penalty',
      kind: 'calculated',
      label: 'Candidate SleepPen',
      fromStep: 4,
      how: '8 × max(0, Cbed − SleepCutoff)',
    },
    cand_mid_penalty: {
      key: 'cand_mid_penalty',
      kind: 'calculated',
      label: 'Candidate MidPen',
      fromStep: 4,
      how: '|Cavg − Mid| ÷ Mid × 10',
    },
    cand_pill_penalty: {
      key: 'cand_pill_penalty',
      kind: 'calculated',
      label: 'Candidate PillPen',
      fromStep: 4,
      how: '0.6 × tablets/day + 1.2 × doses/day',
    },
    cand_score: {
      key: 'cand_score',
      kind: 'calculated',
      label: 'Candidate Score',
      fromStep: 4,
      how: 'TTR − ToxPen − SleepPen − MidPen − PillPen',
    },

    // --- CALCULATED: Step 5 ---
    safety_margin: {
      key: 'safety_margin',
      kind: 'calculated',
      label: 'Safety margin',
      fromStep: 5,
      how: 'Alert ÷ Cmax',
    },
    headroom: {
      key: 'headroom',
      kind: 'calculated',
      label: 'Headroom',
      fromStep: 5,
      how: 'Alert − Cmax',
    },
    safety_status: {
      key: 'safety_status',
      kind: 'calculated',
      label: 'Status',
      fromStep: 5,
      how: 'Cmax compared to Target max & Alert level',
    },
  };

  // Dynamic per-dose entries for Step 2 and Step 5
  calc.scheduleClocks.forEach((slot, idx) => {
    registry[`dose_offset_${idx}`] = {
      key: `dose_offset_${idx}`,
      kind: 'constant',
      label: `Dose ${idx + 1} offset`,
      source: `Project design choice (+${slot.offsetHours} h after wake)`,
      evidence: 'assumption',
    };
    registry[`dose_clock_${idx}`] = {
      key: `dose_clock_${idx}`,
      kind: 'calculated',
      label: `Dose ${idx + 1} time`,
      fromStep: 5,
      how: `Wake time (INPUT) + ${slot.offsetHours} h offset (CONSTANT)`,
    };
  });

  calc.todayDosesAtPeak.forEach((dose, idx) => {
    registry[`dose_delta_t_${idx}`] = {
      key: `dose_delta_t_${idx}`,
      kind: 'calculated',
      label: `Dose ${dose.doseNumber} Δt`,
      fromStep: 2,
      how: `Peak time (${calc.peakEffectClock}) − Dose ${dose.doseNumber} (${dose.clockTime})`,
    };
    registry[`dose_contrib_${idx}`] = {
      key: `dose_contrib_${idx}`,
      kind: 'calculated',
      label: `Dose ${dose.doseNumber} level`,
      fromStep: 2,
      how: 'Single-dose Bateman level at Δt',
    };
  });

  return registry;
}
