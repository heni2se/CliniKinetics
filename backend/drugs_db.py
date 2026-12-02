"""
Structured Population Pharmacokinetic (PopPK) Drug Database
Simplified 2-drug model: Sertraline (antidepressant) & Methylphenidate IR (stimulant)
sharing the same linear 1-compartment oral absorption equation.
"""

from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass(frozen=True)
class DrugReference:
    authors: str
    year: int
    title: str
    journal: str
    doi: Optional[str] = None
    pmid: Optional[str] = None
    pmc_id: Optional[str] = None
    custom_url: Optional[str] = None
    access_label: str = "Free PubMed Abstract"

    @property
    def url(self) -> str:
        if self.custom_url:
            return self.custom_url
        return f"https://doi.org/{self.doi}" if self.doi else ""

    @property
    def pubmed_url(self) -> Optional[str]:
        return f"https://pubmed.ncbi.nlm.nih.gov/{self.pmid}/" if self.pmid else None

    @property
    def pmc_url(self) -> Optional[str]:
        return f"https://pmc.ncbi.nlm.nih.gov/articles/{self.pmc_id}/" if self.pmc_id else None


@dataclass(frozen=True)
class EquationVariable:
    symbol: str
    meaning: str


@dataclass(frozen=True)
class DrugEquation:
    label: str
    latex: str
    description: str
    variables: List[EquationVariable] = field(default_factory=list)


@dataclass(frozen=True)
class ParameterProvenance:
    parameter: str
    value: str
    source_location: str
    evidence_status: str  # "verified" | "unverified_paywalled" | "assumption"
    notes: Optional[str] = None


@dataclass(frozen=True)
class DrugSpec:
    id: str
    name: str
    generic_class: str
    category: str  # "antidepressant" | "stimulant"
    model_type: str  # "1comp_oral"
    formulation_type: str  # "scored_tablet"
    unit_label: str  # "tablet"
    allow_half_tablet: bool
    available_strengths_mg: List[float]
    default_strength_mg: float
    therapeutic_min_ng_ml: float
    therapeutic_max_ng_ml: float
    therapeutic_range_note: str
    toxicity_threshold_ng_ml: float
    alert_level_label: str
    alert_level_evidence_status: str
    toxicity_risk_note: str
    sleep_cutoff_ng_ml: Optional[float]
    sleep_cutoff_evidence_status: Optional[str]
    simulation_hours: int
    primary_enzyme: str
    dose_cap_note: str
    ka: float
    cl_tv_lh: float
    vd_tv_l: Optional[float] = None
    vd_per_kg_l: Optional[float] = None
    allometric_cl: bool = False
    allometric_vd: bool = False
    nonlinearity_threshold_mg: Optional[float] = None
    max_daily_dose_mg: float = 200.0
    max_single_dose_mg: Optional[float] = None
    clinical_notes: List[str] = field(default_factory=list)
    equations: List[DrugEquation] = field(default_factory=list)
    parameter_provenance: List[ParameterProvenance] = field(default_factory=list)
    references: List[DrugReference] = field(default_factory=list)


