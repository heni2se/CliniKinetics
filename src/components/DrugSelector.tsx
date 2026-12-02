import { useEffect, useState } from 'react';
import { Info, Minus, Plus, RefreshCw } from 'lucide-react';
import { TimePicker, type TimePreset } from './TimePicker';
import type { DrugCategory, DrugMetadata, SimulationRequest } from '../types/pk';

interface DrugSelectorProps {
  drugs: DrugMetadata[];
  request: SimulationRequest;
  loading: boolean;
  onChange: (next: SimulationRequest) => void;
  onRunSimulation: () => void;
  embedded?: boolean;
}

const WEIGHT_PRESETS = [55, 70, 85, 100];
const WAKE_TIME_PRESETS: TimePreset[] = [
  { label: '6:00 AM', value: '06:00' },
  { label: '7:00 AM', value: '07:00' },
  { label: '8:00 AM', value: '08:00' },
];
const BED_TIME_PRESETS: TimePreset[] = [
  { label: '9:00 PM', value: '21:00' },
  { label: '10:00 PM', value: '22:00' },
  { label: '11:00 PM', value: '23:00' },
];

function StepHeading({ step, title }: { step: number; title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-display tabular-nums font-bold rounded-full shrink-0 bg-[var(--panel-accent)] text-[var(--white)]">
        {step}
      </span>
      <h2 className="font-display text-[15px] font-bold tracking-tight text-[var(--panel-heading)]">
        {title}
      </h2>
    </div>
  );
}

