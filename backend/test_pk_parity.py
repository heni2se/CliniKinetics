"""
CliniKinetics Python Verification & Cross-Engine Parity Suite
Verifies the closed-form 1-compartment Python engine against DRUGS_DB,
Section 8 expected outputs, Section 11 single-dose math, and all TypeScript
comparison scenarios exported in tests/ts_scenarios_out.json.
"""

import json
import math
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parent
ROOT_DIR = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from drugs_db import DRUGS_DB  # noqa: E402
from pk_engine import compute_individual_pk, run_simulation, single_dose_conc  # noqa: E402


def test_python_database_and_ts_parity():
    print("=== Python Verification Suite (Closed-Form 1-Compartment Engine) ===")
    assert sorted(DRUGS_DB.keys()) == ["methylphenidate_ir", "sertraline"]
    assert DRUGS_DB["sertraline"].therapeutic_max_ng_ml == 150.0
    assert DRUGS_DB["sertraline"].toxicity_threshold_ng_ml == 300.0
    assert DRUGS_DB["methylphenidate_ir"].simulation_hours == 96
    assert any("dailymed" in r.url for r in DRUGS_DB["methylphenidate_ir"].references)
    print("  PASS Python DRUGS_DB simplified 2-drug scope & constants verified")

    # Section 11: 60 kg single-dose check (MPH IR 12.5 mg @ t = 1 h)
    mph60_params, _ = compute_individual_pk(DRUGS_DB["methylphenidate_ir"], 60.0)
    mph60_ke = mph60_params.cl_lh / mph60_params.vd_l
    mph60_thalf = math.log(2.0) / mph60_ke
    assert abs(mph60_params.cl_lh - 329.6) < 0.1
    assert abs(mph60_params.vd_l - 1140.0) < 0.1
    assert abs(mph60_ke - 0.289) < 0.001
    assert abs(mph60_thalf - 2.40) < 0.01

    d_single = 12.5
    t_test = 1.0
    a_gut = d_single * math.exp(-mph60_params.ka * t_test)
    c_single = single_dose_conc(d_single, t_test, mph60_params.ka, mph60_ke, mph60_params.vd_l)
    a_c = c_single * mph60_params.vd_l / 1000.0
    d_ac_dt = mph60_params.ka * a_gut - mph60_ke * a_c
    t_peak = math.log(mph60_params.ka / mph60_ke) / (mph60_params.ka - mph60_ke)
    assert abs(a_gut - 2.79) < 0.01
    assert abs(a_c - 8.14) < 0.01
    assert abs(c_single - 7.14) < 0.01
    assert abs(d_ac_dt - 1.83) < 0.01
    assert abs(t_peak - 1.36) < 0.01
    print("  PASS Section 11 60 kg single-dose calculations verified")

    # Section 8 exact outputs (60 kg, wake 07:00, bed 23:00)
    mph_res = run_simulation({
        "drug_id": "methylphenidate_ir",
        "selected_strength_mg": 10,
        "patient_weight_kg": 60,
        "wake_time": "07:00",
        "bed_time": "23:00",
        "optimization_mode": "auto_calculate_optimal_dose",
    })
    assert mph_res["regimen"]["doses_per_day"] == 3
    assert mph_res["schedule"][0]["unit_count"] == 2.5
    assert mph_res["schedule"][0]["strength_mg"] == 5.0
    assert mph_res["regimen"]["total_daily_dose_mg"] == 37.5
    assert mph_res["metrics"]["cmax_ng_ml"] == 11.36
    assert mph_res["metrics"]["ttr_pct"] == 41.5
    assert mph_res["toxicity_analysis"]["safety_margin_ratio"] == 2.64
    assert mph_res["metrics"]["peak_effect_clock"] == "04:00 PM"
    assert mph_res["metrics"]["bedtime_concentration_ng_ml"] == 1.90

    sert_res = run_simulation({
        "drug_id": "sertraline",
        "selected_strength_mg": 50,
        "patient_weight_kg": 60,
        "wake_time": "07:00",
        "bed_time": "23:00",
        "optimization_mode": "auto_calculate_optimal_dose",
    })
    assert sert_res["regimen"]["doses_per_day"] == 1
    assert sert_res["schedule"][0]["unit_count"] == 2.5
    assert sert_res["schedule"][0]["strength_mg"] == 50.0
    assert sert_res["regimen"]["total_daily_dose_mg"] == 125.0
    assert sert_res["metrics"]["cmax_ng_ml"] == 119.79
    assert sert_res["metrics"]["ttr_pct"] == 100.0
    assert sert_res["toxicity_analysis"]["safety_margin_ratio"] == 2.50
    assert sert_res["metrics"]["peak_effect_clock"] == "10:00 AM"
    print("  PASS Section 8 expected outputs verified for MPH IR and Sertraline")

    ts_json_path = ROOT_DIR / "tests" / "ts_scenarios_out.json"
    assert ts_json_path.exists(), "Run `npx tsx tests/verify_pk.ts` first to export TypeScript comparison scenarios."
    scenarios = json.loads(ts_json_path.read_text())
    assert len(scenarios) == 10

    for idx, item in enumerate(scenarios, 1):
        req = item["request"]
        py_res = run_simulation(req)

        assert py_res["regimen"]["total_daily_dose_mg"] == item["regimen"]["total_daily_dose_mg"], f"Scenario {idx} dose mismatch"
        assert py_res["regimen"]["doses_per_day"] == item["regimen"]["doses_per_day"], f"Scenario {idx} freq mismatch"
        assert py_res["metrics"]["cmax_ng_ml"] == item["metrics"]["cmax_ng_ml"], f"Scenario {idx} cmax mismatch"
        assert py_res["metrics"]["cmin_ng_ml"] == item["metrics"]["cmin_ng_ml"], f"Scenario {idx} cmin mismatch"
        assert py_res["metrics"]["css_avg_ng_ml"] == item["metrics"]["css_avg_ng_ml"], f"Scenario {idx} cavg mismatch"
        assert py_res["metrics"]["ttr_pct"] == item["metrics"]["ttr_pct"], f"Scenario {idx} TTR mismatch"
        assert py_res["metrics"]["peak_effect_clock"] == item["metrics"]["peak_effect_clock"], f"Scenario {idx} peak clock mismatch"
        assert py_res["metrics"]["half_life_hours"] == item["metrics"]["half_life_hours"], f"Scenario {idx} t1/2 mismatch"
        assert py_res["metrics"]["bedtime_concentration_ng_ml"] == item["metrics"]["bedtime_concentration_ng_ml"], f"Scenario {idx} bed conc mismatch"
        assert py_res["toxicity_analysis"]["safety_margin_ratio"] == item["toxicity_analysis"]["safety_margin_ratio"], f"Scenario {idx} margin mismatch"
        assert py_res["toxicity_analysis"]["headroom_ng_ml"] == item["toxicity_analysis"]["headroom_ng_ml"], f"Scenario {idx} headroom mismatch"
        assert py_res["time_series"][-1]["concentration_ng_ml"] == item["last_c"], f"Scenario {idx} last_c mismatch"

        print(
            f"  PASS Scenario {idx:02d} ({req['drug_id']}, {req['patient_weight_kg']}kg, "
            f"{req['wake_time']}-{req['bed_time']}): Dose={py_res['regimen']['total_daily_dose_mg']}mg, "
            f"Cmax={py_res['metrics']['cmax_ng_ml']}, TTR={py_res['metrics']['ttr_pct']}%, "
            f"Peak={py_res['metrics']['peak_effect_clock']}"
        )

    print("\nALL PYTHON PARITY & VERIFICATION CHECKS PASSED!")


if __name__ == "__main__":
    test_python_database_and_ts_parity()
