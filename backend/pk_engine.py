"""
Computational Pharmacokinetic Engine (Closed-Form 1-Compartment Linear Solution)
Replaces RK45 numerical integration with exact single-dose Bateman superposition:
  C(t) = sum_{td <= t} [ D * ka / (Vd * (ka - ke)) * (e^(-ke*(t-td)) - e^(-ka*(t-td))) * 1000 ]
Maintains exact numerical parity with server/pkEngine.ts.
"""

from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple
import math

from drugs_db import DRUGS_DB, DrugSpec, to_public_drug_metadata


@dataclass
class PatientParams:
    cl_lh: float
    vd_l: float
    ka: float


def js_round(val: float, digits: int = 0) -> float:
    scale = 10 ** digits
    return math.floor(val * scale + 0.5) / scale


def parse_hhmm_to_hours(hhmm: str) -> float:
    parts = hhmm.strip().split(":")
    h = int(parts[0])
    m = int(parts[1]) if len(parts) > 1 else 0
    return (h % 24) + (m % 60) / 60.0


def format_hours_to_clock(hours_from_midnight: float) -> str:
    total_mins = int(js_round((((hours_from_midnight % 24.0) + 24.0) % 24.0) * 60.0, 0)) % (24 * 60)
    hh = total_mins // 60
    mm = total_mins % 60
    period = "AM" if hh < 12 else "PM"
    hh_12 = hh % 12
    if hh_12 == 0:
        hh_12 = 12
    return f"{hh_12:02d}:{mm:02d} {period}"


def compute_individual_pk(
    drug: DrugSpec, weight_kg: float
) -> Tuple[PatientParams, List[Dict[str, str]]]:
    w_clamped = max(30.0, float(weight_kg))
    w_ratio = w_clamped / 70.0
    cl = drug.cl_tv_lh
    if drug.allometric_cl:
        cl *= w_ratio ** 0.75

    if drug.vd_per_kg_l is not None:
        vd = drug.vd_per_kg_l * w_clamped
    else:
        vd = (drug.vd_tv_l or 500.0) * (w_ratio if drug.allometric_vd else 1.0)

    params = PatientParams(cl_lh=cl, vd_l=vd, ka=drug.ka)

    ke = cl / vd
    t_half = math.log(2.0) / ke
    is_stimulant = drug.category == "stimulant"
    evidence = "assumption" if is_stimulant else "verified"

    constants = [
        {
            "symbol": "CL/F",
            "name": "Apparent Oral Clearance",
            "value": f"{cl:.2f}",
            "unit": "L/h",
            "note": (
                f"Allometric 370 × ({w_clamped:.1f}/70)^0.75 (modeling assumption)"
                if drug.allometric_cl
                else "Fixed population clearance (Chávez Castillo 2024)"
            ),
            "evidence_status": evidence,
        },
        {
            "symbol": "Vd/F",
            "name": "Apparent Volume of Distribution",
            "value": f"{vd:.1f}",
            "unit": "L",
            "note": (
                f"{drug.vd_per_kg_l} L/kg × {w_clamped:.1f} kg (Chávez Castillo 2024)"
                if drug.vd_per_kg_l is not None
                else f"Linear weight-scaled 1330 × ({w_clamped:.1f}/70) (modeling assumption)"
            ),
            "evidence_status": evidence,
        },
        {
            "symbol": "ke",
            "name": "Elimination Rate Constant",
            "value": f"{ke:.4f}" if ke < 0.1 else f"{ke:.3f}",
            "unit": "h^-1",
            "note": "CL / Vd",
            "evidence_status": evidence,
        },
        {
            "symbol": "t1/2",
            "name": "Terminal Elimination Half-Life",
            "value": f"{t_half:.2f}",
            "unit": "h",
            "note": (
                "ln(2) / ke; known limit: ~12.7 h at 60 kg vs 22–36 h seen clinically"
                if drug.id == "sertraline"
                else "ln(2) / ke (modeling assumption)"
            ),
            "evidence_status": evidence,
        },
        {
            "symbol": "ka",
            "name": "First-Order Absorption Rate",
            "value": f"{drug.ka:.3f}",
            "unit": "h^-1",
            "note": (
                "Oral depot absorption (modeling assumption)"
                if is_stimulant
                else "Fixed oral depot absorption (Chávez Castillo 2024)"
            ),
            "evidence_status": evidence,
        },
    ]

    return params, constants


