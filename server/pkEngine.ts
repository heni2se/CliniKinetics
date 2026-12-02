import { DRUGS_DB, toPublicDrugMetadata, type DrugSpec } from './drugsDb.ts';
import type {
  CovariateConstant,
  ScheduleDoseItem,
  SimulationRequest,
  SimulationResponse,
  TimeSeriesPoint,
} from '../src/types/pk.ts';

export interface PatientParams {
  cl_lh: number;
  vd_l: number;
  ka: number;
}

function parseHhmmToHours(hhmm: string): number {
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return (h % 24) + (m % 60) / 60;
}

function formatHoursToClock(hoursFromMidnight: number): string {
  const totalMins = Math.round((((hoursFromMidnight % 24) + 24) % 24) * 60) % (24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  const period = hh < 12 ? 'AM' : 'PM';
  const hh12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${period}`;
}

export function computeIndividualPk(
  drug: DrugSpec,
  weightKg: number
): { params: PatientParams; constants: CovariateConstant[] } {
  const wClamped = Math.max(30.0, weightKg);
  const wRatio = wClamped / 70.0;
  let cl = drug.cl_tv_lh;
  if (drug.allometric_cl) {
    cl *= Math.pow(wRatio, 0.75);
  }

  const vd =
    drug.vd_per_kg_l !== undefined
      ? drug.vd_per_kg_l * wClamped
      : (drug.vd_tv_l ?? 500.0) * (drug.allometric_vd ? wRatio : 1.0);

  const params: PatientParams = {
    cl_lh: cl,
    vd_l: vd,
    ka: drug.ka,
  };

  const ke = cl / vd;
  const tHalf = Math.LN2 / ke;
  const isStimulant = drug.category === 'stimulant';
  const evidence = isStimulant ? 'assumption' : 'verified';

  const constants: CovariateConstant[] = [
    {
      symbol: 'CL/F',
      name: 'Apparent Oral Clearance',
      value: cl.toFixed(2),
      unit: 'L/h',
      note: drug.allometric_cl
        ? `Allometric 370 × (${wClamped.toFixed(1)}/70)^0.75 (modeling assumption)`
        : 'Fixed population clearance (Chávez Castillo 2024)',
      evidence_status: evidence,
    },
    {
      symbol: 'Vd/F',
      name: 'Apparent Volume of Distribution',
      value: vd.toFixed(1),
      unit: 'L',
      note:
        drug.vd_per_kg_l !== undefined
          ? `${drug.vd_per_kg_l} L/kg × ${wClamped.toFixed(1)} kg (Chávez Castillo 2024)`
          : `Linear weight-scaled 1330 × (${wClamped.toFixed(1)}/70) (modeling assumption)`,
      evidence_status: evidence,
    },
    {
      symbol: 'ke',
      name: 'Elimination Rate Constant',
      value: ke < 0.1 ? ke.toFixed(4) : ke.toFixed(3),
      unit: 'h^-1',
      note: 'CL / Vd',
      evidence_status: evidence,
    },
    {
      symbol: 't1/2',
      name: 'Terminal Elimination Half-Life',
      value: tHalf.toFixed(2),
      unit: 'h',
      note:
        drug.id === 'sertraline'
          ? 'ln(2) / ke; known limit: ~12.7 h at 60 kg vs 22–36 h seen clinically'
          : 'ln(2) / ke (modeling assumption)',
      evidence_status: evidence,
    },
    {
      symbol: 'ka',
      name: 'First-Order Absorption Rate',
      value: drug.ka.toFixed(3),
      unit: 'h^-1',
      note: isStimulant
        ? 'Oral depot absorption (modeling assumption)'
        : 'Fixed oral depot absorption (Chávez Castillo 2024)',
      evidence_status: evidence,
    },
  ];

  return { params, constants };
}

/**
 * Closed-form linear 1-compartment oral Bateman solution summed across all doses:
 * C(t) = sum_{td <= t} [ D * ka / (Vd * (ka - ke)) * (e^(-ke*(t-td)) - e^(-ka*(t-td))) * 1000 ]
 */
export function singleDoseConc(
  doseMg: number,
  dtHours: number,
  ka: number,
  ke: number,
  vdL: number
): number {
  if (dtHours < 0 || doseMg <= 0 || vdL <= 0) return 0;
  let mass = 0;
  if (Math.abs(ka - ke) < 1e-8) {
    mass = doseMg * ka * dtHours * Math.exp(-ke * dtHours);
  } else {
    mass =
      ((doseMg * ka) / (ka - ke)) *
      (Math.exp(-ke * dtHours) - Math.exp(-ka * dtHours));
  }
  return Math.max(0, (mass / vdL) * 1000.0);
}

export function solveClosedForm(
  _drug: DrugSpec,
  params: PatientParams,
  doseEvents: Array<[number, number]>,
  tGrid: number[]
): number[] {
  const ke = params.cl_lh / params.vd_l;
  return tGrid.map((t) => {
    let totalConc = 0;
    for (const [tDose, doseMg] of doseEvents) {
      if (t >= tDose) {
        totalConc += singleDoseConc(doseMg, t - tDose, params.ka, ke, params.vd_l);
      }
    }
    return totalConc;
  });
}

type DailySlot = [number, number, number, number]; // [offset_h, dose_mg, strength_mg, units]

function buildCandidateDoses(
  drug: DrugSpec,
  singleStrengthMg?: number
): Array<[number, number, number]> {
  const strengths =
    singleStrengthMg !== undefined ? [singleStrengthMg] : drug.available_strengths_mg;
  const multipliers = drug.allow_half_tablet
    ? [0.5, 1.0, 1.5, 2.0, 2.5, 3.0]
    : [1.0, 2.0];
  const map = new Map<number, [number, number, number]>();

  for (const s of strengths) {
    for (const m of multipliers) {
      if (!drug.allow_half_tablet && m !== Math.round(m)) continue;
      const total = Math.round(s * m * 100) / 100;
      const score = Math.abs(m - Math.round(m)) * 10.0 + m;
      const existing = map.get(total);
      if (!existing) {
        map.set(total, [total, s, m]);
      } else {
        const exScore = Math.abs(existing[2] - Math.round(existing[2])) * 10.0 + existing[2];
        if (score < exScore) {
          map.set(total, [total, s, m]);
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a[0] - b[0]);
}

function generateDoseEvents(drug: DrugSpec, slots: DailySlot[]): Array<[number, number]> {
  const nDays = Math.floor(drug.simulation_hours / 24);
  const events: Array<[number, number]> = [];
  for (let day = 0; day < nDays; day++) {
    for (const [offsetH, doseMg] of slots) {
      const tEv = day * 24 + offsetH;
      if (tEv < drug.simulation_hours) {
        events.push([tEv, doseMg]);
      }
    }
  }
  return events;
}

function makeGrid(maxH: number, dt: number): number[] {
  const arr: number[] = [];
  for (let t = 0; t <= maxH + 1e-9; t += dt) {
    arr.push(Math.round(t * 1000) / 1000);
  }
  return arr;
}

function getEvalBounds(
  drug: DrugSpec,
  awakeDuration: number
): { evalStartH: number; evalEndH: number } {
  const evalStartH = Math.max(0, drug.simulation_hours - 24.0);
  const evalEndH =
    drug.category === 'antidepressant' ? drug.simulation_hours : evalStartH + awakeDuration;
  return { evalStartH, evalEndH };
}

function evaluateRegimen(
  drug: DrugSpec,
  params: PatientParams,
  slots: DailySlot[],
  awakeDuration: number
) {
  const dt = drug.category === 'antidepressant' ? 0.5 : 0.25;
  const tGrid = makeGrid(drug.simulation_hours, dt);
  const events = generateDoseEvents(drug, slots);
  const concActive = solveClosedForm(drug, params, events, tGrid);

  const { evalStartH, evalEndH } = getEvalBounds(drug, awakeDuration);
  const evalC: number[] = [];
  let cBed: number | null = null;

  if (drug.category === 'antidepressant') {
    for (let i = 0; i < tGrid.length; i++) {
      if (tGrid[i] >= evalStartH - 1e-6) {
        evalC.push(concActive[i]);
      }
    }
  } else {
    let bestBedDiff = Infinity;
    for (let i = 0; i < tGrid.length; i++) {
      if (tGrid[i] >= evalStartH - 1e-6 && tGrid[i] <= evalEndH + 1e-6) {
        evalC.push(concActive[i]);
      }
      const diff = Math.abs(tGrid[i] - evalEndH);
      if (diff < bestBedDiff) {
        bestBedDiff = diff;
        cBed = concActive[i];
      }
    }
  }

  let inRangeCount = 0;
  let cmax = -Infinity;
  let cmin = Infinity;
  let sumC = 0;
  for (const c of evalC) {
    if (c >= drug.therapeutic_min_ng_ml && c <= drug.therapeutic_max_ng_ml) inRangeCount++;
    if (c > cmax) cmax = c;
    if (c < cmin) cmin = c;
    sumC += c;
  }

  const ttrPct = (inRangeCount / Math.max(1, evalC.length)) * 100.0;
  const cavg = sumC / Math.max(1, evalC.length);

  // Stacked ceiling penalty: 0.8x above therapeutic max + 5.0x additional above alert ceiling
  let toxPenalty = Math.max(0, cmax - drug.toxicity_threshold_ng_ml) * 5.0;
  if (cmax > drug.therapeutic_max_ng_ml) {
    toxPenalty += (cmax - drug.therapeutic_max_ng_ml) * 0.8;
  }

  let sleepPenalty = 0;
  if (cBed !== null && drug.sleep_cutoff_ng_ml !== null && cBed > drug.sleep_cutoff_ng_ml) {
    sleepPenalty = (cBed - drug.sleep_cutoff_ng_ml) * 8.0;
  }

  const midTarget = 0.5 * (drug.therapeutic_min_ng_ml + drug.therapeutic_max_ng_ml);
  const midPenalty = (Math.abs(cavg - midTarget) / midTarget) * 10.0;
  const totalUnits = slots.reduce((acc, s) => acc + s[3], 0);
  const pillPenalty = totalUnits * 0.6 + slots.length * 1.2;

  const objective = ttrPct - toxPenalty - sleepPenalty - midPenalty - pillPenalty;

  return { objective, ttrPct, cmax, cmin, cavg, cBed };
}

export function runSimulation(req: SimulationRequest): SimulationResponse {
  const drug = DRUGS_DB[req.drug_id];
  if (!drug) {
    throw new Error(`Unsupported drug_id: ${req.drug_id}`);
  }

  const weightKg = Math.max(30.0, Number(req.patient_weight_kg));
  const wakeH = parseHhmmToHours(req.wake_time);
  const bedH = parseHhmmToHours(req.bed_time);
  let awakeDuration = (((bedH - wakeH) % 24) + 24) % 24;
  if (awakeDuration < 6.0) awakeDuration = 15.0;

  const { params, constants } = computeIndividualPk(drug, weightKg);
  const ke = params.cl_lh / params.vd_l;
  const tHalf = Math.LN2 / ke;

  const midTarget = 0.5 * (drug.therapeutic_min_ng_ml + drug.therapeutic_max_ng_ml);
  const tau = drug.category === 'antidepressant' ? 24.0 : Math.max(8.0, awakeDuration - 3.0);
  const analyticalDose = (midTarget / 1000.0) * params.cl_lh * tau;

  let selectedStrength = Number(req.selected_strength_mg);
  if (!drug.available_strengths_mg.includes(selectedStrength)) {
    selectedStrength = drug.default_strength_mg;
  }

  let bestSlots: DailySlot[] = [];
  let bestEval: ReturnType<typeof evaluateRegimen> | null = null;
  const isAuto = req.optimization_mode === 'auto_calculate_optimal_dose';

  if (drug.id === 'methylphenidate_ir') {
    const maxSingle = drug.max_single_dose_mg ?? 20.0;
    const singleDoses = isAuto
      ? buildCandidateDoses(drug).filter((c) => c[0] <= maxSingle)
      : ([[selectedStrength, selectedStrength, 1.0]] as Array<[number, number, number]>);

    const schedules: DailySlot[][] = [];
    for (const [d, s, u] of singleDoses) {
      const candidateSet: DailySlot[][] = [[[0.0, d, s, u]]];
      if (awakeDuration >= 9.0) {
        candidateSet.push([
          [0.0, d, s, u],
          [4.5, d, s, u],
        ]);
      }
      if (awakeDuration >= 13.0) {
        candidateSet.push([
          [0.0, d, s, u],
          [4.0, d, s, u],
          [8.0, d, s, u],
        ]);
      }
      for (const cand of candidateSet) {
        const dailyTotal = cand.reduce((acc, item) => acc + item[1], 0);
        if (!isAuto || dailyTotal <= drug.max_daily_dose_mg + 1e-6) {
          schedules.push(cand);
        }
      }
    }

    for (const sched of schedules) {
      const res = evaluateRegimen(drug, params, sched, awakeDuration);
      if (!bestEval || res.objective > bestEval.objective) {
        bestEval = res;
        bestSlots = sched;
      }
    }
  } else {
    const singleCands = isAuto
      ? buildCandidateDoses(drug).filter((c) => c[0] <= drug.max_daily_dose_mg + 1e-6)
      : ([[selectedStrength, selectedStrength, 1.0]] as Array<[number, number, number]>);

    for (const [totalDose, strengthMg, units] of singleCands) {
      const sched: DailySlot[] = [[0.0, totalDose, strengthMg, units]];
      const res = evaluateRegimen(drug, params, sched, awakeDuration);
      if (!bestEval || res.objective > bestEval.objective) {
        bestEval = res;
        bestSlots = sched;
      }
    }
  }

  const dt = drug.category === 'antidepressant' ? 0.5 : 0.25;
  const tGrid = makeGrid(drug.simulation_hours, dt);
  const events = generateDoseEvents(drug, bestSlots);
  const concActive = solveClosedForm(drug, params, events, tGrid);
  const { evalStartH, evalEndH } = getEvalBounds(drug, awakeDuration);

  const evalC: number[] = [];
  const evalT: number[] = [];
  for (let i = 0; i < tGrid.length; i++) {
    const inEval =
      drug.category === 'antidepressant'
        ? tGrid[i] >= evalStartH - 1e-6
        : tGrid[i] >= evalStartH - 1e-6 && tGrid[i] <= evalEndH + 1e-6;
    if (inEval) {
      evalC.push(concActive[i]);
      evalT.push(tGrid[i]);
    }
  }

  let tmaxIdx = 0;
  for (let i = 1; i < evalC.length; i++) {
    if (evalC[i] > evalC[tmaxIdx]) tmaxIdx = i;
  }
  const tmaxRel = evalT[tmaxIdx] - evalT[0];
  const peakEffectClock = formatHoursToClock(wakeH + tmaxRel);

  let bedConc: number | null = null;
  let sleepOk: boolean | null = null;
  if (drug.sleep_cutoff_ng_ml !== null) {
    let bestDiff = Infinity;
    let bedIdx = 0;
    for (let i = 0; i < tGrid.length; i++) {
      const diff = Math.abs(tGrid[i] - evalEndH);
      if (diff < bestDiff) {
        bestDiff = diff;
        bedIdx = i;
      }
    }
    bedConc = concActive[bedIdx];
    sleepOk = bedConc <= drug.sleep_cutoff_ng_ml;
  }

  const scheduleItems: ScheduleDoseItem[] = bestSlots.map(
    ([offsetH, doseMg, strengthMg, units], idx) => {
      const clockStr = formatHoursToClock(wakeH + offsetH);
      const nextOffset = idx + 1 < bestSlots.length ? bestSlots[idx + 1][0] : awakeDuration;

      let localCmax = 0;
      let localTmaxClock = peakEffectClock;
      let found = false;
      for (let i = 0; i < tGrid.length; i++) {
        if (tGrid[i] >= evalStartH + offsetH && tGrid[i] <= evalStartH + nextOffset + 2.0) {
          if (!found || concActive[i] > localCmax) {
            localCmax = concActive[i];
            localTmaxClock = formatHoursToClock(wakeH + (tGrid[i] - evalStartH));
            found = true;
          }
        }
      }
      if (!found) localCmax = Math.max(...evalC);

      return {
        clock_time: clockStr,
        offset_hours_from_wake: Math.round(offsetH * 100) / 100,
        dose_mg: Math.round(doseMg * 100) / 100,
        strength_mg: strengthMg,
        unit_count: units,
        unit_label: drug.unit_label,
        instruction: `Take ${units} × ${strengthMg} mg ${drug.unit_label} (${doseMg} mg)`,
        predicted_tmax_clock: localTmaxClock,
        predicted_cmax_ng_ml: Math.round(localCmax * 100) / 100,
        coverage_window:
          drug.category === 'antidepressant'
            ? '24h steady-state maintenance'
            : `${clockStr} to ${formatHoursToClock(wakeH + nextOffset)}`,
      };
    }
  );

  const totalDaily = Math.round(bestSlots.reduce((a, b) => a + b[1], 0) * 100) / 100;
  const maxEvalC = Math.max(...evalC);
  const minEvalC = Math.min(...evalC);
  const avgEvalC = evalC.reduce((a, b) => a + b, 0) / Math.max(1, evalC.length);

  const safeCmax = Math.max(0.01, maxEvalC);
  const safetyMarginRatio = Math.round((drug.toxicity_threshold_ng_ml / safeCmax) * 100) / 100;
  const headroomNgMl = Math.round((drug.toxicity_threshold_ng_ml - maxEvalC) * 100) / 100;
  const toxStatus =
    maxEvalC >= drug.toxicity_threshold_ng_ml
      ? 'toxic_risk'
      : maxEvalC > drug.therapeutic_max_ng_ml
        ? 'elevated'
        : 'safe';

  const warnings: string[] = [];
  if (
    drug.nonlinearity_threshold_mg !== undefined &&
    bestSlots.some((s) => s[1] < drug.nonlinearity_threshold_mg!)
  ) {
    const minSingleDose = Math.min(...bestSlots.map((s) => s[1]));
    warnings.push(
      `Sub-Proportional Bioavailability Note: Single oral dose (${minSingleDose} mg) is below ${drug.nonlinearity_threshold_mg} mg; Alhadab & Brundage (2020, PMID 32430638) reported sub-proportional bioavailability after single oral doses < 50 mg (PK is linear >= 50 mg).`
    );
  }
  if (maxEvalC >= drug.toxicity_threshold_ng_ml) {
    warnings.push(
      `Supratherapeutic ${drug.alert_level_label} Notice: Predicted peak Cmax (${maxEvalC.toFixed(2)} ng/mL) reaches or exceeds the ${drug.toxicity_threshold_ng_ml} ng/mL threshold.`
    );
  }
  if (sleepOk === false && bedConc !== null && drug.sleep_cutoff_ng_ml !== null) {
    warnings.push(
      `Evening Sleep Timing Notice: Predicted concentration at bedtime (${bedConc.toFixed(2)} ng/mL) exceeds the ${drug.sleep_cutoff_ng_ml} ng/mL modeling-assumption sleep cutoff.`
    );
  }

  const timeSeries: TimeSeriesPoint[] = tGrid.map((tVal, i) => ({
    time_h: Math.round(tVal * 100) / 100,
    clock_time: formatHoursToClock(wakeH + tVal),
    day_index: Math.floor(tVal / 24.0) + 1,
    concentration_ng_ml: Math.round(concActive[i] * 1000) / 1000,
  }));

  const regimenLabel = scheduleItems
    .map((item) => `${item.unit_count} × ${item.strength_mg} mg @ ${item.clock_time}`)
    .join(' + ');

  return {
    drug: toPublicDrugMetadata(drug),
    request: {
      drug_id: req.drug_id,
      selected_strength_mg: selectedStrength,
      patient_weight_kg: weightKg,
      wake_time: req.wake_time,
      bed_time: req.bed_time,
      optimization_mode: req.optimization_mode,
    },
    regimen: {
      total_daily_dose_mg: totalDaily,
      doses_per_day: bestSlots.length,
      regimen_label: regimenLabel,
      optimization_rationale:
        req.optimization_mode === 'auto_calculate_optimal_dose'
          ? `Discrete scored-tablet (0.5×) optimization (${drug.dose_cap_note}) achieved ${(bestEval?.ttrPct ?? 0).toFixed(1)}% Time in Target Range.`
          : `Simulated user-selected ${selectedStrength} mg strength (${(bestEval?.ttrPct ?? 0).toFixed(1)}% Time in Target Range).`,
    },
    metrics: {
      cmax_ng_ml: Math.round(maxEvalC * 100) / 100,
      cmin_ng_ml: Math.round(minEvalC * 100) / 100,
      css_avg_ng_ml: Math.round(avgEvalC * 100) / 100,
      ttr_pct: roundOne(bestEval?.ttrPct ?? 0),
      tmax_hours: Math.round(tmaxRel * 100) / 100,
      peak_effect_clock: peakEffectClock,
      half_life_hours: Math.round(tHalf * 100) / 100,
      bedtime_concentration_ng_ml: bedConc !== null ? Math.round(bedConc * 100) / 100 : null,
      sleep_cutoff_met: sleepOk,
      analytical_target_dose_mg: Math.round(analyticalDose * 10) / 10,
    },
    toxicity_analysis: {
      status: toxStatus,
      predicted_cmax_ng_ml: Math.round(maxEvalC * 100) / 100,
      therapeutic_max_ng_ml: drug.therapeutic_max_ng_ml,
      toxicity_threshold_ng_ml: drug.toxicity_threshold_ng_ml,
      alert_level_label: drug.alert_level_label,
      safety_margin_ratio: safetyMarginRatio,
      headroom_ng_ml: headroomNgMl,
      risk_summary: drug.toxicity_risk_note,
    },
    schedule: scheduleItems,
    warnings,
    active_constants: constants,
    time_series: timeSeries,
  };
}

function roundOne(val: number): number {
  return Math.round(val * 10) / 10;
}
