# CliniKinetics: Validation Findings + Fix Prompt

Upload this file together with `clinikinetics-_-pk_pd-dosage-modeling-_-schedule-optimization.zip` and `CliniKinetics_Complete_Reference_and_User_Guide.pdf` in a new chat, then send the prompt in Part 2.

---

# PART 1: Summary of Findings (from the validation audit)

## A. What is correct (do NOT change)

- **ODE solver.** Compared with closed-form solutions (Bateman superposition and matrix exponential for the prodrug chain), the maximum error is about 3e-6 ng/mL for all five models.
- **Python vs TypeScript engines.** Cmax, Cavg, Cmin, AUC, t1/2 and toxicity fields are identical to displayed precision. The parameter tables match.
- **Steady state.** Simulated Css,avg matches Dose/(CL/F x tau). The ~1% gap is only a window-averaging artifact (49 grid points count both ends of the 24 h window).
- **Toxicity formula.** Est. toxic dose = dose x C_tox / Cmax is exact for linear PK. Re-simulating at the estimated dose reproduces the threshold to within 0.03%.
- **Prodrug molar ratio.** F_mol = 0.2968 is correct (135.2 / 455.6).
- **Sertraline (Chavez Castillo 2024, PMID 38720595).** Abstract confirms CL 66 L/h, ka 0.855 1/h (fixed), V 20.2 L/kg (fixed), CYP2D6*2 -23.1%, CYP2C19 IM -19.06% (x0.809), PM -48.26% (x0.517).

## B. Reference / parameter errors found

| Drug | Problem | Verified fact from the source |
|---|---|---|
| Escitalopram (Liu 2022) | **Wrong PMID.** App has 35928819. | Correct PMID is **35924062** (PMC9340256 is correct; DOI 10.3389/fphar.2022.964758). |
| Escitalopram | Parameters do not match the paper. App cites "Table 2"; the PK estimates are in **Table 4**. | Table 4: CL/F **16.3 L/h**, V/F **815 L**, Ka **0.6 (fixed)**, theta_Age 0.0077, IM **0.847**, PM **0.479**. Population CL by group: EM 16.73, IM 13.96, PM 8.56 L/h. CL/F by age: 20.83 (15 y), 15.84 (45 y), 11.89 (75 y). IIV (random effect): CL 0.0877, V 0.235 (check whether variance or SD). |
| Escitalopram | App uses allometric weight scaling (W/70)^0.75, a 0.45%/yr age decline above 40, and a CYP2C19 ultra-rapid x1.25. App values: CL 26.0, V 1100, ka 0.80, IM 0.75, PM 0.50. | Paper found **no weight effect**; its age effect is steeper than the app's; **no ultra-rapid group** was studied. App predicts Css,avg about 16 ng/mL at 10 mg vs about 25.6 implied by the paper (about 37% lower). Jin 2010 (PMC3571021; cited in Liu) models weight, age and CYP2C19 and is a candidate source for the weight claim. **Verify before using.** |
| Methylphenidate IR and ER (Teuscher 2015, PMID 26060393, PMC4454220) | Only **EC50 = 5.77** matches the paper. The paper covers **MPH-MLR (Aptensio XR) only**, in children (adult model "briefly described" elsewhere); it has **no IR-tablet model**. "Table 2" is cited for PK but is actually the PK/PD table. | Pediatric PK **Table 1**: CL 1.3 L/h (with body-weight exponent **1.53**), V 64.7 L, F1 0.65, Ka1 0.25, Ka2 0.16, tlag **5.75 h**. App uses CL 144.17, V 520, ka 1.8/0.45, tlag 3.5, exponent 0.75. These app constants are NOT in this paper. The 144/520 values may come from the adult model in Adjei 2014 (PMC4268571, PMID 25514542), which is unchecked. The paper itself is inconsistent about the IR fraction (text says 37%, Table 1 F1 = 0.65). The paper says not to extend to adults. |
| Methylphenidate ER | **EC50 misuse.** App applies 5.77 ng/mL as an instantaneous C(t) to "% symptom control" (Emax 100%). | In the paper, EC50 is a **Cmax** vs ADHD-RS-IV total score change relationship in children (Emax = -34.96 points). |
| Lisdexamfetamine (Tsuda 2020, PMID 33082099 unverified) | **Model structure does not match.** App describes a 2-compartment prodrug hydrolysis model with k_conv 0.65, plus a CYP2D6*2 x0.85 multiplier. | Abstract: **one-compartment, first-order absorption with lag time**, modeling d-amphetamine directly; covariates are **body weight (on CL and V) and ethnicity (on CL)**. Pediatric 6-17 y. No k_conv and no CYP2D6*2 in the abstract. CL 15.12 / V 240 / ka 1.6 could not be verified (paywalled). |
| LDX conversion | App's k_elim_prodrug = 0.05 caps conversion at 92.9%. | Literature reports LDX is >98% converted to d-amphetamine. |
| LDX display | Prodrug concentration divides by an arbitrary 25 L. | Not from any source. |
| Sanity check (not a fix) | App's 70 mg LDX AUC is about 1276 ng.h/mL. | Healthy-adult phase 1 (Ermer): AUC0-inf 1453 +/- 646. Plausible, but attribution to Tsuda is unsupported. |

