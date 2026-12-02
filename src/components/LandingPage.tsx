import { useEffect, useId, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  ExternalLink,
  FlaskConical,
  SlidersHorizontal,
} from 'lucide-react';
import { Mascot } from './Mascot';

interface LandingPageProps {
  onLaunchSimulator: () => void;
  onOpenDisclaimer: () => void;
}

const HEADLINE_WORDS = ['See', 'how', 'medicine', 'moves', 'through', 'you.'];

const HOW_IT_WORKS_STEPS = [
  {
    num: '01',
    title: 'Enter profile',
    caption: 'Set body weight and your daily wake/bed routine.',
    Icon: SlidersHorizontal,
    offsetClass: 'lg:mt-0',
    accentDot: 'bg-[#0D9488]',
  },
  {
    num: '02',
    title: 'Simulate',
    caption: 'Evaluate closed-form 1-compartment kinetics across multi-day cycles.',
    Icon: Activity,
    offsetClass: 'lg:mt-10',
    accentDot: 'bg-[#2875FB]',
  },
  {
    num: '03',
    title: 'Read schedule',
    caption: 'Check plain-language timing, peak window, and safety margins.',
    Icon: CalendarClock,
    offsetClass: 'lg:mt-2',
    accentDot: 'bg-[#D97706]',
  },
  {
    num: '04',
    title: 'Explore science',
    caption: 'Inspect curves and plug live numbers into every equation.',
    Icon: FlaskConical,
    offsetClass: 'lg:mt-12',
    accentDot: 'bg-[#6366F1]',
  },
];

type MedicationId = 'sertraline' | 'methylphenidate_ir';

interface LandingMedication {
  id: MedicationId;
  name: string;
  classTag: string;
  formulationTag: 'Scored tablet';
  form: 'tablet';
  description: string;
  commonlyUsedFor: string;
  modeledHere: string;
}

const MEDICATIONS_DETAIL: LandingMedication[] = [
  {
    id: 'sertraline',
    name: 'Sertraline',
    classTag: 'SSRI antidepressant',
    formulationTag: 'Scored tablet',
    form: 'tablet',
    description:
      'A selective serotonin reuptake inhibitor (SSRI) antidepressant modeled with first-order oral absorption and body-weight distribution volume.',
    commonlyUsedFor: 'Depression and certain anxiety-related conditions.',
    modeledHere: '14 days (336 hours) with last 24 hours scored at steady state.',
  },
  {
    id: 'methylphenidate_ir',
    name: 'Methylphenidate IR',
    classTag: 'Short-acting stimulant',
    formulationTag: 'Scored tablet',
    form: 'tablet',
    description:
      'A short-acting stimulant tablet featuring rapid oral absorption and fast systemic clearance across waking hours.',
    commonlyUsedFor: 'Attention-deficit/hyperactivity disorder (ADHD).',
    modeledHere: '4-day daytime cycle (Day 4 waking hours scored) with an evening sleep guardrail.',
  },
];

interface LandingReferenceItem {
  authors: string;
  year: number;
  journal: string;
  supports: string;
  url: string;
  doi: string | null;
  pmid: string | null;
  pubmed_url: string | null;
  pmc_url: string | null;
}

interface LandingReferenceGroup {
  heading: string;
  items: LandingReferenceItem[];
}

