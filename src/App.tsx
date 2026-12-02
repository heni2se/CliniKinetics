import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarClock,
  ChevronDown,
  FlaskConical,
  HelpCircle,
  Pill,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { DisclaimerBanner } from './components/DisclaimerBanner';
import { DrugSelector } from './components/DrugSelector';
import { LandingPage } from './components/LandingPage';
import { Mascot } from './components/Mascot';
import { PKChart } from './components/PKChart';
import { ReferencePanel } from './components/ReferencePanel';
import { ScheduleCard } from './components/ScheduleCard';
import type { DrugMetadata, SimulationRequest, SimulationResponse } from './types/pk';

const ACK_STORAGE_KEY = 'clinikinetics_disclaimer_ack_v1';
const HOWTO_STORAGE_KEY = 'clinikinetics_howto_dismissed_v1';

const DEFAULT_REQUEST: SimulationRequest = {
  drug_id: 'sertraline',
  selected_strength_mg: 50,
  patient_weight_kg: 70,
  wake_time: '07:30',
  bed_time: '22:30',
  optimization_mode: 'auto_calculate_optimal_dose',
};

type ResultsTab = 'schedule' | 'scientific';
type AppView = 'landing' | 'simulator';

export default function App() {
  const [view, setView] = useState<AppView>('landing');
  const [acknowledged, setAcknowledged] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ACK_STORAGE_KEY) === 'accepted';
    } catch {
      return false;
    }
  });
  const [showDisclaimerModal, setShowDisclaimerModal] = useState<boolean>(() => !acknowledged);

  const [drugs, setDrugs] = useState<DrugMetadata[]>([]);
  const [request, setRequest] = useState<SimulationRequest>(DEFAULT_REQUEST);
  const [result, setResult] = useState<SimulationResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ResultsTab>('schedule');
  const [mobileInputsOpen, setMobileInputsOpen] = useState<boolean>(false);
  const [howToDismissed, setHowToDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HOWTO_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const abortRef = useRef<AbortController | null>(null);

  const handleAcknowledge = () => {
    try {
      localStorage.setItem(ACK_STORAGE_KEY, 'accepted');
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setAcknowledged(true);
    setShowDisclaimerModal(false);
  };

  const handleDismissHowTo = () => {
    try {
      localStorage.setItem(HOWTO_STORAGE_KEY, 'true');
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setHowToDismissed(true);
  };

  const handleRestoreHowTo = () => {
    try {
      localStorage.removeItem(HOWTO_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setHowToDismissed(false);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/drugs')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load drug database');
        return res.json() as Promise<DrugMetadata[]>;
      })
      .then((list) => {
        if (active) setDrugs(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to fetch drug parameters');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const executeSimulation = useCallback(async (reqToRun: SimulationRequest) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reqToRun),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || `Simulation error (${res.status})`);
      }
      const data = (await res.json()) as SimulationResponse;
      setResult(data);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Simulation failed');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      executeSimulation(request);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [request, executeSimulation]);

  const handleRunSimulation = () => {
    executeSimulation(request);
    setMobileInputsOpen(false);
  };

  const activeDrugName =
    drugs.find((d) => d.id === request.drug_id)?.name ?? result?.drug.name ?? 'Medication';

  return (
    <div id="top" className="relative min-h-screen text-[var(--ck-text-primary)] flex flex-col">
      {/* Decorative Soft Blue Blurred Blobs Behind Content */}
      <div className="ck-bg-blobs" aria-hidden="true">
        <div className="ck-blob ck-blob-1" />
        <div className="ck-blob ck-blob-2" />
        <div className="ck-blob ck-blob-3" />
      </div>

      <DisclaimerBanner
        acknowledged={acknowledged}
        showModal={showDisclaimerModal}
        onAcknowledge={handleAcknowledge}
      />

      {/* Sticky Glass Header */}
      <header
        className={`sticky top-0 z-30 border-b transition-colors duration-200 ${
          view === 'landing' ? 'ck-glass-bar-hero' : 'ck-glass-bar'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              setView('landing');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="CliniKinetics Home"
            className={`ck-focus inline-flex items-center gap-2.5 text-[length:var(--ck-text-base)] font-bold tracking-tight whitespace-nowrap shrink-0 rounded-full pr-2 py-0.5 cursor-pointer ${
              view === 'landing' ? 'text-white' : 'text-[var(--blue-900)]'
            }`}
          >
            <Mascot pose="default" size={32} animated={false} />
            <span>CliniKinetics</span>
          </button>

          <div className="flex items-center gap-2.5 shrink-0">
            {view === 'landing' && (
              <button
                type="button"
                onClick={() => {
                  setView('simulator');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="ck-focus min-h-[36px] px-4 py-1.5 text-[length:var(--ck-text-xs)] font-semibold text-[#030E50] bg-white hover:bg-[#C3D7FC] rounded-full shadow-[var(--ck-shadow-sm)] transition-colors whitespace-nowrap cursor-pointer"
              >
                Launch Simulator
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDisclaimerModal(true)}
              className={`ck-focus min-h-[36px] px-4 py-1.5 text-[length:var(--ck-text-xs)] font-semibold rounded-full shadow-[var(--ck-shadow-sm)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'landing'
                  ? 'text-white bg-[#030E50]/85 border border-white/25 hover:bg-[#030E50]'
                  : 'text-[var(--white)] bg-[var(--ink)] hover:bg-[var(--blue-900)]'
              }`}
            >
              Clinical Disclaimer
            </button>
          </div>
        </div>
      </header>

      {view === 'landing' ? (
        <LandingPage
          onLaunchSimulator={() => {
            setView('simulator');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenDisclaimer={() => setShowDisclaimerModal(true)}
        />
      ) : (
        <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col lg:flex-row items-start gap-5 lg:gap-6">
        {/* Mobile Collapsible Top Inputs Panel */}
        <div className="w-full lg:hidden no-print">
          <div className="ck-left-panel overflow-hidden">
            <button
              type="button"
              aria-expanded={mobileInputsOpen}
              onClick={() => setMobileInputsOpen((v) => !v)}
              className="ck-focus w-full px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--panel-input-bg)]/35 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <SlidersHorizontal
                  className="w-4 h-4 text-[var(--panel-accent)] shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-[length:var(--ck-text-sm)] font-semibold text-[var(--panel-heading)] truncate">
                    Inputs · {activeDrugName}
                  </div>
                  <div className="text-[13.5px] text-[var(--panel-text-muted)] tabular-nums truncate">
                    {request.patient_weight_kg} kg · Wake {request.wake_time} · Bed {request.bed_time}
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--panel-text-muted)] shrink-0">
                <span>{mobileInputsOpen ? 'Hide' : 'Edit'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    mobileInputsOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            {mobileInputsOpen && (
              <>
                {drugs.length > 0 ? (
                  <DrugSelector
                    drugs={drugs}
                    request={request}
                    loading={loading}
                    onChange={setRequest}
                    onRunSimulation={handleRunSimulation}
                    embedded
                  />
                ) : (
                  <div className="border-t border-[var(--panel-divider)] p-6 flex flex-col items-center text-center gap-3">
                    <Mascot pose="thinking" size={64} />
                    <p className="text-sm text-[var(--panel-text-muted)]">
                      Loading medication database...
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Desktop Sticky Single-Color Input Sidebar */}
        <div className="hidden lg:block lg:w-[372px] shrink-0 lg:sticky lg:top-20">
          {drugs.length > 0 ? (
            <DrugSelector
              drugs={drugs}
              request={request}
              loading={loading}
              onChange={setRequest}
              onRunSimulation={handleRunSimulation}
            />
          ) : (
            <div className="ck-left-panel p-6 flex flex-col items-center text-center gap-3">
              <Mascot pose="thinking" size={64} />
              <p className="text-sm text-[var(--panel-text-muted)]">
                Loading medication database...
              </p>
            </div>
          )}
        </div>

        {/* Main Content Column */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Results Header Row: Primary Pill Tab Switcher + Restore How-to-use Link */}
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div
              role="tablist"
              aria-label="Simulation output view"
              className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-[var(--ck-bg-surface)] backdrop-blur-lg border border-[var(--ck-border)] rounded-full shadow-[var(--ck-shadow-sm)] w-full sm:w-fit"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'schedule'}
                onClick={() => setActiveTab('schedule')}
                className={`ck-focus inline-flex items-center justify-center gap-2 px-5 py-2 text-[length:var(--ck-text-sm)] font-semibold rounded-full transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  activeTab === 'schedule'
                    ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-[var(--ck-shadow-sm)]'
                    : 'text-[var(--ck-text-secondary)] hover:text-[var(--blue-900)] hover:bg-[var(--ck-accent-soft)]'
                }`}
              >
                <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Dosage &amp; Daily Schedule</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'scientific'}
                onClick={() => setActiveTab('scientific')}
                className={`ck-focus inline-flex items-center justify-center gap-2 px-5 py-2 text-[length:var(--ck-text-sm)] font-semibold rounded-full transition-all duration-200 whitespace-nowrap cursor-pointer ${
                  activeTab === 'scientific'
                    ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-[var(--ck-shadow-sm)]'
                    : 'text-[var(--ck-text-secondary)] hover:text-[var(--blue-900)] hover:bg-[var(--ck-accent-soft)]'
                }`}
              >
                <FlaskConical className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Scientific Model</span>
              </button>
            </div>

            {howToDismissed && (
              <button
                type="button"
                onClick={handleRestoreHowTo}
                className="ck-focus inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--blue-700)] hover:text-[var(--blue-900)] underline underline-offset-4 px-2 py-1 rounded-full cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>How to use</span>
              </button>
            )}
          </div>

          {/* Slim Dismissible How-to-use Guide Strip */}
          {!howToDismissed && (
            <div
              role="region"
              aria-label="How to use this simulator"
              className="ck-subcard px-4 py-3 flex items-start sm:items-center justify-between gap-3 no-print"
            >
              <ol className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 md:gap-5 flex-1 min-w-0 text-[13.5px] text-[#0B1020]">
                <li className="flex items-center gap-2 min-w-0 md:shrink-0">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#2875FB] text-white text-xs font-bold tabular-nums shrink-0">
                    1
                  </span>
                  <Pill className="w-4 h-4 text-[#2875FB] shrink-0" aria-hidden="true" />
                  <span className="font-medium leading-snug">Pick a medication</span>
                </li>
                <li className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#0D9488] text-white text-xs font-bold tabular-nums shrink-0">
                    2
                  </span>
                  <SlidersHorizontal className="w-4 h-4 text-[#0D9488] shrink-0" aria-hidden="true" />
                  <span className="font-medium leading-snug">
                    Enter weight and your daily routine
                  </span>
                </li>
                <li className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#1E3FB2] text-white text-xs font-bold tabular-nums shrink-0">
                    3
                  </span>
                  <RefreshCw className="w-4 h-4 text-[#1E3FB2] shrink-0" aria-hidden="true" />
                  <span className="font-medium leading-snug">
                    Press &ldquo;Calculate Dosage &amp; Schedule&rdquo;
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={handleDismissHowTo}
                aria-label="Dismiss how to use guide"
                className="ck-focus min-h-[32px] min-w-[32px] flex items-center justify-center rounded-full text-[#475569] hover:text-[#030E50] hover:bg-white/75 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="ck-card p-4 border-[var(--status-alert-border)] bg-[var(--status-alert-bg)] text-[length:var(--ck-text-sm)] text-[var(--status-alert-text)]"
            >
              {error}
            </div>
          )}

          {result ? (
            <>
              {activeTab === 'schedule' && <ScheduleCard data={result} />}
              {activeTab === 'scientific' && (
                <div className="space-y-5">
                  <PKChart data={result} />
                  <ReferencePanel data={result} />
                </div>
              )}
            </>
          ) : (
            <div className="ck-card p-10 flex flex-col items-center justify-center text-center gap-4">
              <Mascot pose="thinking" size={88} />
              <div className="space-y-1 max-w-sm">
                <div className="text-[length:var(--ck-text-base)] font-bold tracking-tight text-[var(--blue-900)]">
                  {loading ? 'Simulating Pharmacokinetic Profile' : 'Ready to Simulate'}
                </div>
                <p className="text-[length:var(--ck-text-xs)] text-[var(--ck-text-secondary)] leading-relaxed">
                  {loading
                    ? 'Solving compartmental equations and evaluating discrete schedule options...'
                    : 'Choose a medication and patient profile on the left to view modeled timing.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
      )}
    </div>
  );
}
