import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DRUGS_DB } from '../server/drugsDb.ts';
import { computeIndividualPk, runSimulation, singleDoseConc, solveClosedForm } from '../server/pkEngine.ts';
import type { SimulationRequest } from '../src/types/pk.ts';

console.log('=== 1. Closed-Form Scope & Single-Dose Tank Acceptance Checks ===');
assert.deepEqual(Object.keys(DRUGS_DB).sort(), ['methylphenidate_ir', 'sertraline']);

// Section 11: Body numbers at 60 kg
const mph60 = computeIndividualPk(DRUGS_DB.methylphenidate_ir, 60);
const mph60Ke = mph60.params.cl_lh / mph60.params.vd_l;
const mph60THalf = Math.LN2 / mph60Ke;
assert(Math.abs(mph60.params.cl_lh - 329.6) < 0.1, `MPH 60kg CL=${mph60.params.cl_lh}`);
assert(Math.abs(mph60.params.vd_l - 1140) < 0.1, `MPH 60kg Vd=${mph60.params.vd_l}`);
assert(Math.abs(mph60Ke - 0.289) < 0.001, `MPH 60kg ke=${mph60Ke}`);
assert(Math.abs(mph60THalf - 2.4) < 0.01, `MPH 60kg t1/2=${mph60THalf}`);

const sert60 = computeIndividualPk(DRUGS_DB.sertraline, 60);
const sert60Ke = sert60.params.cl_lh / sert60.params.vd_l;
const sert60THalf = Math.LN2 / sert60Ke;
assert(Math.abs(sert60.params.cl_lh - 66) < 1e-6);
assert(Math.abs(sert60.params.vd_l - 1212) < 1e-6);
assert(Math.abs(sert60Ke - 0.0545) < 0.0001, `Sert 60kg ke=${sert60Ke}`);
assert(Math.abs(sert60THalf - 12.7) < 0.1, `Sert 60kg t1/2=${sert60THalf}`);
console.log('  PASS 60 kg body parameters verified for both Sertraline and Methylphenidate IR');

// Section 11: MPH IR, 60 kg, single 12.5 mg dose, t = 1 h
const dSingle = 12.5;
const tTest = 1.0;
const aGut = dSingle * Math.exp(-mph60.params.ka * tTest);
const cSingle = singleDoseConc(dSingle, tTest, mph60.params.ka, mph60Ke, mph60.params.vd_l);
const aC = (cSingle * mph60.params.vd_l) / 1000.0;
const dAcDt = mph60.params.ka * aGut - mph60Ke * aC;
const tPeakSingle = Math.log(mph60.params.ka / mph60Ke) / (mph60.params.ka - mph60Ke);
assert(Math.abs(aGut - 2.79) < 0.01, `A_gut=${aGut}`);
assert(Math.abs(aC - 8.14) < 0.01, `A_c=${aC}`);
assert(Math.abs(cSingle - 7.14) < 0.01, `C=${cSingle}`);
assert(Math.abs(dAcDt - 1.83) < 0.01, `dA_c/dt=${dAcDt}`);
assert(Math.abs(tPeakSingle - 1.36) < 0.01, `t_peak=${tPeakSingle}`);
console.log(
  `  PASS MPH IR 60kg 12.5mg @ t=1h: Agut=${aGut.toFixed(2)}mg, Ac=${aC.toFixed(2)}mg, C=${cSingle.toFixed(2)}ng/mL, dAc/dt=+${dAcDt.toFixed(2)}mg/h, tpeak=${tPeakSingle.toFixed(2)}h`
);