const LANDING_REFERENCE_GROUPS: LandingReferenceGroup[] = [
  {
    heading: 'Published Pharmacokinetic Studies',
    items: [
      {
        authors: 'Chávez Castillo et al.',
        year: 2024,
        journal: 'The Journal of Clinical Pharmacology',
        supports: 'Sertraline clearance (66 L/h), absorption rate (0.855 h^-1), and weight-scaled volume (20.2 L/kg)',
        doi: '10.1002/jcph.2457',
        url: 'https://doi.org/10.1002/jcph.2457',
        pmid: '38720595',
        pubmed_url: 'https://pubmed.ncbi.nlm.nih.gov/38720595/',
        pmc_url: null,
      },
      {
        authors: 'Alhadab & Brundage',
        year: 2020,
        journal: 'The AAPS Journal',
        supports: 'Sertraline exposure linearity review across single oral inputs (>= 50 mg)',
        doi: '10.1208/s12248-020-00455-y',
        url: 'https://doi.org/10.1208/s12248-020-00455-y',
        pmid: '32430638',
        pubmed_url: 'https://pubmed.ncbi.nlm.nih.gov/32430638/',
        pmc_url: null,
      },
    ],
  },
  {
    heading: 'Guidelines & FDA labels',
    items: [
      {
        authors: 'Hiemke et al.',
        year: 2018,
        journal: 'Pharmacopsychiatry',
        supports: 'AGNP sertraline therapeutic reference range (10–150 ng/mL) and laboratory alert threshold (300 ng/mL)',
        doi: '10.1055/s-0043-116492',
        url: 'https://doi.org/10.1055/s-0043-116492',
        pmid: '28910830',
        pubmed_url: 'https://pubmed.ncbi.nlm.nih.gov/28910830/',
        pmc_url: null,
      },
      {
        authors: 'Hagenkötter et al. (AGNP TDM Task Force)',
        year: 2026,
        journal: 'Pharmacopsychiatry',
        supports: 'Methylphenidate daytime peak reference range (7.2–11.3 ng/mL)',
        doi: '10.1055/a-2689-4911',
        url: 'https://doi.org/10.1055/a-2689-4911',
        pmid: '41183543',
        pubmed_url: 'https://pubmed.ncbi.nlm.nih.gov/41183543/',
        pmc_url: null,
      },
      {
        authors: 'U.S. Food & Drug Administration (DailyMed)',
        year: 2024,
        journal: 'NIH National Library of Medicine DailyMed — Ritalin',
        supports: 'Methylphenidate IR prescribing pharmacokinetics and dose bounds (<= 20 mg/dose, <= 60 mg/day)',
        doi: null,
        url: 'https://dailymed.nlm.nih.gov/dailymed/search.cfm?query=Ritalin',
        pmid: null,
        pubmed_url: null,
        pmc_url: null,
      },
    ],
  },
];

function useRevealSection(reducedMotion: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el || visible) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion, visible]);

  return { ref, visible: reducedMotion || visible };
}

function MiniTabletIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <circle cx="10" cy="10" r="8" fill="#FFFFFF" stroke="#2875FB" strokeWidth="1.5" />
      <line x1="5" y1="10" x2="15" y2="10" stroke="#1E3FB2" strokeOpacity="0.45" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function LargeMedicationVisual({ medId }: { medId: MedicationId }) {
  const uid = useId().replace(/:/g, '');

  if (medId === 'sertraline') {
    // Oval scored tablet in crisp white & sky-teal
    return (
      <div className="ck-pill-drop" key={medId}>
        <div className="ck-pill-float flex flex-col items-center">
          <svg
            width="176"
            height="120"
            viewBox="0 0 176 120"
            fill="none"
            aria-hidden="true"
            className="drop-shadow-[0_18px_28px_rgba(30,63,178,0.18)]"
          >
            <defs>
              <linearGradient id={`sert-${uid}`} x1="22" y1="20" x2="154" y2="100" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#E4F0FF" />
                <stop offset="100%" stopColor="#9EC5FF" />
              </linearGradient>
            </defs>
            <rect
              x="16"
              y="22"
              width="144"
              height="74"
              rx="37"
              fill="#1E3FB2"
              fillOpacity="0.18"
              transform="translate(0, 8)"
            />
            <rect
              x="16"
              y="20"
              width="144"
              height="74"
              rx="37"
              fill={`url(#sert-${uid})`}
              stroke="#2875FB"
              strokeWidth="2.5"
            />
            <rect
              x="23"
              y="27"
              width="130"
              height="60"
              rx="30"
              stroke="#FFFFFF"
              strokeOpacity="0.85"
              strokeWidth="2"
            />
            {/* Vertical center score */}
            <line x1="88" y1="26" x2="88" y2="88" stroke="#1E3FB2" strokeOpacity="0.4" strokeWidth="3" strokeLinecap="round" />
            <line x1="90.5" y1="28" x2="90.5" y2="86" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="1.5" strokeLinecap="round" />
            {/* Specular highlight */}
            <path d="M38 35 C52 29, 68 29, 78 31" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    );
  }

  // Methylphenidate IR: Faceted round scored tablet in warm amber-cream
  return (
    <div className="ck-pill-drop" key={medId}>
      <div className="ck-pill-float flex flex-col items-center">
        <svg
          width="148"
          height="148"
          viewBox="0 0 148 148"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_18px_28px_rgba(217,119,6,0.18)]"
        >
          <defs>
            <radialGradient id={`mphir-${uid}`} cx="36%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="65%" stopColor="#FEF3C7" />
              <stop offset="100%" stopColor="#FCD34D" />
            </radialGradient>
          </defs>
          <circle cx="74" cy="80" r="52" fill="#B45309" fillOpacity="0.16" />
          <circle cx="74" cy="72" r="52" fill={`url(#mphir-${uid})`} stroke="#D97706" strokeWidth="2.5" />
          <circle cx="74" cy="72" r="42" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2" />
          <line x1="34" y1="72" x2="114" y2="72" stroke="#92400E" strokeOpacity="0.4" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="36" y1="74.5" x2="112" y2="74.5" stroke="#FFFFFF" strokeOpacity="0.88" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M46 42 C56 32, 72 29, 86 31" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

export function LandingPage({ onLaunchSimulator, onOpenDisclaimer }: LandingPageProps) {
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [selectedMedId, setSelectedMedId] = useState<MedicationId>('sertraline');

  const howSectionRef = useRef<HTMLElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState<number>(reducedMotion ? 1 : 0.18);
  const [pillPoint, setPillPoint] = useState<{ x: number; y: number; angle: number }>({
    x: 120,
    y: 44,
    angle: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Scroll-driven path draw + traveling pill along curved How It Works path
  useEffect(() => {
    const updatePathProgress = () => {
      const section = howSectionRef.current;
      const path = pathRef.current;
      if (!section || !path) return;

      const total = path.getTotalLength();
      let p = 1;
      if (!reducedMotion) {
        const rect = section.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        // 0 when section top enters 85% viewport height -> 1 when section bottom reaches 55%
        const raw = (vh * 0.85 - rect.top) / Math.max(1, rect.height * 0.85);
        p = Math.max(0.05, Math.min(1, raw));
      }
      setScrollProgress(p);

      const pt = path.getPointAtLength(p * total);
      const ptNext = path.getPointAtLength(Math.min(total, p * total + 4));
      const angle = (Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x) * 180) / Math.PI;
      setPillPoint({ x: pt.x, y: pt.y, angle });
    };

    updatePathProgress();
    if (reducedMotion) return;

    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(updatePathProgress);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [reducedMotion]);

  const howReveal = useRevealSection(reducedMotion);
  const medsReveal = useRevealSection(reducedMotion);
  const refsReveal = useRevealSection(reducedMotion);
  const ctaReveal = useRevealSection(reducedMotion);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setParallax({ x: nx, y: ny });
  };

  const handleMouseLeave = () => {
    setParallax({ x: 0, y: 0 });
  };

  const scrollToHowItWorks = () => {
    const target = document.getElementById('how-it-works');
    if (target) {
      target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  const px = (factor: number) =>
    reducedMotion
      ? undefined
      : {
          transform: `translate3d(${(parallax.x * factor).toFixed(1)}px, ${(parallax.y * factor).toFixed(1)}px, 0)`,
          transition: 'transform 180ms ease-out',
        };

  const selectedMed =
    MEDICATIONS_DETAIL.find((m) => m.id === selectedMedId) ?? MEDICATIONS_DETAIL[0];

  return (
    <div className="relative z-10 w-full">
      {/* SECTION 1: FULL-VIEWPORT SATURATED BLUE HERO STAGE */}
      <section
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="ck-hero-stage relative min-h-[calc(100vh-5.75rem)] w-full overflow-hidden flex flex-col justify-between text-white"
      >
        <div className="ck-hero-grid absolute inset-0 pointer-events-none opacity-80" aria-hidden="true" />
        <div
          className="absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full bg-[#6EA5FF]/20 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-24 right-[-6rem] w-[34rem] h-[34rem] rounded-full bg-[#030E50]/55 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-6 pt-10 pb-16 lg:py-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Column */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <h1 className="text-4xl sm:text-5xl lg:text-[4rem] font-extrabold tracking-tight text-white leading-[1.06]">
              {HEADLINE_WORDS.map((word, idx) => {
                const isKey = word === 'moves';
                return (
                  <span
                    key={idx}
                    className="ck-word-stagger mr-[0.26em] last:mr-0"
                    style={{ animationDelay: `${idx * 70}ms` }}
                  >
                    {isKey ? (
                      <span className="relative inline-block">
                        <span className="relative z-10">{word}</span>
                        <svg
                          viewBox="0 0 180 18"
                          fill="none"
                          aria-hidden="true"
                          className="absolute left-0 -bottom-1.5 w-full h-3.5 text-[#5EEAD4]"
                        >
                          <path
                            d="M3 12 C48 4, 128 4, 177 11"
                            stroke="currentColor"
                            strokeWidth="6"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>
                    ) : (
                      word
                    )}
                  </span>
                );
              })}
            </h1>

            <p className="text-base sm:text-lg text-[#E4EEFF] leading-relaxed max-w-lg mx-auto lg:mx-0">
              Visual population pharmacokinetics for daily dosing schedules and safety margins.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
              <div className="relative inline-flex items-center justify-center">
                <svg
                  viewBox="0 0 210 64"
                  fill="none"
                  aria-hidden="true"
                  className="ck-spin-slow pointer-events-none absolute -inset-2 w-[calc(100%+16px)] h-[calc(100%+16px)] opacity-55"
                >
                  <rect
                    x="2"
                    y="2"
                    width="206"
                    height="60"
                    rx="30"
                    stroke="#C3D7FC"
                    strokeWidth="1.25"
                    strokeDasharray="6 8"
                  />
                </svg>
                <button
                  type="button"
                  onClick={onLaunchSimulator}
                  className="ck-focus relative min-h-[48px] px-7 py-3 bg-white hover:bg-[#E4EEFF] text-[#030E50] text-[length:var(--ck-text-sm)] font-bold rounded-full shadow-[0_14px_34px_rgba(3,14,80,0.35)] transition-all duration-200 hover:-translate-y-0.5 inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Launch Simulator</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={scrollToHowItWorks}
                className="ck-focus min-h-[48px] px-6 py-3 bg-white/14 hover:bg-white/24 backdrop-blur-md text-white border border-white/30 text-[length:var(--ck-text-sm)] font-semibold rounded-full transition-all duration-200 hover:-translate-y-0.5 cursor-pointer"
              >
                How it works
              </button>
            </div>
          </div>

          {/* Right Column: Hero Stage */}
          <div className="lg:col-span-6 relative flex items-center justify-center min-h-[380px] sm:min-h-[480px] lg:min-h-[66vh]">
            <div
              aria-hidden="true"
              style={px(-10)}
              className="absolute inset-0 flex items-center justify-center pointer-events-none select-none overflow-visible"
            >
              <span className="font-display text-[11rem] sm:text-[15rem] lg:text-[18rem] font-black tracking-tighter leading-none text-transparent [-webkit-text-stroke:2px_rgba(195,215,252,0.28)]">
                PK
              </span>
            </div>

            <div
              aria-hidden="true"
              className="absolute bottom-6 sm:bottom-10 w-64 sm:w-80 h-16 rounded-full bg-[#030E50]/45 border border-white/15 blur-[2px] pointer-events-none"
            />

            {/* Curved Glass Mini Chart Panel */}
            <div
              aria-hidden="true"
              style={px(24)}
              className="absolute top-2 left-2 sm:top-6 sm:left-4 z-20"
            >
              <div className="ck-float-2 px-3.5 py-2.5 rounded-[20px] bg-white/18 backdrop-blur-xl border border-white/35 shadow-[0_14px_32px_rgba(3,14,80,0.28)]">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="w-2 h-2 rounded-full bg-[#5EEAD4]" />
                  <span className="text-[10px] font-semibold tracking-wide text-white/90">C(t)</span>
                </div>
                <svg width="86" height="34" viewBox="0 0 86 34" fill="none">
                  <rect x="0" y="10" width="86" height="12" rx="4" fill="#5EEAD4" fillOpacity="0.18" />
                  <path
                    d="M3 30 C16 28, 22 6, 36 8 C52 10, 62 22, 83 25"
                    stroke="#FFFFFF"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* 3D Tablet */}
            <div
              aria-hidden="true"
              style={px(32)}
              className="absolute top-6 right-4 sm:top-8 sm:right-8 z-20"
            >
              <div className="ck-float-1">
                <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                  <defs>
                    <radialGradient id="heroTab" cx="35%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="70%" stopColor="#D7E5FE" />
                      <stop offset="100%" stopColor="#8BB8FF" />
                    </radialGradient>
                  </defs>
                  <circle cx="28" cy="28" r="22" fill="url(#heroTab)" stroke="#5EEAD4" strokeOpacity="0.65" strokeWidth="2" />
                  <line x1="14" y1="28" x2="42" y2="28" stroke="#1E3FB2" strokeOpacity="0.35" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M17 18 C21 13, 28 12, 33 13" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </div>
            </div>

            {/* 3D Capsule */}
            <div
              aria-hidden="true"
              style={px(28)}
              className="absolute bottom-14 left-3 sm:bottom-20 sm:left-6 z-20"
            >
              <div className="ck-float-2">
                <svg width="68" height="44" viewBox="0 0 68 44" fill="none">
                  <g transform="rotate(-18 34 22)">
                    <rect x="6" y="10" width="56" height="24" rx="12" fill="#FFFFFF" stroke="#FBBF24" strokeOpacity="0.65" strokeWidth="2" />
                    <path d="M18 10 H34 V34 H18 A12 12 0 0 1 18 10 Z" fill="#2875FB" />
                    <path d="M14 15 H52" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>

            {/* 3D Clock */}
            <div
              aria-hidden="true"
              style={px(20)}
              className="absolute bottom-14 right-4 sm:bottom-16 sm:right-6 z-20"
            >
              <div className="ck-float-3 p-2.5 rounded-full bg-white/18 backdrop-blur-xl border border-white/35 shadow-[0_12px_28px_rgba(3,14,80,0.28)]">
                <svg width="34" height="34" viewBox="0 0 36 36" fill="none">
                  <circle cx="18" cy="18" r="14" fill="#E0E7FF" fillOpacity="0.22" stroke="#C4B5FD" strokeWidth="2" />
                  <path d="M18 10 V18 L23.5 21" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            </div>

            {/* Floating Dots & Sparkle */}
            <div aria-hidden="true" style={px(38)} className="absolute top-1/2 left-1 sm:left-2 z-10">
              <div className="ck-float-3 flex flex-col gap-5">
                <span className="w-3 h-3 rounded-full bg-[#FB7185] shadow-md" />
                <span className="w-2 h-2 rounded-full bg-[#FBBF24] ml-3" />
              </div>
            </div>
            <div aria-hidden="true" style={px(34)} className="absolute top-1/3 right-2 sm:right-3 z-10">
              <div className="ck-float-1">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 1 L14.5 9.5 L23 12 L14.5 14.5 L12 23 L9.5 14.5 L1 12 L9.5 9.5 Z"
                    fill="#5EEAD4"
                  />
                </svg>
              </div>
            </div>

            {/* Floating Pill Bottle */}
            <div
              aria-hidden="true"
              style={px(26)}
              className="absolute top-[25%] left-2 sm:top-[26%] sm:left-6 z-20"
            >
              <div className="ck-float-1">
                <svg width="38" height="48" viewBox="0 0 38 48" fill="none">
                  <g transform="rotate(-12 19 24)">
                    <rect x="7" y="13" width="24" height="29" rx="6" fill="#FFFFFF" fillOpacity="0.95" stroke="#94C0FF" strokeWidth="1.5" />
                    <rect x="9.5" y="16" width="19" height="23" rx="4" fill="#D7E5FE" fillOpacity="0.55" />
                    <rect x="7.5" y="21" width="23" height="11.5" rx="2" fill="#0D9488" />
                    <rect x="17.4" y="23.6" width="3.2" height="6.2" rx="1" fill="#FFFFFF" />
                    <rect x="15.9" y="25.1" width="6.2" height="3.2" rx="1" fill="#FFFFFF" />
                    <rect x="10.5" y="9.5" width="17" height="4" rx="1.5" fill="#C3D7FC" />
                    <rect x="8.8" y="4" width="20.4" height="6.5" rx="2.5" fill="#FFFFFF" stroke="#5EEAD4" strokeOpacity="0.7" strokeWidth="1.4" />
                    <line x1="11.5" y1="16.5" x2="11.5" y2="36" stroke="#FFFFFF" strokeOpacity="0.85" strokeWidth="2" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Hero Mascot */}
            <div style={px(12)} className="relative z-10 flex items-center justify-center">
              <Mascot
                pose="waving"
                size="100%"
                blink
                label="CliniKinetics pharmacy helper mascot"
                className="h-[46vh] sm:h-[58vh] lg:h-[64vh] max-h-[540px] w-auto drop-shadow-[0_24px_45px_rgba(3,14,80,0.45)]"
              />
            </div>
          </div>
        </div>

        {/* Wavy Divider: Hero Blue -> White Section 2 */}
        <div className="relative z-10 w-full leading-none pointer-events-none -mb-px" aria-hidden="true">
          <svg viewBox="0 0 1440 84" preserveAspectRatio="none" className="w-full h-12 sm:h-16 block">
            <path
              d="M0,34 C340,92 680,-8 1060,46 C1250,72 1365,50 1440,26 L1440,84 L0,84 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </section>

      {/* SECTION 2: HOW IT WORKS (WHITE BACKGROUND, CURVED DASHED SCROLL PATH + TRAVELING PILL) */}
      <section
        id="how-it-works"
        ref={howSectionRef}
        className="relative bg-white text-[var(--ink)] pt-10 sm:pt-14 pb-0 overflow-hidden"
      >
        <div
          ref={howReveal.ref}
          className={`max-w-[1200px] mx-auto px-4 sm:px-6 relative pb-10 sm:pb-14 ck-reveal ${
            howReveal.visible ? 'is-visible' : ''
          }`}
        >
          <div className="flex items-end justify-between gap-4 mb-10 sm:mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#030E50]">
              How it works
            </h2>
            <span className="hidden sm:inline-block text-xs font-semibold uppercase tracking-[0.14em] text-[#2875FB]">
              4-Step Flow
            </span>
          </div>

          <div className="relative">
            {/* Desktop Curved Dashed SVG Path with Scroll-Driven Traveling Pill */}
            <svg
              viewBox="0 0 1000 120"
              fill="none"
              aria-hidden="true"
              className="hidden lg:block w-full h-28 pointer-events-none -mb-10"
            >
              <defs>
                <mask id="ck-path-reveal">
                  <rect x="0" y="0" width={scrollProgress * 1000} height="120" fill="#FFFFFF" />
                </mask>
              </defs>

              {/* Faint base track */}
              <path
                d="M 65 44 C 210 18, 280 96, 395 82 C 510 68, 560 18, 665 42 C 770 66, 845 104, 935 80"
                stroke="#C3D7FC"
                strokeWidth="2.5"
                strokeDasharray="7 7"
                strokeLinecap="round"
              />

              {/* Scroll-drawn saturated blue dashed path */}
              <path
                ref={pathRef}
                d="M 65 44 C 210 18, 280 96, 395 82 C 510 68, 560 18, 665 42 C 770 66, 845 104, 935 80"
                stroke="#2875FB"
                strokeWidth="3"
                strokeDasharray="7 7"
                strokeLinecap="round"
                mask="url(#ck-path-reveal)"
              />

              {/* Traveling Pill Following Scroll Progress */}
              <g transform={`translate(${pillPoint.x}, ${pillPoint.y}) rotate(${pillPoint.angle})`}>
                <rect
                  x="-14"
                  y="-7"
                  width="28"
                  height="14"
                  rx="7"
                  fill="#FFFFFF"
                  stroke="#030E50"
                  strokeWidth="1.8"
                />
                <path d="M -7 -7 H 0 V 7 H -7 A 7 7 0 0 1 -7 -7 Z" fill="#2875FB" />
              </g>
            </svg>

            {/* Alternating-Offset 4-Step Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6 items-start">
              {HOW_IT_WORKS_STEPS.map((step) => {
                const Icon = step.Icon;
                return (
                  <div
                    key={step.num}
                    className={`relative bg-white border border-[#DCE8FE] rounded-[24px] p-5 shadow-[0_10px_28px_rgba(30,63,178,0.06)] ck-hover-lift ${step.offsetClass}`}
                  >
                    {/* Oversized Outlined Step Number */}
                    <span
                      aria-hidden="true"
                      className="font-display block text-5xl font-extrabold tracking-tighter leading-none text-transparent [-webkit-text-stroke:1.5px_rgba(40,117,251,0.34)] select-none mb-3"
                    >
                      {step.num}
                    </span>

                    <div className="flex items-center gap-2.5 mb-2">
                      <div className="w-9 h-9 rounded-full bg-[#F4F7FF] border border-[#C3D7FC] flex items-center justify-center text-[#1E3FB2] shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <h3 className="text-[length:var(--ck-text-base)] font-bold text-[#030E50]">
                        {step.title}
                      </h3>
                      <span className={`w-2 h-2 rounded-full ml-auto ${step.accentDot}`} aria-hidden="true" />
                    </div>

                    <p className="text-[length:var(--ck-text-xs)] text-[#475569] leading-relaxed">
                      {step.caption}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Wavy Divider: White Section 2 -> Soft Blue Section 3 */}
        <div className="relative w-full leading-none pointer-events-none -mb-px" aria-hidden="true">
          <svg viewBox="0 0 1440 72" preserveAspectRatio="none" className="w-full h-10 sm:h-14 block">
            <path
              d="M0,18 C280,72 640,0 1020,46 C1220,68 1350,34 1440,16 L1440,72 L0,72 Z"
              fill="#EAF1FF"
            />
          </svg>
        </div>
      </section>

      {/* SECTION 3: MEDICATIONS (SOFT BLUE BACKGROUND, SELECTOR TABS + DETAIL PANEL) */}
      <section className="relative bg-[#EAF1FF] text-[var(--ink)] pt-10 sm:pt-14 pb-0 overflow-hidden">
        <div
          ref={medsReveal.ref}
          className={`max-w-[1200px] mx-auto px-4 sm:px-6 pb-10 sm:pb-14 ck-reveal ${
            medsReveal.visible ? 'is-visible' : ''
          }`}
        >
          <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3FB2] mb-1.5">
                Supported Models
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#030E50]">
                Medications
              </h2>
            </div>
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E3FB2]">
              Select a medication
            </span>
          </div>

          {/* 2 Medication Tabs */}
          <div
            role="tablist"
            aria-label="Select a supported medication"
            className="flex flex-nowrap sm:flex-wrap items-center gap-2.5 sm:gap-3 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 mb-5"
          >
            {MEDICATIONS_DETAIL.map((med) => {
              const isSelected = selectedMed.id === med.id;
              return (
                <button
                  key={med.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedMedId(med.id)}
                  className={`ck-focus inline-flex items-center gap-2.5 min-h-[46px] px-4 sm:px-5 py-2.5 rounded-full border text-[length:var(--ck-text-sm)] font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-[#030E50] text-white border-[#030E50] shadow-[0_10px_24px_rgba(3,14,80,0.22)]'
                      : 'bg-white/80 hover:bg-white text-[#030E50] border-[#9EBEF9] hover:border-[#2875FB]'
                  }`}
                >
                  <MiniTabletIcon />
                  <span>{med.name}</span>
                </button>
              );
            })}
          </div>

          {/* Large Medication Detail Panel */}
          <div
            key={selectedMed.id}
            role="tabpanel"
            aria-label={selectedMed.name}
            className="ck-panel-swap rounded-[28px] bg-white/85 backdrop-blur-xl border border-white shadow-[0_18px_44px_rgba(30,63,178,0.08)] p-6 sm:p-8"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
              {/* Animated Pill / Capsule Showcase */}
              <div className="lg:col-span-5 rounded-[22px] bg-gradient-to-br from-[#F4F7FF] via-[#EAF1FF] to-[#DCE8FE] border border-[#C3D7FC]/80 p-6 sm:p-8 flex flex-col items-center justify-center min-h-[210px] sm:min-h-[240px]">
                <LargeMedicationVisual medId={selectedMed.id} />
                <span className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#1E3FB2]">
                  {selectedMed.formulationTag}
                </span>
              </div>

              {/* Medication Details Copy */}
              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#EAF1FF] border border-[#C3D7FC] text-xs font-semibold text-[#1E3FB2]">
                      {selectedMed.classTag}
                    </span>
                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#F4F7FF] border border-[#C3D7FC] text-xs font-semibold text-[#030E50]">
                      {selectedMed.formulationTag}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#030E50]">
                    {selectedMed.name}
                  </h3>
                </div>

                <p className="text-[length:var(--ck-text-base)] text-[#0B1020] leading-relaxed">
                  {selectedMed.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#DCE8FE]">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E3FB2] mb-1">
                      Commonly used for
                    </div>
                    <p className="text-[length:var(--ck-text-sm)] text-[#475569] leading-snug">
                      {selectedMed.commonlyUsedFor}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E3FB2] mb-1">
                      How it&apos;s modeled here
                    </div>
                    <p className="text-[length:var(--ck-text-sm)] text-[#475569] leading-snug">
                      {selectedMed.modeledHere}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[length:var(--ck-text-xs)] font-medium text-[#1E3FB2] mt-4">
            General information only. Your doctor decides what is right for you.
          </p>
        </div>

        {/* Wavy Divider: Soft Blue Section 3 -> White References Section 4 */}
        <div className="relative w-full leading-none pointer-events-none -mb-px" aria-hidden="true">
          <svg viewBox="0 0 1440 72" preserveAspectRatio="none" className="w-full h-10 sm:h-14 block">
            <path
              d="M0,32 C320,-4 680,72 1080,26 C1260,6 1370,22 1440,38 L1440,72 L0,72 Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      </section>

      {/* SECTION 4: REFERENCES (WHITE BACKGROUND) */}
      <section className="relative bg-white text-[var(--ink)] pt-10 sm:pt-14 pb-0 overflow-hidden">
        <div
          ref={refsReveal.ref}
          className={`max-w-[1200px] mx-auto px-4 sm:px-6 pb-12 sm:pb-16 space-y-8 ck-reveal ${
            refsReveal.visible ? 'is-visible' : ''
          }`}
        >
          <div className="space-y-2 max-w-3xl">
            <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-[#2875FB]">
              Published Sources
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#030E50]">
              References
            </h2>
            <p className="text-[length:var(--ck-text-sm)] text-[#475569] leading-relaxed">
              Every number in the simulator comes from published sources and is tagged by how well it was verified. See the Scientific Model tab for details.
            </p>
          </div>

          <div className="space-y-7">
            {LANDING_REFERENCE_GROUPS.map((group) => (
              <div key={group.heading} className="space-y-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1E3FB2] pb-2 border-b border-[#DCE8FE]">
                  {group.heading}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {group.items.map((ref, idx) => (
                    <div
                      key={`${ref.authors}-${idx}`}
                      className="rounded-[18px] bg-[#F8FAFF] border border-[#DCE8FE] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-[length:var(--ck-text-sm)] font-bold text-[#030E50]">
                          {ref.authors} ({ref.year}){' '}
                          <span className="font-medium text-[#475569]">· {ref.journal}</span>
                        </div>
                        <p className="text-[length:var(--ck-text-xs)] text-[#475569] mt-1 leading-snug">
                          {ref.supports}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {ref.pubmed_url && ref.pmid ? (
                          <a
                            href={ref.pubmed_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[length:var(--ck-text-xs)] font-semibold text-[#1E3FB2] bg-white border border-[#C3D7FC] rounded-full hover:border-[#2875FB] transition-colors whitespace-nowrap"
                          >
                            <span>Free PubMed Abstract (PMID {ref.pmid})</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        ) : (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[length:var(--ck-text-xs)] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-full hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <span>Free Public FDA Prescribing Information</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}

                        {ref.pmc_url && (
                          <a
                            href={ref.pmc_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[length:var(--ck-text-xs)] font-semibold text-[#065F46] bg-[#ECFDF5] border border-[#A7F3D0] rounded-full hover:opacity-90 transition-opacity whitespace-nowrap"
                          >
                            <span>Free Full Text (PMC)</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}

                        {ref.doi && (
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ck-focus min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-[length:var(--ck-text-xs)] font-semibold text-[#0B1020] bg-white border border-[#C3D7FC] rounded-full hover:border-[#2875FB] transition-colors whitespace-nowrap"
                          >
                            <span>DOI: {ref.doi}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Wavy Divider: White Section 4 -> Deep Navy Section 5 */}
        <div className="relative w-full leading-none pointer-events-none -mb-px" aria-hidden="true">
          <svg viewBox="0 0 1440 76" preserveAspectRatio="none" className="w-full h-10 sm:h-14 block">
            <path
              d="M0,44 C360,-10 720,76 1120,24 C1280,4 1380,26 1440,40 L1440,76 L0,76 Z"
              fill="#030E50"
            />
          </svg>
        </div>
      </section>

      {/* SECTION 4: FINAL CTA + DISCLAIMER (DEEP NAVY BACKGROUND) */}
      <footer className="relative bg-[#030E50] text-white py-12 sm:py-16 overflow-hidden">
        <div
          ref={ctaReveal.ref}
          className={`max-w-[1100px] mx-auto px-4 sm:px-6 flex flex-col items-center text-center gap-6 ck-reveal ${
            ctaReveal.visible ? 'is-visible' : ''
          }`}
        >
          <Mascot
            pose="waving"
            size={96}
            blink
            label="CliniKinetics pharmacy helper mascot"
          />

          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Ready to explore a profile?
          </h2>

          <button
            type="button"
            onClick={onLaunchSimulator}
            className="ck-focus min-h-[50px] px-8 py-3.5 bg-white hover:bg-[#C3D7FC] text-[#030E50] text-[length:var(--ck-text-sm)] font-bold rounded-full shadow-[0_14px_34px_rgba(0,0,0,0.3)] transition-all duration-200 hover:-translate-y-0.5 inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Launch Simulator</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <p className="text-[length:var(--ck-text-xs)] text-[#C3D7FC] pt-2">
            Educational modeling only. Not medical advice.{' '}
            <button
              type="button"
              onClick={onOpenDisclaimer}
              className="ck-focus font-semibold text-white underline underline-offset-4 hover:text-[#5EEAD4] cursor-pointer rounded-full px-1"
            >
              Read full notice
            </button>
          </p>
        </div>
      </footer>
    </div>
  );
}
