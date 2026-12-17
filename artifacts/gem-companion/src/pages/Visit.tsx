import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link } from 'wouter';
import { ArrowLeft, Check, Clock, Star, Coffee, Footprints, Hourglass, MapPin, Accessibility, Route, Users, Zap, RotateCcw, Info } from 'lucide-react';
import { Companion, type Gain } from '@/components/visit/Companion';
import { directions, pointsFor } from '@/lib/directions';
import type { GuideMood } from '@/components/three/GuideModel';
import { GemMap, FLOORS, MapKeyMobile } from '@/components/visit/GemMap';
import { ZONE, type FloorId } from '@/data/gemMap';
import { getGuide } from '@/data/guides';
import { LIFE_KEYS, keyState } from '@/data/keys';
import { KeyQuestion } from '@/components/visit/KeyQuestion';
import { STORAGE_KEY, load, type Booking } from '@/lib/booking';
import {
  LEVEL_COLOR, LEVEL_LABEL, MUST_SEE, clockStr, demoCrowd, level, parseClock, planRoute, profileFor, restFor, storyLine, type Profile, type Stop,
} from '@/lib/journey';

type Saved = { ref: string; booking: Booking };

/** A sample visitor, used when nobody has booked on this device yet. */
const DEMO: Booking = {
  termsAccepted: true, kind: 'admission', category: 'foreign', tourLang: 'en', date: '2026-12-12', slot: '10:00', stay: 'half',
  tickets: { adult: 2, child: 1, student: 0, senior: 0, under6: 0, disability: 0 }, addons: ['childmuseum'], immersive: [],
  name: 'Sara Ali', email: '', emailVerified: false, mobile: '', nationality: '', agent: { on: false, name: '', authorized: false },
  wheelchair: false, wheelchairCount: 1, breaks: false, stroller: false, firstVisit: true, visitingWith: 'family', childAge: '8',
  answers: [0, 0, 0, 0, 0], guideId: 'tutankhamun', variant: 'recommended',
};

const ACTION_LABEL: Record<Stop['action'], string> = { visit: 'Explore', stop: 'Long stop', skim: 'Quick look', meal: 'Lunch', rest: 'Rest' };