DRUGS_DB: Dict[str, DrugSpec] = {
    "sertraline": DrugSpec(
        id="sertraline",
        name="Sertraline",
        generic_class="SSRI Antidepressant",
        category="antidepressant",
        model_type="1comp_oral",
        formulation_type="scored_tablet",
        unit_label="tablet",
        allow_half_tablet=True,
        available_strengths_mg=[25.0, 50.0, 100.0],
        default_strength_mg=50.0,
        therapeutic_min_ng_ml=10.0,
        therapeutic_max_ng_ml=150.0,
        therapeutic_range_note=(
            "AGNP Consensus Therapeutic Reference Range: 10–150 ng/mL "
            "(Hiemke et al., 2018, DOI 10.1055/s-0043-116492)."
        ),
        toxicity_threshold_ng_ml=300.0,
        alert_level_label="AGNP Laboratory Alert Level",
        alert_level_evidence_status="verified",
        toxicity_risk_note=(
            "AGNP Laboratory Alert Level (> 300 ng/mL, Hiemke et al., 2018): concentrations at or above "
            "this supratherapeutic threshold prompt clinical TDM review for increased serotonergic adverse "
            "effects (agitation, tremor, diaphoresis, GI distress)."
        ),
        sleep_cutoff_ng_ml=None,
        sleep_cutoff_evidence_status=None,
        simulation_hours=336,
        primary_enzyme="CYP2C19 / CYP2D6",
        dose_cap_note="Auto-mode capped at <= 200 mg/day per FDA Zoloft prescribing label.",
        ka=0.855,
        cl_tv_lh=66.0,
        vd_per_kg_l=20.2,
        allometric_cl=False,
        allometric_vd=True,
        nonlinearity_threshold_mg=50.0,
        max_daily_dose_mg=200.0,
        max_single_dose_mg=200.0,
        clinical_notes=[
            "Chávez Castillo et al. (2024, PMID 38720595) estimated CL/F = 66 L/h and fixed ka = 0.855 h^-1 and Vd/F = 20.2 L/kg.",
            "Known model limit: at 60 kg, these parameters yield an elimination half-life of about 12.7 h (14.9 h at 70 kg), shorter than the 22–36 h seen in real patients, which increases simulated peak-to-trough swing.",
            "Alhadab & Brundage (2020, PMID 32430638) demonstrated linear kinetics at doses >= 50 mg and sub-proportional exposure only after single oral doses < 50 mg; the model uses linear first-order kinetics.",
            "AGNP therapeutic reference range (10–150 ng/mL) and laboratory alert level (300 ng/mL) follow Hiemke et al. (2018, PMID 28910830).",
            "Optimizer scoring weights (alert, target ceiling, midpoint, and tablet/dose counts) are modeling assumptions.",
        ],
        equations=[
            DrugEquation(
                label="1. Gut Absorption & Central Compartment ODEs",
                latex=r"\frac{dA_{\text{gut}}}{dt} = -k_a \cdot A_{\text{gut}}, \qquad \frac{dA_c}{dt} = k_a \cdot A_{\text{gut}} - k_e \cdot A_c",
                description=(
                    "Tracks how each swallowed tablet dissolves from the gut compartment at rate ka "
                    "and enters the central bloodstream compartment, where elimination removes it at rate ke = CL / Vd."
                ),
                variables=[
                    EquationVariable("A_gut", "Undissolved drug mass remaining in the gut (mg)"),
                    EquationVariable("A_c", "Drug mass circulating in the central compartment (mg)"),
                    EquationVariable("ka", "Fixed oral absorption rate constant (0.855 h^-1, Chávez Castillo 2024)"),
                    EquationVariable("ke", "Elimination rate constant CL / Vd (h^-1), giving half-life ln(2) / ke"),
                ],
            ),
            DrugEquation(
                label="2. Closed-Form Linear Concentration & Body Scaling",
                latex=r"C(t) = \sum_{t_d \le t} \frac{D \cdot k_a}{V_d (k_a - k_e)} \left(e^{-k_e(t - t_d)} - e^{-k_a(t - t_d)}\right) \times 1000, \qquad V_d = 20.2 \cdot W,\quad CL = 66.0",
                description=(
                    "Because the 1-compartment equations are linear, summing the exact single-dose solution across all doses "
                    "produces the exact plasma concentration C(t) in ng/mL without ODE discretization error."
                ),
                variables=[
                    EquationVariable("D, t_d", "Single dose in mg and clock time of each dose (h)"),
                    EquationVariable("W", "Patient body weight in kg (clamped to >= 30 kg)"),
                    EquationVariable("CL, Vd", "Apparent oral clearance (66.0 L/h) and volume of distribution (20.2 * W L)"),
                    EquationVariable("C(t)", "Predicted plasma concentration at time t (ng/mL)"),
                ],
            ),
        ],
        parameter_provenance=[
            ParameterProvenance(
                parameter="CL/F (Typical)",
                value="66.0 L/h",
                source_location="Chávez Castillo et al. (2024), PubMed Abstract (PMID 38720595)",
                evidence_status="verified",
                notes="Estimated population mean clearance in final NONMEM model.",
            ),
            ParameterProvenance(
                parameter="Vd/F (Weight-scaled)",
                value="20.2 L/kg × Weight",
                source_location="Chávez Castillo et al. (2024), PubMed Abstract (PMID 38720595)",
                evidence_status="verified",
                notes="Fixed literature value in source model (known limit: yields t1/2 ≈ 12.7 h at 60 kg vs 22–36 h clinically).",
            ),
            ParameterProvenance(
                parameter="ka",
                value="0.855 h^-1 (fixed)",
                source_location="Chávez Castillo et al. (2024), PubMed Abstract (PMID 38720595)",
                evidence_status="verified",
            ),
            ParameterProvenance(
                parameter="Therapeutic Window & Alert Level",
                value="10–150 ng/mL; Alert 300 ng/mL",
                source_location="Hiemke et al. (2018), AGNP Guidelines (PMID 28910830)",
                evidence_status="verified",
            ),
            ParameterProvenance(
                parameter="Max Dose Cap (<= 200 mg/day)",
                value="200 mg/day max",
                source_location="DailyMed FDA Zoloft Prescribing Label",
                evidence_status="verified",
            ),
            ParameterProvenance(
                parameter="Optimizer Scoring Weights",
                value="0.8 / 5.0 tox, 10 mid, 0.6/1.2 pill",
                source_location="CliniKinetics Regimen Objective Function",
                evidence_status="assumption",
                notes="Weights balancing Time in Target Range against overshoot, midpoint drift, and pill burden.",
            ),
        ],
        references=[
            DrugReference(
                authors="Chávez Castillo et al.",
                year=2024,
                title="Population Pharmacokinetics of Sertraline in Psychiatric and Substance Use Disorders",
                journal="The Journal of Clinical Pharmacology",
                doi="10.1002/jcph.2457",
                pmid="38720595",
                pmc_id=None,
                access_label="Free PubMed Abstract (Full text requires Wiley subscription)",
            ),
            DrugReference(
                authors="Alhadab & Brundage",
                year=2020,
                title="Population Pharmacokinetics of Sertraline in Healthy Subjects: a Model-Based Meta-analysis",
                journal="The AAPS Journal",
                doi="10.1208/s12248-020-00455-y",
                pmid="32430638",
                pmc_id=None,
                access_label="Free PubMed Abstract (Full text requires Springer subscription)",
            ),
            DrugReference(
                authors="Hiemke et al.",
                year=2018,
                title="Consensus Guidelines for Therapeutic Drug Monitoring in Neuropsychopharmacology: Update 2017",
                journal="Pharmacopsychiatry",
                doi="10.1055/s-0043-116492",
                pmid="28910830",
                pmc_id=None,
                access_label="Free PubMed Abstract (AGNP TDM Guidelines, 51:9–62)",
            ),
        ],
    ),
    "methylphenidate_ir": DrugSpec(
        id="methylphenidate_ir",
        name="Methylphenidate — Immediate Release (IR)",
        generic_class="CNS Stimulant (IR Tablet)",
        category="stimulant",
        model_type="1comp_oral",
        formulation_type="scored_tablet",
        unit_label="tablet",
        allow_half_tablet=True,
        available_strengths_mg=[5.0, 10.0, 20.0],
        default_strength_mg=10.0,
        therapeutic_min_ng_ml=7.2,
        therapeutic_max_ng_ml=11.3,
        therapeutic_range_note=(
            "AGNP TDM Task Force responder Cmax 25th–75th IQR: 7.2–11.3 ng/mL "
            "(Hagenkötter et al., 2026, PMID 41183543). Used here as a daytime design target across waking hours."
        ),
        toxicity_threshold_ng_ml=30.0,
        alert_level_label="Upper Safety Ceiling (Optimizer Guardrail)",
        alert_level_evidence_status="assumption",
        toxicity_risk_note=(
            "Upper Safety Ceiling (> 30 ng/mL, Modeling Assumption): penalized in the optimizer to limit "
            "sympathetic overstimulation (tachycardia, elevated blood pressure, agitation, insomnia)."
        ),
        sleep_cutoff_ng_ml=4.0,
        sleep_cutoff_evidence_status="assumption",
        simulation_hours=96,
        primary_enzyme="CES1 (Hepatic Carboxylesterase-1)",
        dose_cap_note="Auto-mode capped at <= 20 mg/dose and <= 60 mg/day per FDA Ritalin prescribing label.",
        ka=1.5,
        cl_tv_lh=370.0,
        vd_tv_l=1330.0,
        allometric_cl=True,
        allometric_vd=True,
        max_daily_dose_mg=60.0,
        max_single_dose_mg=20.0,
        clinical_notes=[
            "All Methylphenidate IR kinetic constants (CL = 370 × (W/70)^0.75 L/h, Vd = 1330 × (W/70) L, ka = 1.5 h^-1, t1/2 ≈ 2.49 h at 70 kg or 2.40 h at 60 kg) are modeling assumptions calibrated to match DailyMed FDA Ritalin IR adult PK (~5.1 ng/mL at 10 mg; ~10.2 ng/mL at 20 mg).",
            "Daytime design target (7.2–11.3 ng/mL) comes from the AGNP responder Cmax IQR (Hagenkötter et al., 2026, PMID 41183543).",
            "The 30 ng/mL upper safety ceiling, 4.0 ng/mL bedtime sleep cutoff, and all optimizer scoring weights are modeling assumptions.",
            "Simulated for 96 h (4 days) in 0.25 h steps; waking hours on Day 4 are scored.",
        ],
        equations=[
            DrugEquation(
                label="1. Gut Absorption & Central Compartment ODEs",
                latex=r"\frac{dA_{\text{gut}}}{dt} = -k_a \cdot A_{\text{gut}}, \qquad \frac{dA_c}{dt} = k_a \cdot A_{\text{gut}} - k_e \cdot A_c",
                description=(
                    "Uses the exact same linear 1-compartment oral absorption equations as Sertraline, "
                    "paired with rapid absorption (ka = 1.5 h^-1 assumption) and ~2.4–2.5 h elimination across 1x, 2x, or 3x daily schedules."
                ),
                variables=[
                    EquationVariable("A_gut", "Immediate-release tablet mass remaining in the gut (mg)"),
                    EquationVariable("A_c", "Systemic methylphenidate mass in blood (mg)"),
                    EquationVariable("ka", "Oral absorption rate constant (1.5 h^-1 modeling assumption)"),
                    EquationVariable("ke", "Elimination rate constant CL / Vd (h^-1)"),
                ],
            ),
            DrugEquation(
                label="2. Closed-Form Concentration & Allometric Body Scaling",
                latex=r"C(t) = \sum_{t_d \le t} \frac{D \cdot k_a}{V_d (k_a - k_e)} \left(e^{-k_e(t - t_d)} - e^{-k_a(t - t_d)}\right) \times 1000, \qquad CL = 370 \left(\frac{W}{70}\right)^{0.75},\quad V_d = 1330 \left(\frac{W}{70}\right)",
                description=(
                    "Applies 0.75 allometric clearance scaling and linear volume scaling around 70 kg "
                    "(modeling assumptions calibrated to FDA Ritalin IR exposure) and sums the closed-form solution over all scheduled doses."
                ),
                variables=[
                    EquationVariable("CL", "Individualized apparent clearance (L/h, modeling assumption)"),
                    EquationVariable("Vd", "Individualized apparent distribution volume (L, modeling assumption)"),
                    EquationVariable("W", "Patient body weight in kg (clamped to >= 30 kg)"),
                ],
            ),
        ],
        parameter_provenance=[
            ParameterProvenance(
                parameter="CL/F & Vd/F (70 kg baseline)",
                value="370.0 × (W/70)^0.75 L/h & 1330.0 × (W/70) L",
                source_location="DailyMed FDA Ritalin IR Prescribing Info Calibration",
                evidence_status="assumption",
                notes="Calibrated modeling assumption (~5.1 ng/mL at 10 mg, ~10.2 ng/mL at 20 mg, t1/2 ≈ 2.40 h at 60 kg).",
            ),
            ParameterProvenance(
                parameter="ka",
                value="1.50 h^-1",
                source_location="Modeling Assumption (Rapid IR Tablet Absorption)",
                evidence_status="assumption",
            ),
            ParameterProvenance(
                parameter="Daytime Target Range",
                value="7.2–11.3 ng/mL (IQR of Cmax)",
                source_location="Hagenkötter et al. (2026), PMID 41183543 (DOI 10.1055/a-2689-4911)",
                evidence_status="verified",
                notes="AGNP Cmax IQR used as a daytime design target.",
            ),
            ParameterProvenance(
                parameter="Upper Safety Ceiling & Sleep Cutoff",
                value="30.0 ng/mL & 4.0 ng/mL",
                source_location="Modeling Assumption (Optimizer Guardrail & Evening Taper)",
                evidence_status="assumption",
            ),
            ParameterProvenance(
                parameter="Optimizer Scoring Weights",
                value="0.8 / 5.0 tox, 8.0 sleep, 10 mid, 0.6/1.2 pill",
                source_location="CliniKinetics Regimen Objective Function",
                evidence_status="assumption",
            ),
            ParameterProvenance(
                parameter="Max Dose Cap (<= 20 mg/dose, <= 60 mg/day)",
                value="20 mg/dose; 60 mg/day max",
                source_location="DailyMed FDA Ritalin IR Prescribing Label",
                evidence_status="verified",
            ),
        ],
        references=[
            DrugReference(
                authors="U.S. Food & Drug Administration (DailyMed)",
                year=2024,
                title="Ritalin (methylphenidate hydrochloride) Tablets — Full Prescribing Information (Section 12.3 Pharmacokinetics)",
                journal="NIH National Library of Medicine DailyMed",
                custom_url="https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=Ritalin",
                access_label="Free Public FDA Prescribing Information",
            ),
            DrugReference(
                authors="Hagenkötter et al. (AGNP TDM Task Force)",
                year=2026,
                title="Therapeutic Reference Ranges for ADHD Drugs in Blood of Children and Adolescents: A Systematic Review by the AGNP TDM-Task Force",
                journal="Pharmacopsychiatry",
                doi="10.1055/a-2689-4911",
                pmid="41183543",
                pmc_id=None,
                access_label="Free PubMed Abstract (MPH Cmax IQR 7.2–11.3 ng/mL)",
            ),
        ],
    ),
}