def single_dose_conc(
    dose_mg: float, dt_hours: float, ka: float, ke: float, vd_l: float
) -> float:
    if dt_hours < 0 or dose_mg <= 0 or vd_l <= 0:
        return 0.0
    if abs(ka - ke) < 1e-8:
        mass = dose_mg * ka * dt_hours * math.exp(-ke * dt_hours)
    else:
        mass = (dose_mg * ka / (ka - ke)) * (
            math.exp(-ke * dt_hours) - math.exp(-ka * dt_hours)
        )
    return max(0.0, (mass / vd_l) * 1000.0)


def solve_closed_form(
    _drug: DrugSpec,
    params: PatientParams,
    dose_events: List[Tuple[float, float]],
    t_grid: List[float],
) -> List[float]:
    ke = params.cl_lh / params.vd_l
    out: List[float] = []
    for t in t_grid:
        total_conc = 0.0
        for t_dose, dose_mg in dose_events:
            if t >= t_dose:
                total_conc += single_dose_conc(
                    dose_mg, t - t_dose, params.ka, ke, params.vd_l
                )
        out.append(total_conc)
    return out


DailySlot = Tuple[float, float, float, float]


def build_candidate_doses(
    drug: DrugSpec, single_strength_mg: Optional[float] = None
) -> List[Tuple[float, float, float]]:
    strengths = (
        [single_strength_mg]
        if single_strength_mg is not None
        else list(drug.available_strengths_mg)
    )
    candidates: Dict[float, Tuple[float, float, float]] = {}
    multipliers = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0] if drug.allow_half_tablet else [1.0, 2.0]

    for s in strengths:
        for m in multipliers:
            if not drug.allow_half_tablet and m != int(m):
                continue
            total = js_round(s * m, 2)
            score = abs(m - js_round(m, 0)) * 10.0 + m
            existing = candidates.get(total)
            if existing is None:
                candidates[total] = (total, s, m)
            else:
                ex_score = abs(existing[2] - js_round(existing[2], 0)) * 10.0 + existing[2]
                if score < ex_score:
                    candidates[total] = (total, s, m)

    return sorted(candidates.values(), key=lambda x: x[0])


def generate_dose_events(
    drug: DrugSpec, daily_slots: List[DailySlot]
) -> List[Tuple[float, float]]:
    n_days = drug.simulation_hours // 24
    events: List[Tuple[float, float]] = []
    for day in range(n_days):
        for offset_h, dose_mg, _, _ in daily_slots:
            t_ev = day * 24.0 + offset_h
            if t_ev < drug.simulation_hours:
                events.append((t_ev, dose_mg))
    return events


def make_grid(max_h: int, dt: float) -> List[float]:
    arr: List[float] = []
    t = 0.0
    while t <= max_h + 1e-9:
        arr.append(js_round(t, 3))
        t += dt
    return arr


def get_eval_bounds(drug: DrugSpec, awake_duration: float) -> Tuple[float, float]:
    eval_start_h = max(0.0, float(drug.simulation_hours) - 24.0)
    eval_end_h = (
        float(drug.simulation_hours)
        if drug.category == "antidepressant"
        else eval_start_h + awake_duration
    )
    return eval_start_h, eval_end_h