console.log('\n=== 2. Section 8 Exact Output Checks (60 kg, wake 07:00, bed 23:00) ===');
const mphExpected = runSimulation({
  drug_id: 'methylphenidate_ir',
  selected_strength_mg: 10,
  patient_weight_kg: 60,
  wake_time: '07:00',
  bed_time: '23:00',
  optimization_mode: 'auto_calculate_optimal_dose',
});
assert.equal(mphExpected.regimen.doses_per_day, 3);
assert.equal(mphExpected.schedule[0].unit_count, 2.5);
assert.equal(mphExpected.schedule[0].strength_mg, 5);
assert.equal(mphExpected.regimen.total_daily_dose_mg, 37.5);
assert.equal(mphExpected.metrics.cmax_ng_ml, 11.36);
assert.equal(mphExpected.metrics.ttr_pct, 41.5);
assert.equal(mphExpected.toxicity_analysis.safety_margin_ratio, 2.64);
assert.equal(mphExpected.metrics.peak_effect_clock, '04:00 PM');
assert.equal(mphExpected.metrics.bedtime_concentration_ng_ml, 1.9);
console.log(
  `  PASS MPH IR 60kg: ${mphExpected.schedule[0].unit_count} × ${mphExpected.schedule[0].strength_mg} mg (${mphExpected.regimen.doses_per_day}x/day = ${mphExpected.regimen.total_daily_dose_mg} mg), Cmax=${mphExpected.metrics.cmax_ng_ml}, TTR=${mphExpected.metrics.ttr_pct}%, margin=${mphExpected.toxicity_analysis.safety_margin_ratio}x, peak=${mphExpected.metrics.peak_effect_clock}, bed=${mphExpected.metrics.bedtime_concentration_ng_ml}`
);

const sertExpected = runSimulation({
  drug_id: 'sertraline',
  selected_strength_mg: 50,
  patient_weight_kg: 60,
  wake_time: '07:00',
  bed_time: '23:00',
  optimization_mode: 'auto_calculate_optimal_dose',
});
assert.equal(sertExpected.regimen.doses_per_day, 1);
assert.equal(sertExpected.schedule[0].unit_count, 2.5);
assert.equal(sertExpected.schedule[0].strength_mg, 50);
assert.equal(sertExpected.regimen.total_daily_dose_mg, 125);
assert.equal(sertExpected.metrics.cmax_ng_ml, 119.79);
assert.equal(sertExpected.metrics.ttr_pct, 100);
assert.equal(sertExpected.toxicity_analysis.safety_margin_ratio, 2.5);
assert.equal(sertExpected.metrics.peak_effect_clock, '10:00 AM');
console.log(
  `  PASS Sertraline 60kg: ${sertExpected.schedule[0].unit_count} × ${sertExpected.schedule[0].strength_mg} mg (${sertExpected.regimen.doses_per_day}x/day = ${sertExpected.regimen.total_daily_dose_mg} mg), Cmax=${sertExpected.metrics.cmax_ng_ml}, TTR=${sertExpected.metrics.ttr_pct}%, margin=${sertExpected.toxicity_analysis.safety_margin_ratio}x, peak=${sertExpected.metrics.peak_effect_clock}`
);

console.log('\n=== 3. Steady-State Mass-Balance, Weight Clamp & Dose Caps ===');
// Steady-state Day-14 AUC0-24 vs Dose / CL for Sertraline
const sert50 = runSimulation({
  drug_id: 'sertraline',
  selected_strength_mg: 50,
  patient_weight_kg: 70,
  wake_time: '07:30',
  bed_time: '22:30',
  optimization_mode: 'simulate_selected_strength',
});
const sertTheoryCss = ((50 / (66 * 24)) * 1000);
const relCssErr = Math.abs(sert50.metrics.css_avg_ng_ml - sertTheoryCss) / sertTheoryCss;
assert(relCssErr < 0.02, `Sertraline Css,avg relative error ${relCssErr} >= 2%`);

// Weight clamp < 30 kg
const clamped = runSimulation({
  drug_id: 'methylphenidate_ir',
  selected_strength_mg: 10,
  patient_weight_kg: 18,
  wake_time: '07:00',
  bed_time: '22:00',
  optimization_mode: 'auto_calculate_optimal_dose',
});
assert.equal(clamped.request.patient_weight_kg, 30);

