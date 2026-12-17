import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, RotateCcw, SkipForward } from 'lucide-react';
import { QUIZ, leadingTomb, matchGuide } from '@/data/quiz';
import { DEFAULT_GUIDE_ID, TOMBS, getGuide } from '@/data/guides';
import { TombStage } from '@/components/TombStage';
import { useEffect, useState } from 'react';
import type { Booking } from '@/lib/booking';

type Props = { b: Booking; set: (p: Partial<Booking>) => void; onNext: () => void; onBack: () => void };

export function Step3({ b, set, onNext, onBack }: Props) {
  const reduce = useReducedMotion();
  const wide = useWide();
  const answers = b.answers;
  const answered = answers.filter((a) => a != null).length;
  const current = Math.min(answers.findIndex((a) => a == null) === -1 ? 5 : answers.findIndex((a) => a == null), 5);
  const tomb = leadingTomb(answers);
  const done = answered >= 5;
  const guideId = done ? b.guideId ?? matchGuide(answers) : matchGuide(answers);
  const guide = getGuide(guideId);

  const choose = (qi: number, oi: number) => {
    const next = [...answers]; next[qi] = oi;
    const full = next.every((a) => a != null);
    set({ answers: next, guideId: full ? matchGuide(next) : null });
  };
  const back = () => {
    if (current === 0) return onBack();
    const next = [...answers]; next[current - 1] = null;
    set({ answers: next, guideId: null });
  };
  const skip = () => set({ answers: [0, 0, 0, 0, 0], guideId: DEFAULT_GUIDE_ID });
  const retake = () => set({ answers: [null, null, null, null, null], guideId: null });
  const q = QUIZ[current];

  return (
    <div className="grid lg:grid-cols-[1fr_1fr] gap-6 items-start">
      <div className="order-1 lg:order-2 lg:sticky lg:top-4">
        <TombStage answered={answered} tomb={tomb} characterId={guideId} compact={!wide} />
      </div>

      <div className="order-2 lg:order-1">
        <AnimatePresence mode="wait">
          {!done ? (
            <motion.div key={current} initial={{ opacity: 0, x: reduce ? 0 : 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : -24 }} transition={{ duration: reduce ? 0 : 0.3 }}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-[0.18em] text-gem" data-testid="text-quiz-progress">{current + 1} of 5 · {q.scene}</span>
                <button onClick={skip} className="text-sm font-semibold text-nile inline-flex items-center gap-1 hover:underline" data-testid="button-skip-quiz"><SkipForward size={15} /> Skip, show me the highlights</button>
              </div>
              <div className="h-1 rounded-full bg-sand2 mb-5 overflow-hidden"><motion.div className="h-full bg-gem" animate={{ width: `${((current + 1) / 5) * 100}%` }} /></div>
              <h2 className="font-display text-2xl md:text-3xl leading-tight mb-5" data-testid="text-quiz-question">{q.prompt}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {q.options.map((o, oi) => (
                  <motion.button key={oi} whileHover={reduce ? {} : { y: -3 }} whileTap={{ scale: 0.98 }} onClick={() => choose(current, oi)} data-testid={`button-option-${oi}`}
                    className="text-left card-sand p-4 hover:border-gem transition-colors group">
                    <span className="block w-8 h-1 rounded-full mb-3" style={{ background: TOMBS[o.tomb].stone }} />
                    <span className="block font-bold text-espresso group-hover:text-[#9A4A00]">{o.label}</span>
                    {o.detail && <span className="block text-sm text-charcoal/65 mt-1">{o.detail}</span>}
                  </motion.button>
                ))}
              </div>
              <button onClick={back} className="btn-ghost mt-6" data-testid="button-quiz-back"><ArrowLeft size={16} /> Back</button>
            </motion.div>
          ) : (
            <motion.div key="reveal" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 1.4, duration: reduce ? 0 : 0.5 }} className="card-sand p-6 md:p-8">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-gem">{TOMBS[guide.tomb].house}</span>
              <h2 className="font-display text-4xl mt-2" data-testid="text-guide-name">{guide.name}</h2>
              <p className="text-nile font-semibold">{guide.title}</p>
              <p className="mt-4 text-charcoal">{guide.personality}</p>
              <div className="mt-5 rounded-xl bg-white border border-sandline p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-charcoal/50 mb-1">What I'll do for you</div>
                <p className="text-espresso font-medium">{guide.promise}</p>
              </div>
              <div className="mt-6 flex flex-wrap gap-3 justify-between">
                <button className="btn-ghost" onClick={retake} data-testid="button-retake-quiz"><RotateCcw size={15} /> Retake quiz</button>
                <button className="btn-gem" onClick={onNext} data-testid="button-step3-next">Continue to Review & Pay <ArrowRight size={17} /></button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function useWide() {
  const q = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}