def evaluate_regimen(
    drug: DrugSpec,
    params: PatientParams,
    daily_slots: List[DailySlot],
    awake_duration: float,
) -> Dict[str, float]:
    dt = 0.5 if drug.category == "antidepressant" else 0.25
    t_grid = make_grid(drug.simulation_hours, dt)
    events = generate_dose_events(drug, daily_slots)
    conc = solve_closed_form(drug, params, events, t_grid)

    eval_start_h, eval_end_h = get_eval_bounds(drug, awake_duration)
    eval_c: List[float] = []
    c_bed: Optional[float] = None

    if drug.category == "antidepressant":
        for i, tv in enumerate(t_grid):
            if tv >= eval_start_h - 1e-6:
                eval_c.append(conc[i])
    else:
        best_diff = float("inf")
        for i, tv in enumerate(t_grid):
            if eval_start_h - 1e-6 <= tv <= eval_end_h + 1e-6:
                eval_c.append(conc[i])
            diff = abs(tv - eval_end_h)
            if diff < best_diff:
                best_diff = diff
                c_bed = conc[i]

    in_range_count = 0
    cmax = float("-inf")
    cmin = float("inf")
    sum_c = 0.0
    for c in eval_c:
        if drug.therapeutic_min_ng_ml <= c <= drug.therapeutic_max_ng_ml:
            in_range_count += 1
        if c > cmax:
            cmax = c
        if c < cmin:
            cmin = c
        sum_c += c

    ttr_pct = (in_range_count / max(1, len(eval_c))) * 100.0
    cavg = sum_c / max(1, len(eval_c))

    tox_penalty = max(0.0, cmax - drug.toxicity_threshold_ng_ml) * 5.0
    if cmax > drug.therapeutic_max_ng_ml:
        tox_penalty += (cmax - drug.therapeutic_max_ng_ml) * 0.8

    sleep_penalty = 0.0
    if c_bed is not None and drug.sleep_cutoff_ng_ml is not None and c_bed > drug.sleep_cutoff_ng_ml:
        sleep_penalty = (c_bed - drug.sleep_cutoff_ng_ml) * 8.0

    mid_target = 0.5 * (drug.therapeutic_min_ng_ml + drug.therapeutic_max_ng_ml)
    mid_penalty = abs(cavg - mid_target) / mid_target * 10.0
    total_units = sum(u for _, _, _, u in daily_slots)
    pill_penalty = total_units * 0.6 + len(daily_slots) * 1.2

    objective = ttr_pct - tox_penalty - sleep_penalty - mid_penalty - pill_penalty

    return {
        "objective": objective,
        "ttr_pct": ttr_pct,
        "cmax": cmax,
        "cmin": cmin,
        "cavg": cavg,
        "c_bed": c_bed if c_bed is not None else -1.0,
    }


