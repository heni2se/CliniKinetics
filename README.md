# CliniKinetics — PK/PD Dosage Modeling & Schedule Optimization

Educational Population Pharmacokinetic (PopPK) ODE simulator and discrete regimen optimizer for selected SSRI antidepressants (**Sertraline**, **Escitalopram**) and CNS stimulants (**Methylphenidate IR/ER**, **Lisdexamfetamine**).

> **Disclaimer:** Educational & computational modeling only. Licensed physicians and prescribing doctors are the sole primary reference for medical dosing, titration, and treatment decisions.

---

## Project Architecture & Provenance Discipline

Every parameter, threshold, and citation in CliniKinetics is tagged with an explicit evidence status (`Verified`, `Unverified (Paywalled)`, or `Assumption (No Source)`):

- **Course Assignment Alignment (`DRUG-DOSAGE-MODEL-PROJECT`):** Implements the 1-compartment instantaneous-distribution baseline (Dhillon & Gill, 2006) plus all four optional extensions: time-release ER kinetics, `±20–30%` population variability sensitivity analysis, interactive body-weight dose search, and published FDA Prescribing Information PK calibration (DailyMed / Drugs@FDA).
- **Verified CYP450 Options Only:** Includes `CYP2C19 Normal` (`1.000x`), `CYP2C19 Intermediate`, `CYP2C19 Poor`, and `CYP2D6*2` (Sertraline-only `0.769x` per Chávez Castillo 2024 abstract); unsourced `CYP2C19 Ultra-rapid` was removed.
- **Sertraline:** PopPK estimates (`CL/F = 66 L/h`, `ka = 0.855 h^-1` fixed, `Vd/F = 20.2 L/kg` fixed, `CYP2C19 IM = 0.809x`, `PM = 0.517x`, `CYP2D6*2 = 0.769x`) from Chávez Castillo et al. (2024, PMID `38720595`); single-dose `< 50 mg` nonlinearity note from Alhadab & Brundage (2020, PMID `32430638`); AGNP therapeutic range (`10–150 ng/mL`) and **Laboratory Alert Level** (`300 ng/mL`) from Hiemke et al. (2018, PMID `28910830`). Auto-mode capped at `<= 200 mg/day` (FDA Zoloft label).
- **Escitalopram:** Parameterized directly from Liu et al. (2022, PMID `35924062`, `PMC9340256`) Table 4 & Eq. 3 (`CL/F = 16.3 L/h` at median 45 yr, `Vd/F = 815 L`, `ka = 0.60 h^-1` fixed, `theta_Age = 0.0077`, `theta_IM = 0.847`, `theta_PM = 0.479`, `omega_CL = 0.2961`, `omega_Vd = 0.4848`, `omega_ka = 0`, no weight effect). AGNP therapeutic range (`15–80 ng/mL`) and Laboratory Alert Level (`160 ng/mL`) from Hiemke et al. (2018). Auto-mode capped at `<= 20 mg/day` (FDA Lexapro label).
- **Methylphenidate IR & ER:** Calibrated under Assignment Optional #4 to non-paywalled DailyMed FDA Prescribing Information (`Ritalin IR`: `t1/2 = 2.49 h`, `10 mg` `Cmax = 5.11 ng/mL`, `<= 20 mg/dose` & `<= 60 mg/day`; `Aptensio XR`: `<= 60 mg/day`), with `37% IR / 63% ER` from Adjei et al. (2014, PMID `25514542`), pediatric `EC50 = 5.77 ng/mL` (`Emax = -34.96` ADHD-RS-IV `Cmax` model) from Teuscher et al. (2015, PMID `26060393` Table 2), and daytime `Cmax` IQR target (`7.2–11.3 ng/mL`) from Hagenkötter et al. (2026, PMID `41183543`). Simulated for `96 h`; scored on Day 4 waking hours.
- **Lisdexamfetamine:** Calibrated under Assignment Optional #4 to non-paywalled DailyMed FDA Vyvanse Prescribing Information (`>98%` conversion, `t1/2 = 11.0 h`, `70 mg` steady-state `AUC0-24 = 1353 ng·h/mL`, `<= 70 mg/day`) using a mechanistic 2-state prodrug assumption (`k_conv = 0.65 h^-1`, `ke,LDX = 0.01 h^-1` -> `98.5%`, `F_mol = 0.2968` verified; Tsuda et al., 2020, PMID `33082099` is paywalled 1-compartment + lag background); daytime target (`18.4–32.5 ng/mL` d-AMP `Cmax` IQR) from Hagenkötter et al. (2026). Simulated for `96 h`; scored on Day 4 waking hours.

### Key Modules

- **`/backend/`** — Python 3.11+ FastAPI + SciPy (`solve_ivp` RK45) + NumPy + Pydantic server:
  - `backend/drugs_db.py`: Drug database, `ParameterProvenance` matrix, KaTeX equations, and citations.
  - `backend/pk_engine.py`: Piecewise `solve_ivp` ODE integrator, discrete optimizer (`5.8×` stacked ceiling penalty), and shared 32-bit seeded Monte Carlo (`N=100`) sampler.
  - `backend/main.py`: FastAPI REST endpoints (`GET /api/drugs`, `POST /api/simulate`).
  - `backend/test_pk_parity.py`: Verification & parity test suite.
- **`/server.ts` & `/server/`** — Integrated Express + Vite full-stack runtime (port `3000`) with exact-parity Dormand-Prince RK45 solver and Monte Carlo stream.
- **`/tests/verify_pk.ts`** — TypeScript ODE accuracy, steady-state, alert-dose linearity, regression, and parity verification suite.

---

## Verification & Local Terminal Commands

### 1. Run TypeScript & Python Verification Tests
```bash
npx tsx tests/verify_pk.ts
python3 backend/test_pk_parity.py
```

### 2. Run the React + Express Full-Stack App (Port 3000)
```bash
npm install
npm run dev
```

### 3. Optional: Run the Python FastAPI + SciPy Backend (Port 8000)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```
