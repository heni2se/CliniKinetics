import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Info,
  ShieldAlert,
  UserRound,
  X,
} from 'lucide-react';

interface DisclaimerBannerProps {
  acknowledged: boolean;
  showModal: boolean;
  onAcknowledge: () => void;
}

export const DISCLAIMER_TEXT =
  'EDUCATIONAL & COMPUTATIONAL MODELING ONLY: This simulation estimates pharmacokinetic profiles based on population averages. Licensed physicians and prescribing doctors are the sole primary reference for medical dosing, titration, and treatment decisions. Never adjust or start medication based on this software.';

export function DisclaimerBanner({
  acknowledged: _acknowledged,
  showModal,
  onAcknowledge,
}: DisclaimerBannerProps) {
  const [techOpen, setTechOpen] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (showModal && !wasOpenRef.current) {
      previousFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setTechOpen(false);
      window.requestAnimationFrame(() => {
        dialogRef.current?.focus();
      });
    } else if (!showModal && wasOpenRef.current) {
      const prev = previousFocusRef.current;
      previousFocusRef.current = null;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    }
    wasOpenRef.current = showModal;
  }, [showModal]);

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !dialogRef.current) return;

    const candidates = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => {
      if (el.closest('[aria-hidden="true"]')) return false;
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });

    if (candidates.length === 0) {
      e.preventDefault();
      return;
    }

    const first = candidates[0];
    const last = candidates[candidates.length - 1];
    const active = document.activeElement as HTMLElement | null;

    if (e.shiftKey) {
      if (active === first || active === dialogRef.current || !dialogRef.current.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialogRef.current.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="Clinical safety disclaimer"
        className="relative z-30 block w-full border-b border-[var(--ck-border)] bg-[var(--ck-bg-subtle)] text-[var(--ck-text-primary)] px-4"
      >
        <div className="max-w-[1440px] mx-auto min-h-[36px] py-1.5 flex items-start sm:items-center gap-2 text-[length:var(--ck-text-xs)]">
          <AlertTriangle
            className="w-3.5 h-3.5 text-[var(--blue-700)] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <p className="font-medium text-[var(--ck-text-secondary)] leading-snug w-full">
            <span className="font-semibold text-[var(--blue-900)]">
              Educational modeling only:
            </span>{' '}
            Not medical advice, diagnosis, or prescription. Licensed physicians are the sole primary reference.
          </p>
        </div>
      </div>

      {showModal && (
        <div
          className="ck-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#030E50]/40 backdrop-blur-sm p-3 sm:p-4"
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="clinical-disclaimer-title"
            aria-describedby="clinical-disclaimer-main"
            tabIndex={-1}
            onKeyDown={handleDialogKeyDown}
            className="ck-modal-panel w-full sm:max-w-2xl bg-[var(--ck-bg-opaque)] backdrop-blur-xl border border-[var(--ck-border)] rounded-[var(--ck-radius-lg)] shadow-[var(--ck-shadow-lg)] overflow-hidden max-h-[90vh] flex flex-col focus:outline-none"
          >
            {/* Header with shield icon tile, title, muted subtitle, and accessible close button */}
            <div className="flex items-start justify-between gap-3 px-5 sm:px-6 py-4 sm:py-5 border-b border-[var(--ck-border-subtle)] bg-[var(--ck-bg-subtle)] shrink-0">
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-[14px] bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="clinical-disclaimer-title"
                    className="font-display text-[20px] sm:text-[22px] font-bold tracking-tight text-[var(--blue-900)] leading-snug"
                  >
                    Clinical Safety &amp; Modeling Disclaimer
                  </h2>
                  <p className="text-sm text-[#475569] mt-0.5 leading-snug">
                    Please read before using the simulator
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onAcknowledge}
                aria-label="Acknowledge and close disclaimer"
                className="ck-focus min-h-[44px] min-w-[44px] flex items-center justify-center text-[#475569] hover:text-[var(--blue-900)] rounded-full hover:bg-[var(--ck-accent-soft)] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="ck-scrollbar p-5 sm:p-6 space-y-5 overflow-y-auto min-h-0 flex-1">
              {/* Highlighted Amber Notice Callout */}
              <div className="flex items-start gap-3 p-4 sm:p-5 rounded-[16px] bg-[var(--notice-bg)] border border-[var(--notice-border)]">
                <Info
                  className="w-5 h-5 shrink-0 text-[var(--notice-icon)] mt-1"
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <p
                  id="clinical-disclaimer-main"
                  className="text-[17px] sm:text-[18px] leading-[1.6] text-[var(--blue-900)] font-medium min-w-0"
                >
                  <strong className="font-bold">
                    EDUCATIONAL &amp; COMPUTATIONAL MODELING ONLY:
                  </strong>{' '}
                  This simulation estimates pharmacokinetic profiles based on population averages.
                  Licensed physicians and prescribing doctors are the sole primary reference for
                  medical dosing, titration, and treatment decisions. Never adjust or start
                  medication based on this software.
                </p>
              </div>

              {/* Plain-English Key Points */}
              <ul className="space-y-3.5 text-[15px] sm:text-[16px] leading-[1.55] text-[#1E293B]">
                <li className="flex items-start gap-3">
                  <span
                    className="w-6 h-6 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <Info className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    These results are estimates based on average patient data, not your personal
                    health.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span
                    className="w-6 h-6 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#1E3FB2] flex items-center justify-center shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    Things like kidney or liver problems, other medicines, food, and missed doses
                    are not included.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span
                    className="w-6 h-6 rounded-full bg-[#EAF1FF] border border-[#C3D7FC] text-[#0D9488] flex items-center justify-center shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    <UserRound className="w-3.5 h-3.5" />
                  </span>
                  <span>
                    Always talk to a licensed doctor or pharmacist before starting, changing,
                    splitting, or stopping any medication.
                  </span>
                </li>
              </ul>

              {/* Collapsed-by-default Technical Details Toggle */}
              <div className="border-t border-[var(--ck-border-subtle)] pt-3.5">
                <button
                  type="button"
                  aria-expanded={techOpen}
                  aria-controls="disclaimer-tech-details"
                  onClick={() => setTechOpen((open) => !open)}
                  className="ck-focus inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--blue-700)] hover:text-[var(--blue-900)] py-1.5 px-2 -ml-2 rounded-full transition-colors cursor-pointer"
                >
                  <span>Learn the technical details</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform duration-200 ${
                      techOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <div
                  id="disclaimer-tech-details"
                  data-open={techOpen ? 'true' : 'false'}
                  aria-hidden={!techOpen}
                  className="ck-collapse-grid"
                >
                  <div className="ck-collapse-inner">
                    <ul className="mt-2.5 p-4 rounded-[14px] bg-[var(--ck-bg-subtle)] border border-[var(--ck-border-subtle)] space-y-2.5 text-sm leading-relaxed text-[#334155] list-disc pl-8">
                      <li>
                        Simulated curves represent closed-form linear 1-compartment oral pharmacokinetic
                        solutions derived from published population pharmacokinetic parameters and
                        FDA-calibrated assumptions.
                      </li>
                      <li>
                        Individual clinical factors including hepatic/renal impairment, drug-drug
                        interactions, food effects, and adherence are not fully captured by
                        population covariates alone.
                      </li>
                      <li>
                        Always consult a licensed physician or clinical pharmacist before initiating,
                        splitting, titrating, or discontinuing any prescription medication.
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer CTA matching "Calculate Dosage & Schedule" button */}
            <div className="px-5 sm:px-6 py-4 border-t border-[var(--ck-border-subtle)] bg-[var(--ck-bg-subtle)] shrink-0 flex justify-end">
              <button
                type="button"
                onClick={onAcknowledge}
                className="ck-focus w-full sm:w-auto min-h-[48px] py-3 px-7 bg-[var(--panel-accent)] hover:bg-[var(--panel-accent-hover)] text-[var(--white)] text-[16px] font-bold leading-snug text-center rounded-full shadow-[var(--ck-shadow-sm)] transition-all duration-200 flex items-center justify-center cursor-pointer"
              >
                I Understand — Continue to Simulator
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