## C. Threshold and range problems

- **"Toxicity threshold" is mislabeled.** Escitalopram 160 ng/mL is the AGNP **laboratory alert level** (not a toxic dose). Rename to "Laboratory alert level" with the AGNP citation: Hiemke et al. 2018, Pharmacopsychiatry 51:9-62 (DOI 10.1055/s-0043-116492).
- **Sertraline range is unsupported.** App uses 10-50 ng/mL with a "toxicity" line at 100. AGNP therapeutic reference range is **10-150 ng/mL** (t1/2 22-36 h). I recall an alert level around 300 ng/mL but did NOT confirm it. Verify in the Hiemke table. Effect today: a normal 70 kg patient on 150 or 200 mg/day (label-range doses, and the optimizer's own cap is 200 mg) is flagged "Exceeds Safety Threshold".
- **Sertraline half-life.** Model gives t1/2 = 14.9 h (CL 66, V 1414 L) vs literature 22-36 h. Faithful to the paper (V and ka fixed from elsewhere) but it inflates the peak-trough swing (45 vs 18 ng/mL at 50 mg). Add a note or alternative.
- **Stimulant ranges are the wrong kind of range.** AGNP TDM Task Force 2025 (DOI 10.1055/a-2689-4911) derived ranges from **peak concentrations (Cmax) in children and adolescents**: MPH IQR 7.2-11.3 ng/mL (mean +/- SD 1.1-16.6); d-amphetamine IQR 18.4-32.5 (mean +/- SD 16.6-47.1). App uses 6-20 (MPH) and 20-60 (LDX) as a time-in-range target at every time point in adults. The MPH and LDX "toxicity" limits (30, 100 ng/mL) and sleep cutoffs (4 and 20 ng/mL) have **no source** anywhere in the code or PDF.

## D. Engine and logic problems

1. **LDX evaluation window too short.** 48 h simulation scores day 2, but d-amphetamine t1/2 is about 11 h. At 50 mg: day-2 Cmax 55.7 vs true steady state 58.8 (5% low); bedtime 29.3 vs 30.7. Simulate 96 h or more and score the last day.
2. **Dose caps incomplete.** Only sertraline (<=200), escitalopram (<=20) and MPH IR (<=20 mg/dose) are capped in auto mode. Candidates include LDX up to 140 mg and MPH ER up to 120 mg; nothing enforces the 70 mg/day LDX maximum.
3. **Monte Carlo.** Python uses numpy `default_rng(42)`; TypeScript uses a custom LCG, so percentile bands and PTA differ between engines. IIV omegas are not taken from the papers (ka IIV cannot exist where ka was fixed).
4. **Sertraline nonlinearity warning.** The "<50 mg" finding (Alhadab and Brundage 2020, DOI 10.1208/s12248-020-00455-y) is about **single oral doses** under 50 mg, but the app applies it to **total daily dose**.
5. **Penalty documentation mismatch.** PDF says 0.8x above the therapeutic ceiling and 5.0x above toxicity; code stacks them (5.8x beyond the toxicity line).
6. **Age range.** API accepts ages 6-100, but the SSRI source populations are about 12-13 y and up; MPH and LDX sources are pediatric. Add extrapolation warnings.
7. **PDF "Study location" claims.** Several table numbers are wrong or unverified (Liu "Table 2" should be Table 4; Teuscher "Table 2" should be Table 1). Sertraline ka and V are described as "final estimates" but were fixed.

## E. Could NOT be verified (must be verified, not assumed)

- Full text of Chavez Castillo (Wiley) and Tsuda (Elsevier), including their parameter tables.
- Alhadab PMID (32430541), Tsuda PMID (33082099) and DOI, Chavez DOI (10.1002/jcph.2457). Only the Alhadab DOI was confirmed.
- Sertraline AGNP alert level.
- Label Cmax values for MPH. The model gives 13.1 ng/mL for 10 mg IR, which looks high; check the FDA label before judging.
- Adjei 2014 adult MPH model (PMC4268571).

---

# PART 2: THE PROMPT (copy everything below into the new chat)

```
You are a clinical pharmacometrics software engineer and technical editor. I'm uploading a project called CliniKinetics (a PK/PD dosage simulator for sertraline, escitalopram, methylphenidate IR, methylphenidate ER and lisdexamfetamine) as a zip, plus its Complete Reference and User Guide PDF. An independent audit found that the numerical engine is correct, but that several literature parameters, citations, thresholds and engine behaviors are wrong or unsupported. Your job is to FIX them, honestly and verifiably.

The file "CliniKinetics_Validation_Findings_and_Fix_Prompt.md" (also uploaded) contains Part 1, the full audit findings. Read it first. Treat its verified facts as ground truth, and its "could NOT be verified" items as open questions you must resolve or flag.

## Hard rules

1. NEVER invent a parameter, citation, PMID, DOI, table number or range. Every number you put in the code or PDF must either (a) be confirmed from the cited source (fetch the PubMed/PMC/publisher page or search and read it), or (b) be explicitly labeled in code, UI and PDF as a "modeling assumption (no source)". If a paper is paywalled and its table is unreachable, say so and mark the value unverified. Do not guess.
2. Do NOT touch what the audit found correct (section A of Part 1): the RK45 integration, the toxicity-margin formula, steady-state behavior, F_mol = 0.2968, and the verified sertraline parameters.
3. Keep Python (backend/drugs_db.py, backend/pk_engine.py) and TypeScript (server/drugsDb.ts, server/pkEngine.ts) in exact numerical parity. Also update the Colab notebook (.aistudio/artifacts/brain/*/CliniKinetics_PopPK_Modeling_Colab.ipynb, cell 2 and 3) and src/components/ReferencePanel.tsx and README.md wherever they repeat the data.
4. Preserve all medical disclaimers. This is educational modeling only. Do not add dosing advice.
5. Before changing any file, show me a short plan and a table of exactly which values you will change and from what source, then proceed.

## Tasks

### Task 1: Escitalopram (Liu 2022)
- Fix the PMID to 35924062 everywhere (backend, server, frontend, notebook, PDF). Keep PMC9340256 and DOI 10.3389/fphar.2022.964758. Correct the "Table 2" claim to Table 4.
- Re-parameterize from Liu Table 4: CL/F 16.3 L/h, V/F 815 L, ka 0.6 (fixed in the paper), IM 0.847, PM 0.479. Remove the ultra-rapid x1.25 for this paper (or mark it "no source" or source it separately after verification). Replace the age formula with one that reproduces the paper's CL/F values (20.83 at 15 y, 15.84 at 45 y, 11.89 at 75 y), after reading how theta_Age is defined in the paper. Remove allometric weight scaling attributed to this paper. If you want weight scaling, source it from Jin 2010 (PMC3571021) only after verifying its model, and cite it separately.
- Re-read the IIV values (CL 0.0877, V 0.235) and determine whether they are variances or SDs before using them as omegas.
- Check that the result is self-consistent (t1/2 about 34.7 h for the typical patient).

### Task 2: Methylphenidate IR and ER
- Do not attribute CL 144.17 / V 520 / ka 1.5 / ka 1.8 / ka 0.45 / tlag 3.5 / exponent 0.75 to Teuscher 2015. Investigate Adjei 2014 (PMC4268571, PMID 25514542) and any adult MPH population PK source for these. Use the real source where it checks out; otherwise label them "modeling assumption".
- Fix "Table 2" to Table 1 wherever Teuscher is cited for PK. State clearly that Teuscher covers MPH-MLR in children and that its authors caution against adult extrapolation. Note the paper's internal inconsistency in the IR fraction (37% in text vs F1 = 0.65 in Table 1) and justify whichever value is used.
- Fix the EC50 misuse: 5.77 ng/mL is a Cmax vs ADHD-RS-IV change relationship (Emax -34.96 points). Either remove the C(t)-based "% symptom control" curve, or keep it but relabel it as an illustrative assumption, clearly not the paper's model.
- Compare the engine's 10 mg IR Cmax (about 13.1 ng/mL) with the FDA label or published PK; if it is off by more than the literature spread, flag it and propose parameters that fit.

### Task 3: Lisdexamfetamine
- Tsuda 2020 modeled d-amphetamine directly with a one-compartment model with first-order absorption and a lag time, with weight on CL and V and ethnicity on CL. Fetch whatever is accessible (abstract, PMC, supplements). Then either:
  (a) rebuild the model as Tsuda describes (one-compartment, lag time, weight covariates, no CYP2D6*2), with values only from verified tables; or
  (b) keep the prodrug chain but label it clearly as a mechanistic assumption informed by the literature, not as Tsuda's model.
- Remove the CYP2D6*2 x0.85 unless a verified source is found.
- Conversion: literature reports greater than 98% conversion of LDX to d-amphetamine; the app's k_elim_prodrug 0.05 caps it at 92.9%. Fix or justify.
- Remove or relabel the prodrug "ng/mL" series that divides by an arbitrary 25 L.
- Verify PMID 33082099 and DOI 10.1016/j.dmpk.2020.08.005 against PubMed. Keep the audit's AUC sanity check in the tests (70 mg: about 1276 model vs healthy adults 1453 +/- 646 ng.h/mL).

### Task 4: Thresholds, ranges and wording
- Rename every "toxicity threshold / toxic" label in code, UI, warnings and PDF to "laboratory alert level" (or "supratherapeutic alert") where the number comes from AGNP (Hiemke 2018, Pharmacopsychiatry 51:9-62). Keep the toxic_risk status key if needed for compatibility, but change the user-facing text. Make the UI wording non-diagnostic.
- Sertraline: change the reference range to the AGNP 10-150 ng/mL after verification, and fix or remove the 100 ng/mL "toxicity" limit. Find and verify the AGNP laboratory alert level (I believe it is about 300 ng/mL, unconfirmed). Confirm that 150 and 200 mg/day for a 70 kg normal metabolizer are no longer flagged as toxic merely for being within the label range. Add a note about the model-implied half-life (14.9 h) vs the literature 22-36 h.
- Stimulants: replace the MPH 6-20 and LDX 20-60 ng/mL ranges with ranges derived from AGNP TDM Task Force 2025 (DOI 10.1055/a-2689-4911), after reading the paper. Note they are Cmax-based, from children and adolescents, and state clearly how the app uses them (as a design target). Mark the MPH 30 and LDX 100 ng/mL limits and the 4 and 20 ng/mL sleep cutoffs as "modeling assumptions (no source)" unless you find a real source.

### Task 5: Engine fixes
- Extend the stimulant simulation horizon to at least 96 h and score the final waking day (or otherwise reach true steady state), then re-check the LDX bedtime penalty logic.
- Add label-based dose caps in auto mode: LDX at most 70 mg/day; MPH ER with a defensible cap tied to a cited label; keep the existing sertraline, escitalopram and MPH IR caps. Cite the label for each cap.
- Monte Carlo: use identical random streams in both engines (for example, generate seeded normals in one place and share them, or implement the same PRNG in Python). Replace IIV omegas with paper-reported values where verified; otherwise label them placeholders. Remove ka IIV where ka was fixed in the source.
- Sertraline nonlinearity warning: reword it to say the evidence is for single oral doses below 50 mg (Alhadab and Brundage 2020), not for total daily dose.
- Make the penalty documentation and the code agree (5.8x stacking above the alert level, or change the code to match the PDF).
- Add age-extrapolation warnings (SSRI sources about 12-13 y and up; MPH and LDX sources pediatric) and tighten API validation messages accordingly.

### Task 6: Tests (required)
Create and run a test suite (pytest for Python and a tsx script for TypeScript) that checks:
1. ODE accuracy vs analytic solutions (Bateman and matrix exponential), maximum error below 1e-4 ng/mL.
2. Python vs TypeScript parity on at least 10 patient scenarios, differences below 0.001.
3. Steady-state Css,avg vs Dose/(CL x tau) within 2%.
4. The estimated toxic dose / alert dose, when re-simulated, reproduces the threshold within 0.1%.
5. Regression tests for the fixed errors: the escitalopram PMID, the sertraline 150 and 200 mg/day statuses, the LDX 96 h window, the dose caps, MC parity.
Show me the output.

### Task 7: Documentation
- Regenerate the Reference and User Guide PDF (Part 3 matrix and Part 4 per-drug audits) from the corrected data. Fix every "Study Location" claim (correct table numbers; say which values were fixed vs estimated; state where a value is an assumption).
- Add a new "Evidence Status" column or badge for every parameter: Verified (with source) / Unverified (paywalled) / Assumption (no source).
- Update README.md and ReferencePanel.tsx accordingly.

## Deliverables

1. The corrected project as a zip, plus the regenerated PDF.
2. A change log table: file, what changed, old value, new value, source, verification status.
3. A "still unverified" list for anything you could not confirm, with what I should check manually.
4. Test output showing everything passing.
5. A short plain-language summary of the app's predictions before vs after the fixes for a 70 kg, 30 y, CYP2C19-normal patient for all five drugs (regimen, Cmax, Css,avg, alert status).

Work step by step, verify before you edit, and tell me when a source blocks you rather than guessing.
```
