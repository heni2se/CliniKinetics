import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from 'lucide-react';

export interface TimePreset {
  label: string;
  value: string;
}

interface TimePickerProps {
  id: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  presets: TimePreset[];
}

interface ParsedTime {
  hour24: number;
  minute: number;
  hour12: number;
  period: 'AM' | 'PM';
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const BASE_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

function parse24h(hhmm: string): ParsedTime {
  const [rawH, rawM] = hhmm.split(':');
  const hParsed = Number(rawH);
  const mParsed = Number(rawM);
  const hour24 = Number.isFinite(hParsed) ? Math.max(0, Math.min(23, Math.trunc(hParsed))) : 0;
  const minute = Number.isFinite(mParsed) ? Math.max(0, Math.min(59, Math.trunc(mParsed))) : 0;
  const period: 'AM' | 'PM' = hour24 < 12 ? 'AM' : 'PM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour24, minute, hour12, period };
}

function to24h(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  const safeMin = Math.max(0, Math.min(59, Math.trunc(minute)));
  const h12 = Math.max(1, Math.min(12, Math.trunc(hour12)));
  const hour24 =
    period === 'AM' ? (h12 === 12 ? 0 : h12) : h12 === 12 ? 12 : h12 + 12;
  return `${String(hour24).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

function format12h(parsed: ParsedTime): string {
  return `${parsed.hour12}:${String(parsed.minute).padStart(2, '0')} ${parsed.period}`;
}

export function TimePicker({ id, label, value, onChange, presets }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 276,
  });

  const dialogId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const hourListRef = useRef<HTMLDivElement | null>(null);
  const minuteListRef = useRef<HTMLDivElement | null>(null);

  const parsed = useMemo(() => parse24h(value), [value]);

  const minuteOptions = useMemo(() => {
    if (BASE_MINUTES.includes(parsed.minute as (typeof BASE_MINUTES)[number])) {
      return [...BASE_MINUTES];
    }
    return [...BASE_MINUTES, parsed.minute].sort((a, b) => a - b);
  }, [parsed.minute]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const popW = Math.min(288, Math.max(256, viewportW - 24));
    const popH = popoverRef.current?.offsetHeight || 320;
    const margin = 12;
    const gap = 8;

    let top = rect.bottom + gap;
    if (top + popH > viewportH - margin) {
      const aboveTop = rect.top - gap - popH;
      if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = Math.max(margin, viewportH - popH - margin);
      }
    }

    const left = Math.min(Math.max(margin, rect.left), viewportW - popW - margin);
    setCoords({ top, left, width: popW });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    return () => window.cancelAnimationFrame(raf);
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const centerSelected = (container: HTMLDivElement | null) => {
      if (!container) return;
      const selected = container.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!selected) return;
      const targetScroll =
        selected.offsetTop - container.clientHeight / 2 + selected.clientHeight / 2;
      container.scrollTop = Math.max(0, targetScroll);
    };
    const raf = window.requestAnimationFrame(() => {
      centerSelected(hourListRef.current);
      centerSelected(minuteListRef.current);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleReposition = () => updatePosition();

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open, updatePosition]);

  const handleClose = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleListboxKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    items: readonly number[],
    onSelect: (val: number) => void
  ) => {
    const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="option"]'));
    const activeIdx = buttons.findIndex((btn) => btn === document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = activeIdx < 0 ? 0 : (activeIdx + 1) % buttons.length;
      buttons[nextIdx]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prevIdx = activeIdx <= 0 ? buttons.length - 1 : activeIdx - 1;
      buttons[prevIdx]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      buttons[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      buttons[buttons.length - 1]?.focus();
    } else if ((e.key === 'Enter' || e.key === ' ') && activeIdx >= 0 && items[activeIdx] !== undefined) {
      e.preventDefault();
      onSelect(items[activeIdx]);
    }
  };

  const display12h = format12h(parsed);

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-label={`${label}: ${display12h}`}
        onClick={() => setOpen((v) => !v)}
        className="ck-focus w-full min-h-[42px] px-3 py-1.5 text-[15px] tabular-nums font-semibold text-[var(--ink)] bg-[var(--panel-input-bg)] border border-[var(--panel-input-border)] rounded-[12px] flex items-center justify-between gap-2 hover:border-[var(--panel-accent)] transition-colors cursor-pointer"
      >
        <span className="truncate">{display12h}</span>
        <Clock className="w-4 h-4 text-[var(--panel-text-muted)] shrink-0" aria-hidden="true" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            id={dialogId}
            role="dialog"
            aria-modal="false"
            aria-label={`Choose ${label}`}
            style={{ top: coords.top, left: coords.left, width: coords.width }}
            className="fixed z-50 ck-panel-swap rounded-[20px] bg-[var(--white)] border border-[var(--ck-border)] shadow-[var(--ck-shadow-lg)] p-3.5 space-y-3"
          >
            {/* Header + Segmented AM/PM Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--slate-muted)]">{label}</div>
                <div className="text-base font-bold tabular-nums text-[var(--blue-900)]">
                  {display12h}
                </div>
              </div>

              <div
                role="group"
                aria-label={`${label} AM or PM`}
                className="inline-flex p-0.5 rounded-full bg-[#EAF1FF] border border-[var(--ck-border)] shrink-0"
              >
                {(['AM', 'PM'] as const).map((period) => {
                  const active = parsed.period === period;
                  return (
                    <button
                      key={period}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChange(to24h(parsed.hour12, parsed.minute, period))}
                      className={`ck-focus min-h-[32px] px-3 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-2xs'
                          : 'text-[var(--blue-700)] hover:text-[var(--blue-900)]'
                      }`}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label} presets`}>
              {presets.map((preset) => {
                const active = value === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onChange(preset.value)}
                    className={`ck-focus min-h-[32px] flex-1 px-2 py-1 text-xs tabular-nums font-semibold rounded-full border transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[var(--blue-500)] text-[var(--white)] border-[var(--blue-500)]'
                        : 'bg-[#F4F7FF] text-[var(--blue-900)] border-[var(--ck-border)] hover:border-[var(--blue-500)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Scrollable Hour & Minute Columns */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-muted)] px-1 pb-1 text-center">
                  Hour
                </div>
                <div
                  ref={hourListRef}
                  role="listbox"
                  aria-label={`${label} hour`}
                  onKeyDown={(e) =>
                    handleListboxKeyDown(e, HOURS_12, (h) =>
                      onChange(to24h(h, parsed.minute, parsed.period))
                    )
                  }
                  className="ck-scrollbar h-40 overflow-y-auto rounded-[14px] bg-[#F4F7FF]/85 border border-[var(--ck-border-subtle)] p-1 space-y-0.5"
                >
                  {HOURS_12.map((h) => {
                    const selected = parsed.hour12 === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => onChange(to24h(h, parsed.minute, parsed.period))}
                        className={`ck-focus w-full min-h-[36px] rounded-[10px] text-sm tabular-nums font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-2xs'
                            : 'text-[var(--ink)] hover:bg-[#DCE8FF]/80'
                        }`}
                      >
                        {h}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--slate-muted)] px-1 pb-1 text-center">
                  Minute
                </div>
                <div
                  ref={minuteListRef}
                  role="listbox"
                  aria-label={`${label} minute`}
                  onKeyDown={(e) =>
                    handleListboxKeyDown(e, minuteOptions, (m) =>
                      onChange(to24h(parsed.hour12, m, parsed.period))
                    )
                  }
                  className="ck-scrollbar h-40 overflow-y-auto rounded-[14px] bg-[#F4F7FF]/85 border border-[var(--ck-border-subtle)] p-1 space-y-0.5"
                >
                  {minuteOptions.map((m) => {
                    const selected = parsed.minute === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => onChange(to24h(parsed.hour12, m, parsed.period))}
                        className={`ck-focus w-full min-h-[36px] rounded-[10px] text-sm tabular-nums font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[var(--blue-500)] text-[var(--white)] shadow-2xs'
                            : 'text-[var(--ink)] hover:bg-[#DCE8FF]/80'
                        }`}
                      >
                        {String(m).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Done Button */}
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={handleClose}
                className="ck-focus min-h-[36px] px-5 py-1.5 text-sm font-semibold text-[var(--white)] bg-[var(--blue-500)] hover:bg-[var(--blue-700)] rounded-full transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
