import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Accessibility, ArrowDown, Clock, Footprints, Users } from 'lucide-react';
import { fmtMinutes, planTotals, type PlanStop } from '@/data/planner';

export function TourPlanFlowChart({ stops, wheelchair, slot, variantKey }: { stops: PlanStop[]; wheelchair: boolean; slot: string; variantKey: string }) {
  const reduce = useReducedMotion();
  const { minutes, effort } = planTotals(stops);
  let clock = slot ? Number(slot.slice(0, 2)) * 60 : 9 * 60;
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-5 text-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sandline px-3 py-1.5 text-espresso font-semibold" data-testid="text-plan-duration"><Clock size={15} /> {fmtMinutes(minutes)}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sandline px-3 py-1.5"><Footprints size={15} className="text-gem" /> {effort}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-sandline px-3 py-1.5"><Users size={15} className="text-nile" /> Quieter route for your time slot</span>
      </div>
      <AnimatePresence mode="wait">
        <motion.ol key={variantKey} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.25 }}
          className="relative grid gap-0" data-testid="flowchart-plan">
          {stops.map((s, i) => {
            const start = clock;
            clock += s.minutes + 5;
            const time = `${String(Math.floor(start / 60) % 24).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`;
            const right = i % 2 === 1;
            return (
              <motion.li key={s.id} initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.05 }}
                className="flex flex-col items-center" data-testid={`node-stop-${s.id}`}>
                <div className={`w-full md:w-[78%] ${right ? 'md:ml-auto' : 'md:mr-auto'} flex items-stretch rounded-2xl bg-white border border-sandline overflow-hidden shadow-[0_6px_18px_-12px_rgba(90,50,16,.35)]`}>
                  <div className="w-2 shrink-0" style={{ background: s.color }} />
                  <div className="flex-1 p-3.5 flex gap-3 items-center">
                    <div className="w-11 h-11 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: s.color }}>{String(i + 1).padStart(2, '0')}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-[15px]">{s.label}</h4>
                        {s.pill && <span className="text-[11px] font-bold uppercase tracking-wide rounded-full px-2 py-0.5" style={{ background: s.pill === 'Immersive' ? '#1F478C' : '#F57C00', color: '#fff' }}>{s.pill}</span>}
                        {wheelchair && <span className="inline-flex items-center gap-1 text-[11px] text-nile font-semibold"><Accessibility size={13} /> Ramp & lift route</span>}
                      </div>
                      <p className="text-sm text-charcoal/80 truncate">{s.note}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs text-charcoal/60">{time}</div>
                      <div className="font-bold text-espresso text-sm">{s.minutes} min</div>
                      <div className="text-[11px] uppercase tracking-wider text-charcoal/60">{s.type}</div>
                    </div>
                  </div>
                </div>
                {i < stops.length - 1 && (
                  <div className="h-8 flex flex-col items-center text-[#C9A46A]"><div className="w-px flex-1 bg-[#E0CBA8]" /><ArrowDown size={14} /></div>
                )}
              </motion.li>
            );
          })}
        </motion.ol>
      </AnimatePresence>
    </div>
  );
}

export default TourPlanFlowChart;
