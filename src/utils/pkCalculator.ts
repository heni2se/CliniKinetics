import type { DrugMetadata, SimulationResponse } from '../types/pk';

export interface CalculatorDoseContribution {
  doseNumber: number;
  dayIndex: number;
  clockTime: string;
  tDoseHours: number;
  hoursSinceDose: number;
  doseMg: number;
  contributionNgMl: number;
}

export interface CandidateScoreRow {
  label: string;
  dosePerTimeMg: number;
  strengthMg: number;
  units: number;
  dosesPerDay: number;
  totalDailyMg: number;
  ttrPct: number;
  toxPenalty: number;
  sleepPenalty: number;
  midPenalty: number;
  pillPenalty: number;
  objective: number;
  cmax: number;
  cavg: number;
  midTarget: number;
  totalUnits: number;
  alertNgMl: number;
  targetMaxNgMl: number;
  sleepCutoffNgMl: number | null;
  cBed: number | null;
  isWinner: boolean;
}

export interface StepByStepResult {
  // Step 1: Inputs & Body numbers
  weightKg: number;
  dosePerTimeMg: number;
  dosesPerDay: number;
  wakeTime: string;
  bedTime: string;
  awakeHours: number;
  offsetsFromWake: number[];
  clLh: number;
  vdL: number;
  ka: number;
  ke: number;
  tHalfHours: number;
  // Step 2: Level at one moment (single dose at tpeak + all doses at day peak)
  tPeakSingleHours: number;
  aGutMg: number;
  aCMg: number;
  cSingleNgMl: number;
  tPeakDayAbsHours: number;
  peakEffectClock: string;
  todayDosesAtPeak: CalculatorDoseContribution[];
  earlierDoses: CalculatorDoseContribution[];
  earlierDoseCount: number;
  earlierDoseSumNgMl: number;
  totalConcAtDayPeakNgMl: number;
  // Step 3: Reading the day
  evalStartHours: number;
  evalEndHours: number;
  windowHours: number;
  gridStepHours: number;
  totalGridPoints: number;
  inRangePoints: number;
  sumEvalC: number;
  ttrPct: number;
  cmaxNgMl: number;
  cminNgMl: number;
  cavgNgMl: number;
  cBedNgMl: number | null;
  // Step 4: Scoring the options
  winnerOption: CandidateScoreRow;
  topCandidates: CandidateScoreRow[];
  // Step 5: Safety & Schedule
  safetyMarginRatio: number;
  headroomNgMl: number;
  safetyStatus: 'safe' | 'elevated' | 'toxic_risk';
  scheduleClocks: Array<{
    clockTime: string;
    offsetHours: number;
    doseMg: number;
  }>;
  sleepCutoffMet: boolean | null;
}

export function parseHhmmToHours(hhmm: string): number {
  const [hStr, mStr] = hhmm.trim().split(':');
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  return (h % 24) + (m % 60) / 60;
}