def to_public_drug_metadata(d: DrugSpec) -> Dict:
    pk_constants = {
        "ka": d.ka,
        "cl_tv_lh": d.cl_tv_lh,
        "allometric_cl": d.allometric_cl,
        "allometric_vd": d.allometric_vd,
        "max_daily_dose_mg": d.max_daily_dose_mg,
    }
    if d.vd_per_kg_l is not None:
        pk_constants["vd_per_kg_l"] = d.vd_per_kg_l
    if d.vd_tv_l is not None:
        pk_constants["vd_tv_l"] = d.vd_tv_l
    if d.max_single_dose_mg is not None:
        pk_constants["max_single_dose_mg"] = d.max_single_dose_mg

    return {
        "id": d.id,
        "name": d.name,
        "generic_class": d.generic_class,
        "category": d.category,
        "model_type": d.model_type,
        "formulation_type": d.formulation_type,
        "unit_label": d.unit_label,
        "allow_half_tablet": d.allow_half_tablet,
        "available_strengths_mg": d.available_strengths_mg,
        "default_strength_mg": d.default_strength_mg,
        "therapeutic_min_ng_ml": d.therapeutic_min_ng_ml,
        "therapeutic_max_ng_ml": d.therapeutic_max_ng_ml,
        "therapeutic_range_note": d.therapeutic_range_note,
        "toxicity_threshold_ng_ml": d.toxicity_threshold_ng_ml,
        "alert_level_label": d.alert_level_label,
        "alert_level_evidence_status": d.alert_level_evidence_status,
        "toxicity_risk_note": d.toxicity_risk_note,
        "sleep_cutoff_ng_ml": d.sleep_cutoff_ng_ml,
        "sleep_cutoff_evidence_status": d.sleep_cutoff_evidence_status,
        "simulation_hours": d.simulation_hours,
        "primary_enzyme": d.primary_enzyme,
        "dose_cap_note": d.dose_cap_note,
        "pk_constants": pk_constants,
        "clinical_notes": d.clinical_notes,
        "equations": [
            {
                "label": eq.label,
                "latex": eq.latex,
                "description": eq.description,
                "variables": [{"symbol": v.symbol, "meaning": v.meaning} for v in eq.variables],
            }
            for eq in d.equations
        ],
        "parameter_provenance": [
            {
                "parameter": p.parameter,
                "value": p.value,
                "source_location": p.source_location,
                "evidence_status": p.evidence_status,
                "notes": p.notes,
            }
            for p in d.parameter_provenance
        ],
        "references": [
            {
                "authors": r.authors,
                "year": r.year,
                "title": r.title,
                "journal": r.journal,
                "doi": r.doi,
                "url": r.url,
                "pmid": r.pmid,
                "pubmed_url": r.pubmed_url,
                "pmc_url": r.pmc_url,
                "access_label": r.access_label,
            }
            for r in d.references
        ],
    }
