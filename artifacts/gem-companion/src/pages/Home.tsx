import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronDown, Clock, FlaskConical, RotateCcw, Ticket } from 'lucide-react';
import { DRAFT_KEY, STORAGE_KEY, clear, emptyBooking, fromQuery, isEvening, load, save, scenario, slotsFor, type Booking } from '@/lib/booking';
import { StepType } from './steps/StepType';
import { Step1 } from './steps/Step1';
import { Step2 } from './steps/Step2';
import { Step3 } from './steps/Step3';
import { Confirmation, Step4 } from './steps/Step4';

const BASE = import.meta.env.BASE_URL;
const STEPS = ['Ticket Type', 'Tickets & Date', 'Your Details', 'Your Guide', 'Review & Pay'];
type Draft = { b: Booking; step: number; ref: string | null };

function PrototypeBar({ onLoad, onReset }: { onLoad: (n: 1 | 2) => void; onReset: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-[#FAF3E8] border-b border-sandline text-xs">
      <div className="max-w-7xl mx-auto px-4 py-1.5 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-charcoal/75"><FlaskConical size={13} className="text-gem" /> Hackathon prototype — not the official GEM ticketing site</span>
        <div className="flex items-center gap-2 relative">
          <button onClick={() => setOpen(!open)} className="inline-flex items-center gap-1 font-semibold text-nile hover:underline" data-testid="button-load-demo">Load Demo Scenario <ChevronDown size={13} /></button>
          {open && (
            <div className="absolute right-0 top-6 z-50 w-60 rounded-xl bg-white border border-sandline shadow-xl p-1.5">
              {([[1, '2-Hour Tutankhamun Fan'], [2, 'Full-Day Family Visit']] as const).map(([n, l]) => (
                <button key={n} onClick={() => { onLoad(n); setOpen(false); }} className="w-full text-left rounded-lg px-3 py-2 hover:bg-sand2 text-sm text-espresso" data-testid={`button-scenario-${n}`}>
                  <span className="text-charcoal/50 mr-1">Scenario {n}:</span> {l}
                </button>
              ))}
            </div>
          )}
          <span className="text-charcoal/30">|</span>
          <button onClick={onReset} className="inline-flex items-center gap-1 font-semibold text-espresso hover:underline" data-testid="button-reset-demo"><RotateCcw size={12} /> Reset Demo</button>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const reduce = useReducedMotion();
  // An AI agent can deep-link a prefilled booking (see /llms.txt). A link always starts a fresh draft at step 1.
  const [query] = useState(() => fromQuery(window.location.search));
  const init = query ? null : load<Draft>(DRAFT_KEY);
  const [b, setB] = useState<Booking>(() => ({ ...emptyBooking(), ...(init?.b ?? {}), ...(query ?? {}) }));
  const [step, setStep] = useState(init?.step ?? 0);
  const [ref, setRef] = useState<string | null>(init?.ref ?? null);
  useEffect(() => { if (query) window.history.replaceState(null, '', window.location.pathname); }, [query]);
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const flowRef = useRef<HTMLDivElement>(null);

  useEffect(() => { save(DRAFT_KEY, { b, step, ref }); }, [b, step, ref]);

  const set = (p: Partial<Booking>) => setB((prev) => {
    const n = { ...prev, ...p };
    if (n.tickets.under6 > 0 || !isEvening(n.date)) n.immersive = n.immersive.filter((x) => x !== 'sun');
    if (n.slot && !slotsFor(n.date, n.kind).includes(n.slot)) n.slot = '';
    if (!n.tickets.child) n.addons = n.addons.filter((x) => x !== 'childmuseum');
    return n;
  });
  const go = (s: number) => { setStep(s); flowRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); };
  const loadScenario = (n: 1 | 2) => { setB(scenario(n)); setRef(null); go(4); };
  const reset = () => { clear(DRAFT_KEY); clear(STORAGE_KEY); setB(emptyBooking()); setRef(null); setStep(0); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-[100dvh] bg-white">
      <PrototypeBar onLoad={loadScenario} onReset={reset} />
      <header className="bg-white border-b border-sandline sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 h-[72px] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={BASE + 'brand/gem-logo.webp'} alt="Grand Egyptian Museum" className="h-14 w-14 object-contain" />
            <div className="hidden sm:block border-l border-sandline pl-3 text-[11px] font-bold tracking-[0.2em] text-espresso">OFFICIAL TICKETING WEBSITE</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex rounded-full border border-sandline p-0.5 text-sm">
              <button onClick={() => setLang('en')} className={`px-3 py-1 rounded-full font-semibold ${lang === 'en' ? 'bg-espresso text-white' : 'text-espresso'}`} data-testid="button-lang-en">En</button>
              <button onClick={() => setLang('ar')} className={`px-3 py-1 rounded-full font-semibold ${lang === 'ar' ? 'bg-espresso text-white' : 'text-espresso'}`} data-testid="button-lang-ar">عربي</button>
            </div>
            <button className="btn-gem !py-2 !px-4 text-sm hidden sm:inline-flex" onClick={() => go(ref ? step : step)} data-testid="button-header-book"><Ticket size={15} /> Book</button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <img src={BASE + 'brand/gem-hero.jpg'} alt="The Grand Egyptian Museum at twilight" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#2A1A0C]/85 via-[#2A1A0C]/45 to-transparent" />
        <div className="relative max-w-7xl mx-auto px-4 py-12 md:py-16 grid md:grid-cols-[1fr_320px] gap-8 items-end">
          <motion.div initial={{ opacity: 0, y: reduce ? 0 : 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            <p className="text-[#F5B942] text-xs font-bold tracking-[0.3em] uppercase">Giza Plateau · Cairo</p>
            <h1 className="font-display text-4xl md:text-6xl !text-white leading-[1.05] mt-3 max-w-xl">Book your visit.<br />Meet your guide.</h1>
            <p className="text-white/85 mt-4 max-w-md">Tickets for the Grand Egyptian Museum, plus a personal guide from the tombs who plans your route.</p>
            <button className="btn-gem mt-7 text-base" onClick={() => go(ref ? step : 0)} data-testid="button-hero-book"><Ticket size={18} /> Book Tickets</button>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: reduce ? 0 : 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.15 }}
            className="rounded-[18px] bg-[#FDF8F0]/95 backdrop-blur p-5 border border-sandline" data-testid="card-opening-hours">
            <h3 className="font-display text-lg flex items-center gap-2"><Clock size={18} className="text-gem" /> Opening Hours</h3>
            <div className="mt-3 text-sm space-y-2">
              <div className="flex justify-between gap-3"><span>Sun–Tue, Thu–Fri</span><b className="text-espresso">9:00 AM – 6:00 PM</b></div>
              <div className="flex justify-between gap-3"><span>Wed & Sat</span><b className="text-espresso">9:00 AM – 9:00 PM</b></div>
            </div>
            <p className="text-xs text-charcoal/60 mt-3">Last entry one hour before closing.</p>
          </motion.div>
        </div>
      </section>

      <div ref={flowRef} className="scroll-mt-[72px]" />
      {!ref && (
        <nav className="bg-white border-b border-sandline" aria-label="Booking steps">
          <ol className="max-w-7xl mx-auto px-4 py-4 grid grid-cols-5 gap-2">
            {STEPS.map((s, i) => {
              const state = i < step ? 'done' : i === step ? 'now' : 'next';
              return (
                <li key={s}>
                  <button disabled={i > step} onClick={() => go(i)} className="w-full flex items-center gap-2.5 text-left disabled:cursor-default" data-testid={`button-step-${i + 1}`}>
                    <span className={`w-8 h-8 shrink-0 rounded-full grid place-items-center text-sm font-bold transition ${state === 'now' ? 'bg-gem text-white shadow-[0_6px_14px_-6px_rgba(245,124,0,.9)]' : state === 'done' ? 'bg-espresso text-white' : 'bg-sand2 text-charcoal/50'}`}>
                      {state === 'done' ? <Check size={15} /> : i + 1}
                    </span>
                    <span className={`hidden md:block text-sm font-semibold ${state === 'next' ? 'text-charcoal/45' : 'text-espresso'}`}>{s}</span>
                  </button>
                  <div className={`h-0.5 mt-3 rounded-full ${i <= step ? 'bg-gem' : 'bg-sand2'}`} />
                </li>
              );
            })}
          </ol>
        </nav>
      )}

      <main className="max-w-7xl mx-auto px-4 py-8 md:py-10">
        <AnimatePresence mode="wait">
          <motion.div key={ref ? 'done' : step} initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.3 }}>
            {ref ? <Confirmation b={b} refCode={ref} onNew={reset} />
              : step === 0 || !b.kind || !b.termsAccepted ? <StepType b={b} set={set} onNext={() => go(1)} />
              : step === 1 ? <Step1 b={b} set={set} onNext={() => go(2)} onBack={() => go(0)} />
              : step === 2 ? <Step2 b={b} set={set} onNext={() => go(3)} onBack={() => go(1)} />
              : step === 3 ? <Step3 b={b} set={set} onNext={() => go(4)} onBack={() => go(2)} />
              : <Step4 b={b} set={set} onBack={() => go(3)} onPaid={(r) => { setRef(r); flowRef.current?.scrollIntoView({ block: 'start' }); }} />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-sandline bg-[#FDF8F0] mt-10">
        <div className="meander" />
        <div className="max-w-7xl mx-auto px-4 py-6 text-xs text-charcoal/60 flex flex-wrap justify-between gap-2">
          <span>Grand Egyptian Museum · Alexandria Desert Road, Giza</span>
          <span>Prototype for demonstration. Prices and schedules are illustrative.</span>
        </div>
      </footer>
    </div>
  );
}