export function formatHoursToClock(hoursFromMidnight: number): string {
  const totalMins = Math.round((((hoursFromMidnight % 24) + 24) % 24) * 60) % (24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  const period = hh < 12 ? 'AM' : 'PM';
  const hh12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${period}`;
}

export function formatKeValue(ke: number): string {
  return ke < 0.1 ? ke.toFixed(4) : ke.toFixed(3);
}

export function singleDoseConc(
  doseMg: number,
  dtHours: number,
  ka: number,
  ke: number,
  vdL: number
): number {
  if (!Number.isFinite(dtHours) || dtHours < 0 || doseMg <= 0 || vdL <= 0) return 0;
  let mass = 0;
  if (Math.abs(ka - ke) < 1e-8) {
    mass = doseMg * ka * dtHours * Math.exp(-ke * dtHours);
  } else {
    mass = ((doseMg * ka) / (ka - ke)) * (Math.exp(-ke * dtHours) - Math.exp(-ka * dtHours));
  }
  return Math.max(0, (mass / vdL) * 1000.0);
}

function makeGrid(maxH: number, dt: number): number[] {
  const arr: number[] = [];
  for (let t = 0; t <= maxH + 1e-9; t += dt) {
    arr.push(Math.round(t * 1000) / 1000);
  }
  return arr;
}

function buildCandidateDoses(drug: DrugMetadata): Array<[number, number, number]> {
  const multipliers = drug.allow_half_tablet ? [0.5, 1.0, 1.5, 2.0, 2.5, 3.0] : [1.0, 2.0];
  const map = new Map<number, [number, number, number]>();

  for (const s of drug.available_strengths_mg) {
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

function evaluateCandidate(
  drug: DrugMetadata,
  vdL: number,
  ka: number,
  ke: number,
  tGrid: number[],
  awakeDuration: number,
  wakeH: number,
  slots: Array<[number, number, number, number]>
) {
  const nDays = Math.floor(drug.simulation_hours / 24);
  const events: Array<[number, number]> = [];
  for (let day = 0; day < nDays; day++) {
    for (const [offsetH, doseMg] of slots) {
      const tEv = day * 24 + offsetH;
      if (tEv < drug.simulation_hours) events.push([tEv, doseMg]);
    }
  }

  const conc = tGrid.map((t) => {
    let total = 0;
    for (const [td, d] of events) {
      if (t >= td) total += singleDoseConc(d, t - td, ka, ke, vdL);
    }
    return total;
  });

  const evalStartH = Math.max(0, drug.simulation_hours - 24.0);
  const evalEndH =
    drug.category === 'antidepressant' ? drug.simulation_hours : evalStartH + awakeDuration;

  const evalC: number[] = [];
  const evalT: number[] = [];
  let cBed: number | null = null;

  if (drug.category === 'antidepressant') {
    for (let i = 0; i < tGrid.length; i++) {
      if (tGrid[i] >= evalStartH - 1e-6) {
        evalC.push(conc[i]);
        evalT.push(tGrid[i]);
      }
    }
  } else {
    let bestDiff = Infinity;
    for (let i = 0; i < tGrid.length; i++) {
      if (tGrid[i] >= evalStartH - 1e-6 && tGrid[i] <= evalEndH + 1e-6) {
        evalC.push(conc[i]);
        evalT.push(tGrid[i]);
      }
      const diff = Math.abs(tGrid[i] - evalEndH);
      if (diff < bestDiff) {
        bestDiff = diff;
        cBed = conc[i];
      }
    }
  }

  let inRange = 0;
  let cmax = -Infinity;
  let cmin = Infinity;
  let sumC = 0;
  let tmaxIdx = 0;

  for (let i = 0; i < evalC.length; i++) {
    const c = evalC[i];
    if (c >= drug.therapeutic_min_ng_ml && c <= drug.therapeutic_max_ng_ml) inRange++;
    if (c > cmax) {
      cmax = c;
      tmaxIdx = i;
    }
    if (c < cmin) cmin = c;
    sumC += c;
  }

  const ttrPct = (inRange / Math.max(1, evalC.length)) * 100.0;
  const cavg = sumC / Math.max(1, evalC.length);
  const tPeakDayAbsH = evalT[tmaxIdx] ?? evalStartH;
  const tmaxRel = tPeakDayAbsH - (evalT[0] ?? evalStartH);
  const peakEffectClock = formatHoursToClock(wakeH + tmaxRel);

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

  const dosePerTimeMg = slots[0]?.[1] ?? 0;
  const strengthMg = slots[0]?.[2] ?? dosePerTimeMg;
  const units = slots[0]?.[3] ?? 1;
  const totalDailyMg = Math.round(slots.reduce((acc, s) => acc + s[1], 0) * 100) / 100;

  return {
    row: {
      label:
        strengthMg > 0 && Math.abs(units * strengthMg - dosePerTimeMg) < 1e-6
          ? `${units} × ${strengthMg} mg, ${slots.length}×/day (${totalDailyMg} mg)`
          : `${dosePerTimeMg} mg, ${slots.length}×/day (${totalDailyMg} mg)`,
      dosePerTimeMg,
      strengthMg,
      units,
      dosesPerDay: slots.length,
      totalDailyMg,
      ttrPct,
      toxPenalty,
      sleepPenalty,
      midPenalty,
      pillPenalty,
      objective,
      cmax,
      cavg,
      midTarget,
      totalUnits,
      alertNgMl: drug.toxicity_threshold_ng_ml,
      targetMaxNgMl: drug.therapeutic_max_ng_ml,
      sleepCutoffNgMl: drug.sleep_cutoff_ng_ml,
      cBed,
      isWinner: false as boolean,
    } satisfies CandidateScoreRow,
    evalStartH,
    evalEndH,
    totalGridPoints: evalC.length,
    inRangePoints: inRange,
    sumEvalC: sumC,
    cmax,
    cmin,
    cavg,
    cBed,
    tPeakDayAbsH,
    peakEffectClock,
    events,
  };
}

export function computeStepByStep(data: SimulationResponse): StepByStepResult {
  const { drug, request, schedule, regimen, metrics } = data;
  const weightKg = Math.max(30.0, Number(request.patient_weight_kg));

  const dosePerTimeMg = schedule[0]?.dose_mg ?? request.selected_strength_mg;
  const dosesPerDay = regimen.doses_per_day || Math.max(1, schedule.length);

  const wakeH = parseHhmmToHours(request.wake_time);
  const bedH = parseHhmmToHours(request.bed_time);
  let awakeHours = (((bedH - wakeH) % 24) + 24) % 24;
  if (awakeHours < 6) awakeHours = 15;

  // Step 1: Body numbers
  const pk = drug.pk_constants;
  const wRatio = weightKg / 70.0;
  let clLh = pk.cl_tv_lh;
  if (pk.allometric_cl) {
    clLh *= Math.pow(wRatio, 0.75);
  }
  const vdL =
    pk.vd_per_kg_l !== undefined
      ? pk.vd_per_kg_l * weightKg
      : (pk.vd_tv_l ?? 500.0) * (pk.allometric_vd ? wRatio : 1.0);
  const ka = pk.ka;
  const ke = clLh / vdL;
  const tHalfHours = Math.LN2 / ke;

  // Step 2 (part 1): Single dose evaluated strictly at single-dose peak time t_peak
  const tPeakSingleHours =
    Math.abs(ka - ke) < 1e-8 ? 1 / ka : Math.log(ka / ke) / (ka - ke);
  const aGutMg = dosePerTimeMg * Math.exp(-ka * tPeakSingleHours);
  const cSingleNgMl = singleDoseConc(dosePerTimeMg, tPeakSingleHours, ka, ke, vdL);
  const aCMg = (cSingleNgMl * vdL) / 1000.0;

  // Active regimen slots straight from simulation schedule
  const activeSlots: Array<[number, number, number, number]> =
    schedule.length > 0
      ? schedule.map((s) => [s.offset_hours_from_wake, s.dose_mg, s.strength_mg, s.unit_count])
      : [[0, dosePerTimeMg, request.selected_strength_mg, 1]];

  const offsetsFromWake = activeSlots.map((s) => s[0]);

  const dt = drug.category === 'antidepressant' ? 0.5 : 0.25;
  const tGrid = makeGrid(drug.simulation_hours, dt);
  const activeEval = evaluateCandidate(
    drug,
    vdL,
    ka,
    ke,
    tGrid,
    awakeHours,
    wakeH,
    activeSlots
  );

  // Step 2 (part 2): Superposition of all doses at the day's highest level (Peak Effect Window)
  const evalStartHours = activeEval.evalStartH;
  const tPeakDayAbsHours = activeEval.tPeakDayAbsH;
  const peakEffectClock = metrics.peak_effect_clock || activeEval.peakEffectClock;

  const contributionsAtPeak = activeEval.events
    .filter(([tDose]) => tDose <= tPeakDayAbsHours + 1e-9)
    .map(([tDose, dmg]) => {
      const hoursSince = Math.max(0, tPeakDayAbsHours - tDose);
      return {
        dayIndex: Math.floor(tDose / 24) + 1,
        clockTime: formatHoursToClock(wakeH + tDose),
        tDoseHours: tDose,
        hoursSinceDose: hoursSince,
        doseMg: dmg,
        contributionNgMl: singleDoseConc(dmg, hoursSince, ka, ke, vdL),
      };
    });

  const todayDosesAtPeak: CalculatorDoseContribution[] = contributionsAtPeak
    .filter((item) => item.tDoseHours >= evalStartHours - 1e-6)
    .sort((a, b) => a.tDoseHours - b.tDoseHours)
    .map((item, idx) => ({
      ...item,
      doseNumber: idx + 1,
    }));

  const earlierDoses: CalculatorDoseContribution[] = contributionsAtPeak
    .filter((item) => item.tDoseHours < evalStartHours - 1e-6)
    .sort((a, b) => a.tDoseHours - b.tDoseHours)
    .map((item, idx) => ({
      ...item,
      doseNumber: idx + 1,
    }));
  const earlierDoseSumNgMl = earlierDoses.reduce((acc, item) => acc + item.contributionNgMl, 0);
  const totalConcAtDayPeakNgMl =
    todayDosesAtPeak.reduce((acc, item) => acc + item.contributionNgMl, 0) + earlierDoseSumNgMl;

  // Step 4: Top 3 candidate regimens
  const isAuto = request.optimization_mode === 'auto_calculate_optimal_dose';
  const candidateSchedules: Array<Array<[number, number, number, number]>> = [];

  if (drug.id === 'methylphenidate_ir') {
    const maxSingle = pk.max_single_dose_mg ?? 20.0;
    const singleDoses = isAuto
      ? buildCandidateDoses(drug).filter((c) => c[0] <= maxSingle)
      : ([[request.selected_strength_mg, request.selected_strength_mg, 1.0]] as Array<
          [number, number, number]
        >);
    for (const [d, s, u] of singleDoses) {
      const candSet: Array<Array<[number, number, number, number]>> = [[[0.0, d, s, u]]];
      if (awakeHours >= 9.0) {
        candSet.push([
          [0.0, d, s, u],
          [4.5, d, s, u],
        ]);
      }
      if (awakeHours >= 13.0) {
        candSet.push([
          [0.0, d, s, u],
          [4.0, d, s, u],
          [8.0, d, s, u],
        ]);
      }
      for (const cand of candSet) {
        const dailyTotal = cand.reduce((acc, item) => acc + item[1], 0);
        if (!isAuto || dailyTotal <= pk.max_daily_dose_mg + 1e-6) {
          candidateSchedules.push(cand);
        }
      }
    }
  } else {
    const singleCands = isAuto
      ? buildCandidateDoses(drug).filter((c) => c[0] <= pk.max_daily_dose_mg + 1e-6)
      : ([[request.selected_strength_mg, request.selected_strength_mg, 1.0]] as Array<
          [number, number, number]
        >);
    for (const [totalDose, strengthMg, units] of singleCands) {
      candidateSchedules.push([[0.0, totalDose, strengthMg, units]]);
    }
  }

  const evaluatedCandidates = candidateSchedules.map(
    (sched) => evaluateCandidate(drug, vdL, ka, ke, tGrid, awakeHours, wakeH, sched).row
  );
  evaluatedCandidates.sort((a, b) => b.objective - a.objective);
  if (evaluatedCandidates.length > 0) {
    evaluatedCandidates[0] = { ...evaluatedCandidates[0], isWinner: true };
  }
  const topCandidates = evaluatedCandidates.slice(0, 3);
  const winnerOption = topCandidates[0] ?? activeEval.row;

  // Step 5: Safety & Schedule
  const safeCmax = Math.max(0.01, activeEval.cmax);
  const safetyMarginRatio = drug.toxicity_threshold_ng_ml / safeCmax;
  const headroomNgMl = drug.toxicity_threshold_ng_ml - activeEval.cmax;
  const safetyStatus: 'safe' | 'elevated' | 'toxic_risk' =
    activeEval.cmax >= drug.toxicity_threshold_ng_ml
      ? 'toxic_risk'
      : activeEval.cmax > drug.therapeutic_max_ng_ml
        ? 'elevated'
        : 'safe';

  const scheduleClocks = activeSlots.map(([off, dmg]) => ({
    clockTime: formatHoursToClock(wakeH + off),
    offsetHours: off,
    doseMg: dmg,
  }));

  const sleepCutoffMet =
    activeEval.cBed !== null && drug.sleep_cutoff_ng_ml !== null
      ? activeEval.cBed <= drug.sleep_cutoff_ng_ml
      : null;

  return {
    weightKg,
    dosePerTimeMg,
    dosesPerDay,
    wakeTime: request.wake_time,
    bedTime: request.bed_time,
    awakeHours,
    offsetsFromWake,
    clLh,
    vdL,
    ka,
    ke,
    tHalfHours,
    tPeakSingleHours,
    aGutMg,
    aCMg,
    cSingleNgMl,
    tPeakDayAbsHours,
    peakEffectClock,
    todayDosesAtPeak,
    earlierDoses,
    earlierDoseCount: earlierDoses.length,
    earlierDoseSumNgMl,
    totalConcAtDayPeakNgMl,
    evalStartHours,
    evalEndHours: activeEval.evalEndH,
    windowHours: Math.round((activeEval.evalEndH - evalStartHours) * 1000) / 1000,
    gridStepHours: dt,
    totalGridPoints: activeEval.totalGridPoints,
    inRangePoints: activeEval.inRangePoints,
    sumEvalC: activeEval.sumEvalC,
    ttrPct: activeEval.row.ttrPct,
    cmaxNgMl: activeEval.cmax,
    cminNgMl: activeEval.cmin,
    cavgNgMl: activeEval.cavg,
    cBedNgMl: activeEval.cBed,
    winnerOption,
    topCandidates,
    safetyMarginRatio,
    headroomNgMl,
    safetyStatus,
    scheduleClocks,
    sleepCutoffMet,
  };
}