// Sertraline < 50 mg warning & 200 mg status
const sert25 = runSimulation({ ...sert50.request, selected_strength_mg: 25 });
assert(sert25.warnings.some((w) => w.includes('Single oral dose (25 mg)')));

const tGridSert = Array.from({ length: 673 }, (_, i) => i * 0.5);
const ev200 = Array.from({ length: 14 }, (_, d) => [d * 24, 200] as [number, number]);
const c200 = solveClosedForm(
  DRUGS_DB.sertraline,
  { cl_lh: 66, vd_l: 20.2 * 70, ka: 0.855 },
  ev200,
  tGridSert
).slice(624);
assert(Math.max(...c200) > 150 && Math.max(...c200) < 300);

// Dose caps at 180 kg
for (const [drugId, maxCap] of [
  ['sertraline', 200],
  ['methylphenidate_ir', 60],
] as const) {
  const heavy = runSimulation({
    drug_id: drugId,
    selected_strength_mg: DRUGS_DB[drugId].default_strength_mg,
    patient_weight_kg: 180,
    wake_time: '07:30',
    bed_time: '22:30',
    optimization_mode: 'auto_calculate_optimal_dose',
  });
  assert(heavy.regimen.total_daily_dose_mg <= maxCap);
  if (drugId === 'methylphenidate_ir') {
    assert(heavy.schedule.every((s) => s.dose_mg <= 20));
  }
}
console.log('  PASS Steady-state mass balance, 30 kg clamp, <50 mg warning, and FDA dose caps verified');

console.log('\n=== 4. Exporting Closed-Form Scenarios for Python Parity Check ===');
const parityRequests: SimulationRequest[] = [
  { drug_id: 'sertraline', selected_strength_mg: 50, patient_weight_kg: 60, wake_time: '07:00', bed_time: '23:00', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'sertraline', selected_strength_mg: 50, patient_weight_kg: 70, wake_time: '07:30', bed_time: '22:30', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'sertraline', selected_strength_mg: 25, patient_weight_kg: 55, wake_time: '07:30', bed_time: '22:30', optimization_mode: 'simulate_selected_strength' },
  { drug_id: 'sertraline', selected_strength_mg: 100, patient_weight_kg: 120, wake_time: '08:00', bed_time: '23:30', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'methylphenidate_ir', selected_strength_mg: 10, patient_weight_kg: 60, wake_time: '07:00', bed_time: '23:00', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'methylphenidate_ir', selected_strength_mg: 10, patient_weight_kg: 70, wake_time: '07:30', bed_time: '22:30', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'methylphenidate_ir', selected_strength_mg: 5, patient_weight_kg: 38, wake_time: '07:00', bed_time: '21:00', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'methylphenidate_ir', selected_strength_mg: 20, patient_weight_kg: 90, wake_time: '06:30', bed_time: '22:00', optimization_mode: 'simulate_selected_strength' },
  { drug_id: 'methylphenidate_ir', selected_strength_mg: 10, patient_weight_kg: 180, wake_time: '07:30', bed_time: '22:30', optimization_mode: 'auto_calculate_optimal_dose' },
  { drug_id: 'sertraline', selected_strength_mg: 50, patient_weight_kg: 180, wake_time: '07:30', bed_time: '22:30', optimization_mode: 'auto_calculate_optimal_dose' },
];

const parityOut = parityRequests.map((req) => {
  const res = runSimulation(req);
  const lastPt = res.time_series[res.time_series.length - 1];
  return {
    request: req,
    regimen: res.regimen,
    metrics: res.metrics,
    toxicity_analysis: res.toxicity_analysis,
    warnings: res.warnings,
    last_c: lastPt.concentration_ng_ml,
  };
});

fs.writeFileSync(path.resolve('tests/ts_scenarios_out.json'), JSON.stringify(parityOut, null, 2));
console.log(`  PASS Exported ${parityOut.length} TypeScript scenarios -> tests/ts_scenarios_out.json`);
console.log('\nALL TYPESCRIPT VERIFICATION CHECKS PASSED!');