export default function Visit() {
  const reduce = useReducedMotion();
  const saved = useMemo(() => load<Saved>(STORAGE_KEY), []);
  const b = saved?.booking ?? DEMO;
  const demo = !saved;
  const guide = getGuide(b.guideId);
  const entry = parseClock(b.slot);

  const [profile, setProfile] = useState<Profile>(() => profileFor(b));
  const [visited, setVisited] = useState<string[]>([]);
  const [current, setCurrent] = useState('Z00');
  const [elapsed, setElapsed] = useState(0);
  const [ate, setAte] = useState(false);
  const [rest, setRest] = useState(() => restFor(b));
  const [rush, setRush] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [floor, setFloor] = useState<FloorId>(() => (['site', 'building', 'galleries'].find((f) => f === new URLSearchParams(location.search).get('floor')) as FloorId) ?? 'building');
  const [selected, setSelected] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [say, setSay] = useState<string>(`Good morning, ${b.name.split(' ')[0] || 'friend'}. ${guide.greeting} I will walk with you the whole way.`);
  const [mood, setMood] = useState<GuideMood>('greet');
  const [points, setPoints] = useState(0);
  const [gain, setGain] = useState<Gain | null>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };

  const crowd = useMemo(() => demoCrowd(rush), [rush]);
  const stops = useMemo(
    () => planRoute(profile, { start: current, visited: [...visited, current], elapsed, entry, ate, crowd, rest, minutes: left ?? undefined }),
    [profile, current, visited, elapsed, entry, ate, crowd, rest, left],
  );
  const crowdNow = (z: string) => crowd(z, entry + elapsed);
  const next = stops[0];
  const plannedTotal = visited.length + stops.filter((s) => s.action !== 'meal' && s.action !== 'rest').length;
  const finish = stops.length ? stops[stops.length - 1].end : elapsed;

  const arrive = () => {
    if (!next) return;
    const isRoom = next.action !== 'meal' && next.action !== 'rest';
    const g = pointsFor(next.zone, { mustSee: MUST_SEE.includes(next.zone), story: !!(ZONE[next.zone].story && profile.storyRooms.includes(next.zone)), action: next.action });
    const last = stops.length === 1;
    setPoints((p) => p + g.amount + (last ? 50 : 0));
    setGain({ key: Date.now(), amount: g.amount + (last ? 50 : 0), label: last ? 'Whole plan done' : g.label });
    timers.current.forEach(clearTimeout); timers.current = [];
    // the guide walks with you, then reacts when you arrive
    setMood('walk');
    later(reduce ? 0 : 1600, () => setMood(isRoom && (MUST_SEE.includes(next.zone) || last) ? 'cheer' : 'greet'));
    if (next.action === 'meal') { setAte(true); setSay('Fed and rested. The afternoon rooms are ready for you.'); }
    else if (next.action === 'rest') { setRest(false); setSay('Better? I moved nothing important, we just walk a little less now.'); }
    else {
      setVisited((v) => [...v, next.zone]);
      const z = ZONE[next.zone];
      setSay(z.story && profile.storyRooms.includes(z.id) ? storyLine(z.story)
        : MUST_SEE.includes(next.zone) ? 'There it is. Take your time, this is the one people cross the world for.' : `${z.name}. ${z.blurb}.`);
    }
    if (left != null) setLeft(Math.max(0, left - (next.end - elapsed)));
    setElapsed(next.end);
    setCurrent(next.zone);
    setFloor(ZONE[stops[1]?.zone ?? next.zone].floor);
    setSelected(null);
  };
  const tired = () => { setRest(true); setProfile((p) => ({ ...p, pace: 'slow' })); setSay('Let us sit for a while. I shortened what comes after so you still see what matters.'); };
  const hurry = () => { setLeft(30); setProfile((p) => ({ ...p, pace: 'fast' })); setSay('Thirty minutes. Quick looks on the way, one proper stop, and the mask never leaves the plan.'); };
  const surge = () => {
    setRush((r) => !r);
    setSay(rush ? 'The crowd at my galleries has eased.' : 'A big group just reached my galleries. I moved them later and the golden mask stays in your plan.');
  };
  const reset = () => {
    setVisited([]); setCurrent('Z00'); setElapsed(0); setAte(false); setRest(restFor(b)); setRush(false); setLeft(null);
    setProfile(profileFor(b)); setFloor('building'); setSay(`Back at the Grand Hall. ${guide.greeting}`);
    setPoints(0); setGain(null); setMood('greet');
  };

  const sel = selected ? ZONE[selected] : null;
  const selStop = selected ? stops.find((s) => s.zone === selected) : null;
  const selLoad = selected ? crowdNow(selected) : null;

  return (
    <div className="min-h-screen bg-sand">
      <header className="bg-white border-b border-sandline">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/" className="text-nile inline-flex items-center gap-1 text-sm font-semibold" data-testid="link-back-tickets"><ArrowLeft size={16} /> Tickets</Link>
          <img src={import.meta.env.BASE_URL + 'brand/gem-logo.webp'} alt="Grand Egyptian Museum" className="h-8 ml-2" />
          <span className="ml-auto text-xs font-bold uppercase tracking-[0.18em] text-gem">My visit</span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-5 pb-60 space-y-4">
        {demo && (
          <div className="rounded-xl bg-[#EEF3F8] border border-[#D6DFEE] px-4 py-2 text-sm text-nile flex items-center gap-2" data-testid="banner-demo">
            <Info size={15} /> Demo visit for a family of three. Book a ticket on this device to see your own plan.
          </div>
        )}

        {/* progress */}
        <section className="card-sand p-4 md:p-5 flex flex-wrap gap-x-8 gap-y-3 items-center">
          <div className="flex-1 min-w-[200px]">
            <div className="flex justify-between text-xs font-bold text-charcoal/60 mb-1"><span>Rooms seen</span><span data-testid="text-progress">{visited.length} of {plannedTotal}</span></div>
            <div className="flex gap-1">
              {Array.from({ length: plannedTotal }).map((_, i) => (
                <motion.span key={i} className="h-2.5 flex-1 rounded-full" animate={{ backgroundColor: i < visited.length ? '#3E8F5A' : '#EFE2CE' }} />
              ))}
            </div>
            <div className="text-xs text-charcoal/60 mt-1.5 flex items-center gap-1"><Clock size={12} /> {clockStr(entry + elapsed)} now · done about {clockStr(entry + finish)}</div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold uppercase tracking-wider text-charcoal/60">Points with {guide.name}</div>
            <motion.div key={points} initial={{ scale: reduce ? 1 : 1.15 }} animate={{ scale: 1 }} className="text-3xl font-extrabold text-[#9A4A00] inline-flex items-center gap-1.5" data-testid="text-points-total">
              <Star size={20} className="fill-current" /> {points}
            </motion.div>
          </div>
        </section>

        <div className="space-y-4">
          {/* map */}
          <section className="card-sand p-3 md:p-4">
            <div className="flex gap-2 mb-3 overflow-x-auto -mx-1 px-1 pb-1 md:flex-wrap md:overflow-visible [scrollbar-width:none]" role="tablist">
              {FLOORS.map((f) => (
                <button key={f.id} role="tab" aria-selected={floor === f.id} onClick={() => setFloor(f.id)} data-testid={`tab-floor-${f.id}`}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-sm font-semibold border transition-colors ${floor === f.id ? 'bg-espresso text-white border-espresso' : 'bg-white border-sandline text-espresso hover:border-gem'}`}>
                  {f.label} <span className={`font-normal ${floor === f.id ? 'text-white/70' : 'text-charcoal/50'}`}>· {f.sub}</span>
                </button>
              ))}
            </div>
            {/* the Keys of Life, visible from every floor; tap one to see it on the galleries map */}
            <div className="flex flex-wrap items-center gap-2 mb-3 rounded-xl bg-white border border-sandline px-3 py-2" data-testid="strip-life-keys">
              <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-gem mr-1">Keys of Life</span>
              {LIFE_KEYS.map((k) => {
                const st = keyState(k.zone, profile.storyRooms, visited);
                return (
                  <motion.button key={k.zone} onClick={() => { setFloor('galleries'); setSelected(k.zone); setOpenKey(k.zone); }} data-testid={`button-key-${k.zone}`}
                    aria-label={`${k.label} in ${ZONE[k.zone].name}: ${st === 'found' ? 'found' : st === 'waiting' ? 'on your path, locked' : 'next visit'}`}
                    whileHover={{ y: -3, scale: 1.12 }} whileTap={{ scale: 0.95 }} title={`${k.king}: ${k.topic}. Tap for the question`}
                    className={`relative w-9 h-11 grid place-items-center rounded-lg border bg-white hover:shadow-[0_6px_14px_rgba(90,50,16,.25)] transition-shadow ${st === 'waiting' ? 'border-[#F5A623]' : 'border-sandline'} hover:border-gem`}>
                    {st === 'waiting' && (
                      <motion.span className="absolute inset-0 rounded-lg" style={{ background: 'radial-gradient(circle, rgba(255,214,107,.95) 0%, rgba(245,166,35,.45) 45%, rgba(245,166,35,0) 75%)' }}
                        animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} />
                    )}
                    {st === 'found' && <span className="absolute inset-0 rounded-lg" style={{ background: 'radial-gradient(circle, rgba(255,214,107,.9) 0%, rgba(245,166,35,0) 75%)' }} />}
                    <motion.img src={import.meta.env.BASE_URL + k.img} alt="" className="relative h-9 w-auto"
                      animate={{ y: [0, -3, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: LIFE_KEYS.indexOf(k) * 0.6 }}
                      style={{ filter: (st === 'found' ? '' : st === 'waiting' ? 'saturate(.7) brightness(1.1) ' : 'grayscale(1) ') + 'drop-shadow(1px 3px 2px rgba(60,30,5,.45))', opacity: st === 'sealed' ? 0.5 : 1 }} />
                  </motion.button>
                );
              })}
              <span className="text-xs text-charcoal/65 ml-1" data-testid="text-keys-found">
                {LIFE_KEYS.filter((k) => keyState(k.zone, profile.storyRooms, visited) === 'found').length} of {profile.storyRooms.length} found on this visit · glowing keys are on your path
              </span>
            </div>
            <KeyQuestion zone={openKey} state={openKey ? keyState(openKey, profile.storyRooms, visited) : 'sealed'} onClose={() => setOpenKey(null)} />
            <GemMap floor={floor} stops={stops} visited={visited} current={current} crowdNow={crowdNow} selected={selected} onSelect={setSelected} keys={profile.storyRooms} />
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-charcoal/70">
              <span >Crowd levels are simulated for the demo</span>
            </div>
            <AnimatePresence>
              {sel && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-xl bg-white border border-sandline p-4" data-testid="card-zone-detail">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-xl text-espresso">{sel.name}</div>
                      <p className="text-sm text-charcoal/80 mt-0.5">{sel.blurb}</p>
                    </div>
                    <span className="shrink-0 text-xs font-bold px-2 py-1 rounded-full text-white" style={{ background: LEVEL_COLOR[level(selLoad)] }}>
                      {LEVEL_LABEL[level(selLoad)]}{selLoad != null ? ` · ${Math.round(selLoad * 100)}%` : ''}
                    </span>
                  </div>
                  <div className="text-sm mt-2 text-nile font-semibold">
                    {visited.includes(sel.id) ? 'Already seen' : selStop ? `In your plan at ${clockStr(entry + selStop.start)}` : 'Not in your plan right now'}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* plan */}
          <section className="grid lg:grid-cols-2 gap-4 items-start">
            <div className="space-y-3">
            {next ? (
              <div className="card-sand p-4 border-gem" data-testid="card-next-stop">
                <div className="text-xs font-bold uppercase tracking-[0.18em] text-gem">Next · {ACTION_LABEL[next.action]}</div>
                <div className="font-display text-2xl text-espresso mt-1" data-testid="text-next-stop">{ZONE[next.zone].name}</div>
                <p className="text-sm text-charcoal/80 mt-1">{next.why}</p>
                <div className="flex flex-wrap gap-3 mt-2 text-sm text-charcoal/75">
                  <span className="inline-flex items-center gap-1"><Footprints size={14} /> {next.travel} min walk</span>
                  {next.wait > 0 && <span className="inline-flex items-center gap-1 text-[#C8372D]"><Hourglass size={14} /> {next.wait} min queue</span>}
                  <span className="inline-flex items-center gap-1"><Clock size={14} /> {next.dwell} min there</span>
                </div>
                <button className="btn-gem mt-3 w-full justify-center" onClick={arrive} data-testid="button-arrived"><Check size={16} /> I'm done here, what's next</button>
              </div>
            ) : (
              <div className="card-sand p-5 text-center" data-testid="card-visit-done">
                <div className="font-display text-2xl text-espresso">That's the whole plan</div>
                <p className="text-sm text-charcoal/75 mt-1">{visited.length} rooms seen. The shops are on the ground floor, next to the cafés.</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button className="btn-ghost justify-center text-sm" onClick={tired} data-testid="button-tired"><Coffee size={15} /> I'm tired</button>
              <button className="btn-ghost justify-center text-sm" onClick={hurry} data-testid="button-hurry"><Zap size={15} /> 30 min left</button>
              <button className={`btn-ghost justify-center text-sm ${rush ? '!border-[#C8372D] !text-[#C8372D]' : ''}`} onClick={surge} data-testid="button-crowd-surge"><Users size={15} /> {rush ? 'End crowd surge' : 'Crowd surge (demo)'}</button>
              <button className="btn-ghost justify-center text-sm" onClick={() => setProfile((p) => ({ ...p, reduced: !p.reduced }))} aria-pressed={profile.reduced} data-testid="button-mobility">
                <Accessibility size={15} /> {profile.reduced ? 'Step-free on' : 'Step-free route'}
              </button>
            </div>
            <div className="flex gap-2 text-sm">
              <button onClick={() => setProfile((p) => ({ ...p, timeline: !p.timeline }))} aria-pressed={profile.timeline} data-testid="button-timeline"
                className={`flex-1 rounded-full border px-3 py-1.5 font-semibold ${profile.timeline ? 'bg-espresso text-white border-espresso' : 'bg-white border-sandline text-espresso'}`}>
                <Route size={14} className="inline -mt-0.5" /> In time order
              </button>
              <button onClick={reset} className="rounded-full border border-sandline bg-white px-3 py-1.5 font-semibold text-espresso" data-testid="button-reset-visit"><RotateCcw size={14} className="inline -mt-0.5" /> Restart</button>
            </div>

            </div>
            <div className="space-y-3">
            <ol className="card-sand p-2 max-h-[460px] overflow-auto" data-testid="list-plan">
              {stops.map((s, i) => {
                const z = ZONE[s.zone];
                const lv = level(s.load);
                return (
                  <motion.li layout={!reduce} key={s.zone + s.action} onClick={() => { setSelected(s.zone); setFloor(z.floor); }}
                    className={`flex gap-3 items-center p-2.5 rounded-xl cursor-pointer hover:bg-white ${selected === s.zone ? 'bg-white' : ''}`} data-testid={`row-stop-${s.zone}`}>
                    <span className="w-7 h-7 shrink-0 rounded-full grid place-items-center text-xs font-bold text-white" style={{ background: i === 0 ? '#F57C00' : '#1F478C' }}>{i + 1}</span>
                    <span className="w-1.5 self-stretch rounded-full" style={{ background: z.color }} />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-espresso truncate">{z.name}</span>
                      <span className="block text-xs text-charcoal/60">{clockStr(entry + s.start)} · {ACTION_LABEL[s.action]} {s.dwell} min{s.wait ? ` · ${s.wait} min queue` : ''}</span>
                    </span>
                    {MUST_SEE.includes(s.zone) && <span className="text-[10px] font-bold uppercase tracking-wider text-gem">Must-see</span>}
                    {s.action !== 'meal' && s.action !== 'rest' && <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: LEVEL_COLOR[lv] }} title={LEVEL_LABEL[lv]} />}
                  </motion.li>
                );
              })}
            </ol>
            <p className="text-xs text-charcoal/55 flex gap-1.5"><MapPin size={13} className="shrink-0 mt-0.5" />
              Map redrawn from the GEM brochures. Walking times, room capacities and the crowd forecast are our team's assumptions until GEM sensor data is connected.
            </p>
            </div>
          </section>
          <MapKeyMobile floor={floor} />
        </div>
      </main>
      <Companion guide={guide} say={say} mood={mood} points={points} gain={gain}
        direction={next ? directions(current, next.zone) || null : null} />
    </div>
  );
}
