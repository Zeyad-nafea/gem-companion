import { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Accessibility, Clock, Footprints } from 'lucide-react';
import { GemMap, FLOORS, MapKeyMobile } from '@/components/visit/GemMap';
import { ZONE, type FloorId } from '@/data/gemMap';
import { MUST_SEE, clockStr, type Stop } from '@/lib/journey';

const ACTION_LABEL: Record<Stop['action'], string> = { visit: 'Explore', stop: 'Long stop', skim: 'Quick look', meal: 'Lunch', rest: 'Rest' };

/** The booked tour plan drawn on the GEM map, floor by floor, with the stop list beside it. */
export function PlanOnMap({ stops, entry, crowdAt, wheelchair, keys = [] }: {
  stops: Stop[]; entry: number; crowdAt: (zone: string) => number | null; wheelchair: boolean; keys?: string[];
}) {
  const reduce = useReducedMotion();
  const firstFloor = (stops.some((s) => ZONE[s.zone].floor === 'galleries') ? 'galleries' : ZONE[stops[0]?.zone]?.floor ?? 'building') as FloorId;
  const [floor, setFloor] = useState<FloorId>(firstFloor);
  const [selected, setSelected] = useState<string | null>(null);
  const finish = stops.length ? stops[stops.length - 1].end : 0;
  const walk = stops.reduce((a, s) => a + s.travel, 0);
  const onFloor = (f: FloorId) => stops.filter((s) => ZONE[s.zone].floor === f).length;

  return (
    <div className="space-y-3" data-testid="plan-on-map">
      <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1 md:flex-wrap md:overflow-visible [scrollbar-width:none]" role="tablist">
        {FLOORS.map((f) => (
          <button key={f.id} role="tab" aria-selected={floor === f.id} onClick={() => setFloor(f.id)} data-testid={`tab-plan-floor-${f.id}`}
            className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${floor === f.id ? 'bg-espresso text-white border-espresso' : 'bg-white border-sandline text-espresso hover:border-gem'}`}>
            {f.label} {onFloor(f.id) > 0 && <span className={`ml-1 text-xs ${floor === f.id ? 'text-white/70' : 'text-charcoal/50'}`}>{onFloor(f.id)}</span>}
          </button>
        ))}
      </div>
      <GemMap floor={floor} stops={stops} visited={[]} current="Z00" crowdNow={crowdAt} selected={selected} keys={keys} legend="below"
        onSelect={(z) => setSelected((cur) => (cur === z ? null : z))} />
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-charcoal/75">
        <span className="inline-flex items-center gap-1"><Clock size={14} /> {clockStr(entry)} to about {clockStr(entry + finish)}</span>
        <span className="inline-flex items-center gap-1"><Footprints size={14} /> {walk} min walking</span>
        {wheelchair && <span className="inline-flex items-center gap-1 text-nile font-semibold"><Accessibility size={14} /> Step-free route</span>}
      </div>
      <ol className="grid sm:grid-cols-2 gap-1.5" data-testid="list-plan-stops">
        {stops.map((s, i) => {
          const z = ZONE[s.zone];
          return (
            <motion.li layout={!reduce} key={s.zone + s.action} onClick={() => { setSelected(s.zone); setFloor(z.floor); }}
              className={`flex gap-2.5 items-center p-2 rounded-xl cursor-pointer border ${selected === s.zone ? 'bg-white border-gem' : 'bg-white/60 border-transparent hover:bg-white'}`}
              data-testid={`row-plan-${s.zone}`}>
              <span className="w-6 h-6 shrink-0 rounded-full grid place-items-center text-[11px] font-bold text-white bg-nile">{i + 1}</span>
              <span className="w-1 self-stretch rounded-full" style={{ background: z.color }} />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-espresso truncate">{s.label ?? z.name}</span>
                <span className="block text-xs text-charcoal/60">{clockStr(entry + s.start)} · {ACTION_LABEL[s.action]} {s.dwell} min</span>
              </span>
              {MUST_SEE.includes(s.zone) && <span className="text-[10px] font-bold uppercase tracking-wider text-gem">Must-see</span>}
            </motion.li>
          );
        })}
      </ol>
      <MapKeyMobile floor={floor} />
      {selected && ZONE[selected] && (
        <p className="text-sm text-charcoal/80 rounded-xl bg-white border border-sandline p-3" data-testid="text-plan-zone">
          <b className="text-espresso">{ZONE[selected].name}.</b> {ZONE[selected].blurb}
        </p>
      )}
      <p className="text-xs text-charcoal/55">Map redrawn from the GEM brochures. Crowd dots are a simulated forecast for your entry time.</p>
    </div>
  );
}
