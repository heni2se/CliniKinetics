export type DrugCategory = 'antidepressant' | 'stimulant';

export type OptimizationMode =
  | 'auto_calculate_optimal_dose'
  | 'simulate_selected_strength';

export type EvidenceStatus = 'verified' | 'unverified_paywalled' | 'assumption';

export interface ParameterProvenance {
  parameter: string;
  value: string;
  source_location: string;
  evidence_status: EvidenceStatus;
  notes?: string;
}

export interface DrugReference {
  authors: string;
  year: number;
  title: string;
  journal: string;
  doi?: string | null;
  url: string;
  pmid?: string | null;
  pubmed_url?: string | null;
  pmc_url?: string | null;
  access_label: string;
}

export interface EquationVariable {
  symbol: string;
  meaning: string;
}

export interface DrugEquation {
  label: string;
  latex: string;
  description: string;
  variables: EquationVariable[];
}

export interface DrugPkConstants {
  ka: number;
  cl_tv_lh: number;
  vd_per_kg_l?: number;
  vd_tv_l?: number;
  allometric_cl: boolean;
  allometric_vd: boolean;
  max_daily_dose_mg: number;
  max_single_dose_mg?: number;
}

export interface DrugMetadata {
  id: string;
  name: string;
  generic_class: string;
  category: DrugCategory;
  model_type: '1comp_oral';
  formulation_type: 'scored_tablet';
  unit_label: 'tablet';
  allow_half_tablet: boolean;
  available_strengths_mg: number[];
  default_strength_mg: number;
  therapeutic_min_ng_ml: number;
  therapeutic_max_ng_ml: number;
  therapeutic_range_note: string;
  toxicity_threshold_ng_ml: number;
  alert_level_label: string;
  alert_level_evidence_status: EvidenceStatus;
  toxicity_risk_note: string;
  sleep_cutoff_ng_ml: number | null;
  sleep_cutoff_evidence_status?: EvidenceStatus | null;
  simulation_hours: number;
  primary_enzyme: string;
  dose_cap_note: string;
  pk_constants: DrugPkConstants;
  clinical_notes: string[];
  equations: DrugEquation[];
  parameter_provenance: ParameterProvenance[];
  references: DrugReference[];
}

export interface SimulationRequest {
  drug_id: string;
  selected_strength_mg: number;
  patient_weight_kg: number;
  wake_time: string; // HH:MM (24h)
  bed_time: string;  // HH:MM (24h)
  optimization_mode: OptimizationMode;
}

export interface TimeSeriesPoint {
  time_h: number;
  clock_time: string;
  day_index: number;
  concentration_ng_ml: number;
}

export interface ScheduleDoseItem {
  clock_time: string;
  offset_hours_from_wake: number;
  dose_mg: number;
  strength_mg: number;
  unit_count: number;
  unit_label: string;
  instruction: string;
  predicted_tmax_clock: string;
  predicted_cmax_ng_ml: number;
  coverage_window: string;
}

export interface CovariateConstant {
  symbol: string;
  name: string;
  value: string;
  unit: string;
  note: string;
  evidence_status?: EvidenceStatus;
}

export interface PKMetrics {
  cmax_ng_ml: number;
  cmin_ng_ml: number;
  css_avg_ng_ml: number;
  ttr_pct: number;
  tmax_hours: number;
  peak_effect_clock: string;
  half_life_hours: number;
  bedtime_concentration_ng_ml: number | null;
  sleep_cutoff_met: boolean | null;
  analytical_target_dose_mg: number;
}

export interface ToxicityAnalysis {
  status: 'safe' | 'elevated' | 'toxic_risk';
  predicted_cmax_ng_ml: number;
  therapeutic_max_ng_ml: number;
  toxicity_threshold_ng_ml: number;
  alert_level_label: string;
  safety_margin_ratio: number;
  headroom_ng_ml: number;
  risk_summary: string;
}

export interface RegimenSummary {
  total_daily_dose_mg: number;
  doses_per_day: number;
  regimen_label: string;
  optimization_rationale: string;
}

export interface SimulationResponse {
  drug: DrugMetadata;
  request: SimulationRequest;
  regimen: RegimenSummary;
  metrics: PKMetrics;
  toxicity_analysis: ToxicityAnalysis;
  schedule: ScheduleDoseItem[];
  warnings: string[];
  active_constants: CovariateConstant[];
  time_series: TimeSeriesPoint[];
}