def run_simulation(payload: Dict) -> Dict:
    drug_id = payload["drug_id"]
    if drug_id not in DRUGS_DB:
        raise ValueError(f"Unsupported drug_id: {drug_id}")
    drug = DRUGS_DB[drug_id]

    weight_kg = max(30.0, float(payload["patient_weight_kg"]))
    wake_str = str(payload["wake_time"])
    bed_str = str(payload["bed_time"])
    mode = str(payload["optimization_mode"])
    selected_strength = float(payload["selected_strength_mg"])

    wake_h = parse_hhmm_to_hours(wake_str)
    bed_h = parse_hhmm_to_hours(bed_str)
    awake_duration = ((bed_h - wake_h) % 24.0 + 24.0) % 24.0
    if awake_duration < 6.0:
        awake_duration = 15.0

    params, active_constants = compute_individual_pk(drug, weight_kg)
    ke = params.cl_lh / params.vd_l
    t_half = math.log(2.0) / ke

    mid_target = 0.5 * (drug.therapeutic_min_ng_ml + drug.therapeutic_max_ng_ml)
    tau = 24.0 if drug.category == "antidepressant" else max(8.0, awake_duration - 3.0)
    analytical_dose = (mid_target / 1000.0) * params.cl_lh * tau

    if selected_strength not in drug.available_strengths_mg:
        selected_strength = drug.default_strength_mg

    is_auto = mode == "auto_calculate_optimal_dose"
    best_slots: List[DailySlot] = []
    best_eval: Optional[Dict[str, float]] = None

    if drug.id == "methylphenidate_ir":
        max_single = drug.max_single_dose_mg or 20.0
        single_doses = (
            [c for c in build_candidate_doses(drug) if c[0] <= max_single]
            if is_auto
            else [(selected_strength, selected_strength, 1.0)]
        )
        candidate_schedules: List[List[DailySlot]] = []
        for d, s, u in single_doses:
            cand_set: List[List[DailySlot]] = [[(0.0, d, s, u)]]
            if awake_duration >= 9.0:
                cand_set.append([(0.0, d, s, u), (4.5, d, s, u)])
            if awake_duration >= 13.0:
                cand_set.append([(0.0, d, s, u), (4.0, d, s, u), (8.0, d, s, u)])
            for cand in cand_set:
                daily_tot = sum(item[1] for item in cand)
                if not is_auto or daily_tot <= drug.max_daily_dose_mg + 1e-6:
                    candidate_schedules.append(cand)

        for sched in candidate_schedules:
            res = evaluate_regimen(drug, params, sched, awake_duration)
            if best_eval is None or res["objective"] > best_eval["objective"]:
                best_eval = res
                best_slots = sched
    else:
        single_cands = (
            [c for c in build_candidate_doses(drug) if c[0] <= drug.max_daily_dose_mg + 1e-6]
            if is_auto
            else [(selected_strength, selected_strength, 1.0)]
        )
        for total_dose, strength_mg, units in single_cands:
            sched: List[DailySlot] = [(0.0, total_dose, strength_mg, units)]
            res = evaluate_regimen(drug, params, sched, awake_duration)
            if best_eval is None or res["objective"] > best_eval["objective"]:
                best_eval = res
                best_slots = sched

    dt = 0.5 if drug.category == "antidepressant" else 0.25
    t_grid = make_grid(drug.simulation_hours, dt)
    events = generate_dose_events(drug, best_slots)
    conc_active = solve_closed_form(drug, params, events, t_grid)
    eval_start_h, eval_end_h = get_eval_bounds(drug, awake_duration)

    eval_c: List[float] = []
    eval_t: List[float] = []
    for i, tv in enumerate(t_grid):
        in_eval = (
            tv >= eval_start_h - 1e-6
            if drug.category == "antidepressant"
            else (eval_start_h - 1e-6 <= tv <= eval_end_h + 1e-6)
        )
        if in_eval:
            eval_c.append(conc_active[i])
            eval_t.append(tv)

    tmax_idx = 0
    for i in range(1, len(eval_c)):
        if eval_c[i] > eval_c[tmax_idx]:
            tmax_idx = i
    tmax_rel = eval_t[tmax_idx] - eval_t[0]
    peak_effect_clock = format_hours_to_clock(wake_h + tmax_rel)

    bed_conc: Optional[float] = None
    sleep_ok: Optional[bool] = None
    if drug.sleep_cutoff_ng_ml is not None:
        best_diff = float("inf")
        bed_idx = 0
        for i, tv in enumerate(t_grid):
            diff = abs(tv - eval_end_h)
            if diff < best_diff:
                best_diff = diff
                bed_idx = i
        bed_conc = conc_active[bed_idx]
        sleep_ok = bed_conc <= drug.sleep_cutoff_ng_ml

    schedule_items = []
    for idx, (offset_h, dose_mg, strength_mg, units) in enumerate(best_slots):
        clock_str = format_hours_to_clock(wake_h + offset_h)
        next_offset = best_slots[idx + 1][0] if idx + 1 < len(best_slots) else awake_duration

        local_cmax = 0.0
        local_tmax_clock = peak_effect_clock
        found = False
        for i, tv in enumerate(t_grid):
            if eval_start_h + offset_h <= tv <= eval_start_h + next_offset + 2.0:
                if not found or conc_active[i] > local_cmax:
                    local_cmax = conc_active[i]
                    local_tmax_clock = format_hours_to_clock(wake_h + (tv - eval_start_h))
                    found = True
        if not found:
            local_cmax = max(eval_c)

        unit_txt = f"{units:g} × {strength_mg:g} mg {drug.unit_label}"
        schedule_items.append(
            {
                "clock_time": clock_str,
                "offset_hours_from_wake": js_round(offset_h, 2),
                "dose_mg": js_round(dose_mg, 2),
                "strength_mg": strength_mg,
                "unit_count": units,
                "unit_label": drug.unit_label,
                "instruction": f"Take {unit_txt} ({dose_mg:g} mg)",
                "predicted_tmax_clock": local_tmax_clock,
                "predicted_cmax_ng_ml": js_round(local_cmax, 2),
                "coverage_window": (
                    "24h steady-state maintenance"
                    if drug.category == "antidepressant"
                    else f"{clock_str} to {format_hours_to_clock(wake_h + next_offset)}"
                ),
            }
        )

    total_daily = js_round(sum(d for _, d, _, _ in best_slots), 2)
    max_eval_c = max(eval_c)
    min_eval_c = min(eval_c)
    avg_eval_c = sum(eval_c) / max(1, len(eval_c))

    safe_cmax = max(0.01, max_eval_c)
    safety_margin_ratio = js_round(drug.toxicity_threshold_ng_ml / safe_cmax, 2)
    headroom_ng_ml = js_round(drug.toxicity_threshold_ng_ml - max_eval_c, 2)

    if max_eval_c >= drug.toxicity_threshold_ng_ml:
        tox_status = "toxic_risk"
    elif max_eval_c > drug.therapeutic_max_ng_ml:
        tox_status = "elevated"
    else:
        tox_status = "safe"

    warnings: List[str] = []
    if drug.nonlinearity_threshold_mg is not None and any(
        s[1] < drug.nonlinearity_threshold_mg for s in best_slots
    ):
        min_single_dose = min(s[1] for s in best_slots)
        warnings.append(
            f"Sub-Proportional Bioavailability Note: Single oral dose ({min_single_dose:g} mg) is below "
            f"{drug.nonlinearity_threshold_mg:g} mg; Alhadab & Brundage (2020, PMID 32430638) reported "
            f"sub-proportional bioavailability after single oral doses < 50 mg (PK is linear >= 50 mg)."
        )
    if max_eval_c >= drug.toxicity_threshold_ng_ml:
        warnings.append(
            f"Supratherapeutic {drug.alert_level_label} Notice: Predicted peak Cmax ({max_eval_c:.2f} ng/mL) "
            f"reaches or exceeds the {drug.toxicity_threshold_ng_ml:g} ng/mL threshold."
        )
    if sleep_ok is False and bed_conc is not None and drug.sleep_cutoff_ng_ml is not None:
        warnings.append(
            f"Evening Sleep Timing Notice: Predicted concentration at bedtime ({bed_conc:.2f} ng/mL) exceeds "
            f"the {drug.sleep_cutoff_ng_ml:g} ng/mL modeling-assumption sleep cutoff."
        )

    time_series = [
        {
            "time_h": js_round(tv, 2),
            "clock_time": format_hours_to_clock(wake_h + tv),
            "day_index": int(tv // 24.0) + 1,
            "concentration_ng_ml": js_round(conc_active[i], 3),
        }
        for i, tv in enumerate(t_grid)
    ]

    regimen_label = " + ".join(
        f"{item['unit_count']:g} × {item['strength_mg']:g} mg @ {item['clock_time']}"
        for item in schedule_items
    )

    return {
        "drug": to_public_drug_metadata(drug),
        "request": {
            "drug_id": drug_id,
            "selected_strength_mg": selected_strength,
            "patient_weight_kg": weight_kg,
            "wake_time": wake_str,
            "bed_time": bed_str,
            "optimization_mode": mode,
        },
        "regimen": {
            "total_daily_dose_mg": total_daily,
            "doses_per_day": len(best_slots),
            "regimen_label": regimen_label,
            "optimization_rationale": (
                f"Discrete scored-tablet (0.5×) optimization ({drug.dose_cap_note}) achieved "
                f"{(best_eval['ttr_pct'] if best_eval else 0):.1f}% Time in Target Range."
                if is_auto
                else f"Simulated user-selected {selected_strength:g} mg strength "
                f"({(best_eval['ttr_pct'] if best_eval else 0):.1f}% Time in Target Range)."
            ),
        },
        "metrics": {
            "cmax_ng_ml": js_round(max_eval_c, 2),
            "cmin_ng_ml": js_round(min_eval_c, 2),
            "css_avg_ng_ml": js_round(avg_eval_c, 2),
            "ttr_pct": js_round(best_eval["ttr_pct"] if best_eval else 0.0, 1),
            "tmax_hours": js_round(tmax_rel, 2),
            "peak_effect_clock": peak_effect_clock,
            "half_life_hours": js_round(t_half, 2),
            "bedtime_concentration_ng_ml": js_round(bed_conc, 2) if bed_conc is not None else None,
            "sleep_cutoff_met": sleep_ok,
            "analytical_target_dose_mg": js_round(analytical_dose, 1),
        },
        "toxicity_analysis": {
            "status": tox_status,
            "predicted_cmax_ng_ml": js_round(max_eval_c, 2),
            "therapeutic_max_ng_ml": drug.therapeutic_max_ng_ml,
            "toxicity_threshold_ng_ml": drug.toxicity_threshold_ng_ml,
            "alert_level_label": drug.alert_level_label,
            "safety_margin_ratio": safety_margin_ratio,
            "headroom_ng_ml": headroom_ng_ml,
            "risk_summary": drug.toxicity_risk_note,
        },
        "schedule": schedule_items,
        "warnings": warnings,
        "active_constants": active_constants,
        "time_series": time_series,
    }