export function DrugSelector({
  drugs,
  request,
  loading,
  onChange,
  onRunSimulation,
  embedded = false,
}: DrugSelectorProps) {
  const [showMedInfo, setShowMedInfo] = useState<boolean>(false);
  const [showStrengthInfo, setShowStrengthInfo] = useState<boolean>(false);
  const [weightDraft, setWeightDraft] = useState<string>(String(request.patient_weight_kg));

  useEffect(() => {
    setWeightDraft(String(request.patient_weight_kg));
  }, [request.patient_weight_kg]);

  const activeDrug = drugs.find((d) => d.id === request.drug_id) ?? drugs[0];
  const activeCategory: DrugCategory = activeDrug?.category ?? 'antidepressant';
  const isAutoMode = request.optimization_mode === 'auto_calculate_optimal_dose';

  const handleCategorySwitch = (cat: DrugCategory) => {
    if (cat === activeCategory) return;
    const firstInCat = drugs.find((d) => d.category === cat);
    if (firstInCat) {
      onChange({
        ...request,
        drug_id: firstInCat.id,
        selected_strength_mg: firstInCat.default_strength_mg,
      });
    }
  };

  const commitWeight = (raw: string) => {
    const parsed = Number(raw);
    const clamped = Number.isFinite(parsed)
      ? Math.max(30, Math.min(200, Math.round(parsed)))
      : request.patient_weight_kg;
    setWeightDraft(String(clamped));
    if (clamped !== request.patient_weight_kg) {
      onChange({ ...request, patient_weight_kg: clamped });
    }
  };

  const stepWeight = (delta: number) => {
    const next = Math.max(30, Math.min(200, request.patient_weight_kg + delta));
    setWeightDraft(String(next));
    onChange({ ...request, patient_weight_kg: next });
  };

  return (
    <aside
      className={
        embedded
          ? 'w-full flex flex-col border-t border-[var(--panel-divider)]'
          : 'ck-left-panel w-full flex flex-col overflow-hidden lg:max-h-[calc(100vh-5.5rem)]'
      }
    >
      {/* Single Scrollable Panel Body */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div className="ck-scrollbar p-5 space-y-5 lg:overflow-y-auto pb-6">
          {/* STEP 1: MEDICATION */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <StepHeading step={1} title="Medication" />
              {activeDrug && (
                <button
                  type="button"
                  onClick={() => setShowMedInfo((v) => !v)}
                  aria-expanded={showMedInfo}
                  aria-label="Medication formulation details"
                  className="ck-focus inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--panel-text-muted)] hover:text-[var(--panel-heading)] px-2.5 py-1 rounded-full hover:bg-[var(--panel-input-bg)]/80 transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Info</span>
                </button>
              )}
            </div>

            {/* Category Pill Toggle */}
            <div
              role="tablist"
              aria-label="Medication category"
              className="grid grid-cols-2 gap-1 p-1 bg-[var(--panel-input-bg)] rounded-full border border-[var(--panel-input-border)]"
            >
              {(['antidepressant', 'stimulant'] as DrugCategory[]).map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleCategorySwitch(cat)}
                    className={`ck-focus min-h-[38px] py-1.5 px-2.5 text-[13.5px] font-semibold rounded-full transition-all duration-200 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--panel-accent)] text-[var(--white)] shadow-[var(--ck-shadow-sm)]'
                        : 'text-[var(--panel-text-muted)] hover:text-[var(--panel-heading)]'
                    }`}
                  >
                    {cat === 'antidepressant' ? 'Antidepressants' : 'Stimulants'}
                  </button>
                );
              })}
            </div>

            {/* Selected Medication (single drug per category) */}
            {activeDrug && (
              <div className="w-full px-3.5 py-2.5 bg-[var(--panel-input-bg)] border border-[var(--panel-input-border)] rounded-[12px]">
                <div className="text-[15px] font-semibold text-[var(--ink)] leading-snug">
                  {activeDrug.name}
                </div>
                <div className="mt-1 text-[13px] leading-[1.45] text-[var(--panel-text-muted)]">
                  Scored tablet (0.5× splitting allowed)
                </div>
              </div>
            )}

            {showMedInfo && activeDrug && (
              <div className="rounded-[14px] bg-[var(--panel-input-bg)] border border-[var(--panel-input-border)] p-3.5 text-[15px] text-[var(--slate)] leading-[1.55] space-y-1">
                <div className="font-bold text-[var(--panel-heading)]">
                  {activeDrug.generic_class}
                </div>
                <p>
                  Scored tablet formulation permits 0.5× half-tablet dosing increments on a unified 1-compartment oral absorption model.
                </p>
              </div>
            )}

            {/* Strength & Auto-Select */}
            {activeDrug && (
              <div className="space-y-2.5 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-[var(--ink)]">
                      Tablet Strength
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowStrengthInfo((v) => !v)}
                      aria-expanded={showStrengthInfo}
                      aria-label="Strength optimization info"
                      className="ck-focus text-[var(--panel-text-muted)] hover:text-[var(--panel-heading)] p-1 rounded-full cursor-pointer"
                    >
                      <Info className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAutoMode}
                    onClick={() =>
                      onChange({
                        ...request,
                        optimization_mode: isAutoMode
                          ? 'simulate_selected_strength'
                          : 'auto_calculate_optimal_dose',
                      })
                    }
                    className="ck-focus flex items-center gap-2 text-sm font-semibold text-[var(--panel-heading)] cursor-pointer whitespace-nowrap rounded-full"
                  >
                    <span>Auto</span>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                        isAutoMode ? 'bg-[var(--panel-accent)]' : 'bg-[var(--panel-track)]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-[var(--white)] shadow-xs transition ${
                          isAutoMode ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                {showStrengthInfo && (
                  <div className="rounded-[14px] bg-[var(--panel-input-bg)] border border-[var(--panel-input-border)] p-3.5 text-[15px] text-[var(--slate)] leading-[1.55]">
                    When Auto is enabled, the optimizer selects the best discrete strength for your weight and routine ({activeDrug.dose_cap_note}). Click any strength below to simulate it manually.
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {activeDrug.available_strengths_mg.map((mg) => {
                    const isSelected = !isAutoMode && request.selected_strength_mg === mg;
                    return (
                      <button
                        key={mg}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...request,
                            optimization_mode: 'simulate_selected_strength',
                            selected_strength_mg: mg,
                          })
                        }
                        className={`ck-focus min-h-[36px] px-3.5 py-1 text-sm tabular-nums font-semibold rounded-full border transition-all duration-150 whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--panel-accent)] text-[var(--white)] border-[var(--panel-accent)] shadow-[var(--ck-shadow-sm)]'
                            : 'bg-[var(--panel-input-bg)] text-[var(--ink)] border-[var(--panel-input-border)] hover:border-[var(--panel-accent)]'
                        }`}
                      >
                        {mg}{' '}
                        <span
                          className={`text-xs font-normal ${
                            isSelected ? 'text-[var(--white)]/90' : 'text-[var(--slate)]'
                          }`}
                        >
                          mg
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* STEP 2: BODY WEIGHT */}
          <section className="pt-5 border-t border-[var(--panel-divider)] space-y-4">
            <StepHeading step={2} title="Body Weight" />

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="weight-input"
                  className="text-sm font-semibold text-[var(--ink)]"
                >
                  Weight{' '}
                  <span className="text-[13px] font-normal tabular-nums text-[var(--slate)]">
                    (30–200 <span className="text-xs">kg</span>)
                  </span>
                </label>
                <span className="text-[13.5px] text-[var(--panel-text-muted)] font-medium tabular-nums">
                  ~{Math.round(request.patient_weight_kg * 2.20462)}{' '}
                  <span className="text-xs font-normal text-[var(--slate)]">lbs</span>
                </span>
              </div>

              <div className="flex items-stretch gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease weight by 1 kg"
                  disabled={request.patient_weight_kg <= 30}
                  onClick={() => stepWeight(-1)}
                  className="ck-focus min-h-[42px] min-w-[42px] flex items-center justify-center bg-[var(--panel-input-bg)] hover:border-[var(--panel-accent)] disabled:opacity-40 text-[var(--panel-heading)] border border-[var(--panel-input-border)] rounded-full transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>

                <div className="relative flex-1">
                  <input
                    id="weight-input"
                    type="number"
                    inputMode="numeric"
                    min={30}
                    max={200}
                    step={1}
                    value={weightDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setWeightDraft(raw);
                      const parsed = Number(raw);
                      if (raw !== '' && Number.isFinite(parsed) && parsed >= 30 && parsed <= 200) {
                        onChange({ ...request, patient_weight_kg: Math.round(parsed) });
                      }
                    }}
                    onBlur={(e) => commitWeight(e.target.value)}
                    className="ck-focus w-full min-h-[42px] pl-3 pr-9 py-1.5 text-center text-[15px] tabular-nums font-bold text-[var(--ink)] bg-[var(--panel-input-bg)] border border-[var(--panel-input-border)] rounded-[12px]"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-normal text-[var(--slate-muted)]">
                    kg
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Increase weight by 1 kg"
                  disabled={request.patient_weight_kg >= 200}
                  onClick={() => stepWeight(1)}
                  className="ck-focus min-h-[42px] min-w-[42px] flex items-center justify-center bg-[var(--panel-input-bg)] hover:border-[var(--panel-accent)] disabled:opacity-40 text-[var(--panel-heading)] border border-[var(--panel-input-border)] rounded-full transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {WEIGHT_PRESETS.map((kg) => {
                  const active = request.patient_weight_kg === kg;
                  return (
                    <button
                      key={kg}
                      type="button"
                      onClick={() => {
                        setWeightDraft(String(kg));
                        onChange({ ...request, patient_weight_kg: kg });
                      }}
                      className={`ck-focus min-h-[34px] px-1.5 py-1 text-[13px] tabular-nums font-semibold rounded-full border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--panel-accent)] text-[var(--white)] border-[var(--panel-accent)] shadow-[var(--ck-shadow-sm)]'
                          : 'bg-[var(--panel-input-bg)] text-[var(--ink)] border-[var(--panel-input-border)] hover:border-[var(--panel-accent)]'
                      }`}
                    >
                      {kg}{' '}
                      <span
                        className={`text-[11px] font-normal ${
                          active ? 'text-[var(--white)]/90' : 'text-[var(--slate)]'
                        }`}
                      >
                        kg
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* STEP 3: DAILY ROUTINE */}
          <section className="pt-5 border-t border-[var(--panel-divider)] space-y-3.5">
            <StepHeading step={3} title="Daily Routine" />

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="wake-time"
                  className="block text-sm font-semibold text-[var(--ink)]"
                >
                  Wake-up Time
                </label>
                <TimePicker
                  id="wake-time"
                  label="Wake-up Time"
                  value={request.wake_time}
                  onChange={(next) => onChange({ ...request, wake_time: next })}
                  presets={WAKE_TIME_PRESETS}
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="bed-time"
                  className="block text-sm font-semibold text-[var(--ink)]"
                >
                  Target Bedtime
                </label>
                <TimePicker
                  id="bed-time"
                  label="Target Bedtime"
                  value={request.bed_time}
                  onChange={(next) => onChange({ ...request, bed_time: next })}
                  presets={BED_TIME_PRESETS}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Scroll Fade Gradient above Sticky Button */}
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none h-7 -mt-7 relative z-10 bg-gradient-to-t from-[var(--panel-bg-solid)] via-[var(--panel-bg-solid)]/80 to-transparent"
        />
      </div>

      {/* Sticky Bottom CTA inside Panel */}
      <div className="sticky bottom-0 z-20 px-5 pt-2.5 pb-4 bg-[var(--panel-bg-solid)] border-t border-[var(--panel-divider)]">
        <button
          type="button"
          onClick={onRunSimulation}
          disabled={loading}
          className="ck-focus w-full min-h-[46px] py-2.5 px-5 bg-[var(--panel-accent)] hover:bg-[var(--panel-accent-hover)] disabled:opacity-60 text-[var(--white)] text-[15px] font-semibold rounded-full shadow-[var(--ck-shadow-sm)] transition-all duration-200 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{loading ? 'Calculating Schedule...' : 'Calculate Dosage & Schedule'}</span>
        </button>
      </div>
    </aside>
  );
}
