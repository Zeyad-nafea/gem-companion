import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, Bot, CalendarDays, Clock, CreditCard, Download, Gamepad2, Loader2, MapPin, Smartphone, Sparkles, Ticket, Users } from 'lucide-react';
import { Link } from 'wouter';
import { Guide3D } from '@/components/GuideAvatar';
import { TourPlanFlowChart } from '@/components/TourPlanFlowChart';
import { Drawer } from '@/components/Overlay';
import { PlanOnMap } from '@/components/visit/PlanOnMap';
import { buildPlan, fmtMinutes, STAYS, type PlanVariant } from '@/data/planner';
import { ZONE } from '@/data/gemMap';
import { demoCrowd, parseClock, planRoute, profileFor, restFor, type Stop } from '@/lib/journey';
import { DEFAULT_GUIDE_ID, TOMBS, getGuide } from '@/data/guides';
import { CATEGORIES, STORAGE_KEY, egp, headCount, kindLabel, lineItems, save, total, type Booking } from '@/lib/booking';

/** The guide in 3D. */
function GuideHero({ id, mood }: { id: string; mood: 'greet' | 'cheer' }) {
  return <Guide3D id={id} mood={mood} className="w-[260px] h-[300px]" />;
}

type Props = { b: Booking; set: (p: Partial<Booking>) => void; onBack: () => void; onPaid: (ref: string) => void };
const VARIANTS: { id: PlanVariant; label: string; sub: string }[] = [
  { id: 'recommended', label: 'Recommended', sub: 'Balanced for your stay' },
  { id: 'shorter', label: 'Shorter', sub: 'Just the essentials' },
  { id: 'slower', label: 'Slower & Quieter', sub: 'More pauses, less rush' },
];

/** One summary row per stop, shared by the review, the ticket and the guide preview. */
type Row = { id: string; label: string; minutes: number; color: string };

/** Experience-only plans drawn on the map too: where each booked experience happens (Eternal Sun is shown in the Grand Hall). */
const EXP_ZONE: Record<string, { zone: string; label?: string }> = {
  mr: { zone: 'MR' }, sun: { zone: 'Z00', label: 'Eternal Sun · Grand Hall' },
};
function experienceRoute(legacy: ReturnType<typeof buildPlan>): Stop[] {
  let t = 0;
  return legacy.flatMap((s) => {
    const z = EXP_ZONE[s.id] ?? (s.type === 'Shop' ? { zone: 'F01' } : null);
    if (!z) return [];
    const travel = 4, arrive = t + travel, end = arrive + s.minutes;
    const stop: Stop = { zone: z.zone, label: z.label ?? s.label, action: s.type === 'Shop' ? 'meal' : 'visit', travel, wait: 0, dwell: s.minutes, arrive, start: arrive, end, score: 0, load: null, why: s.note ?? '' };
    t = end;
    return [stop];
  });
}

export function usePlan(b: Booking) {
  const guide = getGuide(b.guideId ?? DEFAULT_GUIDE_ID);
  const entry = parseClock(b.slot);
  const crowd = useMemo(() => demoCrowd(false), []);
  // gallery tickets: the team's planner, drawn on the GEM map
  // experience-only tickets: no gallery route, just arrival and the experience itself
  const legacy = useMemo(() => (b.kind !== 'experience' ? [] : buildPlan({ stay: b.stay || '2h', tomb: guide.tomb, addons: b.addons, immersive: b.immersive, wheelchair: !!b.wheelchair, breaks: b.breaks, slot: b.slot }, b.variant)
    .filter((s) => s.type === 'Arrival' || s.type === 'Immersive' || s.type === 'Shop')), [b, guide.tomb]);
  const route = useMemo<Stop[]>(
    () => (b.kind === 'experience' ? experienceRoute(legacy) : planRoute(profileFor(b), { entry, crowd, rest: restFor(b) })),
    [b, entry, crowd, legacy],
  );
  const rows: Row[] = route.length
    ? route.map((s) => ({ id: s.zone + s.action, label: s.label ?? ZONE[s.zone].name, minutes: s.dwell, color: ZONE[s.zone].color }))
    : legacy.map((s) => ({ id: s.id, label: s.label, minutes: s.minutes, color: s.color }));
  const minutes = route.length ? route[route.length - 1].end : legacy.reduce((a, s) => a + s.minutes, 0);
  const crowdAt = (z: string) => crowd(z, entry + (route.find((s) => s.zone === z)?.arrive ?? 0));
  return { guide, route, legacy, rows, minutes, entry, crowdAt };
}

export function Step4({ b, set, onBack, onPaid }: Props) {
  const { guide, route, legacy, rows, entry, crowdAt } = usePlan(b);
  const [paying, setPaying] = useState(false);
  const items = lineItems(b);
  const date = new Date(b.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

  const pay = () => {
    setPaying(true);
    setTimeout(() => {
      const ref = 'GEM-' + b.date.replace(/-/g, '').slice(2) + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      save(STORAGE_KEY, { ref, createdAt: new Date().toISOString(), booking: b, total: total(b), plan: rows });
      setPaying(false);
      onPaid(ref);
    }, 1100);
  };

  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="space-y-6">
        <section className="card-sand p-5 md:p-6 flex items-center gap-4">
          <div className="shrink-0 rounded-full bg-white border border-sandline overflow-hidden w-[84px] h-[84px] grid place-items-center"><Guide3D id={guide.id} portrait className="w-full h-full" /></div>
          <div>
            <div className="text-xs font-bold uppercase tracking-[0.18em] text-gem">{TOMBS[guide.tomb].house}</div>
            <h2 className="font-display text-2xl">{guide.name} planned your day</h2>
            <p className="text-sm text-charcoal/75 mt-0.5">"{guide.greeting}"</p>
          </div>
        </section>

        <section className="card-sand p-5 md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
            <h3 className="font-display text-xl">Your tour plan</h3>
            <div className="flex flex-wrap gap-1 rounded-full bg-white border border-sandline p-1" role="tablist">
              {VARIANTS.map((v) => (
                <button key={v.id} role="tab" aria-selected={b.variant === v.id} onClick={() => set({ variant: v.id })} title={v.sub} data-testid={`button-variant-${v.id}`}
                  className={`px-3.5 py-1.5 rounded-full text-sm font-semibold transition ${b.variant === v.id ? 'bg-nile text-white' : 'text-espresso hover:bg-sand2'}`}>{v.label}</button>
              ))}
            </div>
          </div>
          {route.length
            ? <PlanOnMap stops={route} entry={entry} crowdAt={crowdAt} wheelchair={!!b.wheelchair} keys={b.kind === 'experience' ? [] : profileFor(b).storyRooms} />
            : <TourPlanFlowChart stops={legacy} wheelchair={!!b.wheelchair} slot={b.slot} variantKey={b.variant} />}
        </section>
      </div>

      <aside className="card-sand p-5 md:p-6 lg:sticky lg:top-4">
        <h3 className="font-display text-xl mb-3">Booking summary</h3>
        <div className="text-sm space-y-1.5 mb-4">
          <div className="flex items-center gap-2"><CalendarDays size={15} className="text-gem" /> {date}</div>
          <div className="flex items-center gap-2"><Clock size={15} className="text-gem" /> {b.kind === 'experience' ? 'Session' : 'Entry'} {b.slot}{b.stay && b.kind !== 'experience' ? ` · ${STAYS.find((s) => s.id === b.stay)?.label}` : ''}</div>
          <div className="flex items-center gap-2"><Ticket size={15} className="text-gem" /> {kindLabel(b.kind)}{b.kind !== 'experience' ? ` · ${CATEGORIES.find((c) => c.id === b.category)?.label}` : ''}{b.kind === 'guided' ? ` · ${b.tourLang === 'ar' ? 'Arabic' : 'English'} tour` : ''}</div>
          <div className="flex items-center gap-2"><Users size={15} className="text-gem" /> {b.name || 'Guest'}</div>
          {b.agent.on && <div className="flex items-center gap-2 text-nile font-semibold" data-testid="text-agent-summary"><Bot size={15} /> Booked by {b.agent.name} on the visitor's behalf</div>}
        </div>
        <div className="divide-y divide-sandline border-y border-sandline">
          {items.map((i) => (
            <div key={i.label} className="flex justify-between py-2 text-sm"><span>{i.label}</span><span className="font-semibold">{i.amount ? egp(i.amount) : 'Free'}</span></div>
          ))}
        </div>
        <div className="flex justify-between items-baseline mt-4"><span className="font-semibold">Total</span><span className="font-display text-2xl text-espresso" data-testid="text-summary-total">{egp(total(b))}</span></div>
        <button className="btn-gem w-full mt-5" onClick={pay} disabled={paying} data-testid="button-pay">
          {paying ? <><Loader2 size={17} className="animate-spin" /> Processing</> : <><CreditCard size={17} /> Pay (Test Demo)</>}
        </button>
        <p className="text-[11px] text-center text-charcoal/55 mt-2">No card is charged. This is a test payment.</p>
        <button className="btn-ghost w-full mt-3" onClick={onBack} data-testid="button-step4-back"><ArrowLeft size={15} /> Back to guide</button>
      </aside>
    </div>
  );
}

function QR({ seed }: { seed: string }) {
  const cells = useMemo(() => {
    let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return Array.from({ length: 21 * 21 }, (_, i) => { h = (h * 1103515245 + 12345) >>> 0; const x = i % 21, y = Math.floor(i / 21);
      const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      if (finder) { const fx = x > 13 ? x - 14 : x, fy = y > 13 ? y - 14 : y; return fx === 0 || fx === 6 || fy === 0 || fy === 6 || (fx > 1 && fx < 5 && fy > 1 && fy < 5); }
      return (h >> 16) % 2 === 0; });
  }, [seed]);
  return (
    <svg viewBox="0 0 21 21" className="w-36 h-36" data-testid="img-qr" shapeRendering="crispEdges">
      <rect width="21" height="21" fill="#fff" />
      {cells.map((on, i) => on && <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#2A1A0C" />)}
    </svg>
  );
}

export function Confirmation({ b, refCode, onNew }: { b: Booking; refCode: string; onNew: () => void }) {
  const reduce = useReducedMotion();
  const { guide, rows: stops, minutes } = usePlan(b);
  const [open, setOpen] = useState(false);
  const sessions = Math.max(1, headCount(b) - b.tickets.under6);
  const date = new Date(b.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div className="grid lg:grid-cols-[1fr_1fr] gap-6 items-center">
      <motion.div initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} className="card-sand overflow-hidden">
        <div className="bg-espresso text-white px-6 py-4 flex justify-between items-center">
          <span className="font-display text-lg">Grand Egyptian Museum</span>
          <span className="text-xs uppercase tracking-widest opacity-80">E-Ticket</span>
        </div>
        <div className="p-6 flex flex-col sm:flex-row gap-6 items-center">
          <div className="p-2 bg-white rounded-xl border border-sandline"><QR seed={refCode} /></div>
          <div className="flex-1 space-y-1">
            <div className="text-xs uppercase tracking-widest text-charcoal/55">Booking reference</div>
            <div className="font-display text-2xl text-espresso" data-testid="text-booking-ref">{refCode}</div>
            <div className="text-sm">{date} · Entry {b.slot}</div>
            <div className="text-sm">{b.name} · {kindLabel(b.kind)}</div>
            {b.agent.on && <div className="text-xs text-nile font-semibold inline-flex items-center gap-1" data-testid="text-agent-confirmation"><Bot size={13} /> Booked by {b.agent.name} for {b.name.split(' ')[0]}</div>}
            <div className="text-sm font-bold text-nile">{egp(total(b))} paid (test)</div>
          </div>
        </div>
        <div className="meander mx-6" />
        <div className="p-6 text-sm">
          <b className="text-espresso">Your plan:</b> {stops.length} stops, about {fmtMinutes(minutes)} — {stops.slice(0, 4).map((s) => s.label).join(', ')}{stops.length > 4 ? ' and more' : ''}.
        </div>
      </motion.div>

      <div className="text-center flex flex-col items-center">
        <GuideHero id={guide.id} mood="cheer" />
        <h2 className="font-display text-3xl mt-2">You're booked.</h2>
        <p className="text-charcoal/75 max-w-sm mt-1">{guide.name}: "I'll be waiting at the Grand Hall. Bring comfortable shoes."</p>
        <div className="flex flex-wrap gap-3 justify-center mt-5">
          <Link href="/visit" className="btn-gem" data-testid="link-start-visit"><MapPin size={16} /> Start my visit</Link>
          <button className="btn-ghost" onClick={() => setOpen(true)} data-testid="button-open-guide"><Sparkles size={16} /> Preview my guide</button>
          <button className="btn-ghost" onClick={() => window.print()} data-testid="button-download-ticket"><Download size={15} /> Save ticket</button>
          <button className="btn-ghost" onClick={onNew} data-testid="button-new-booking">New booking</button>
        </div>
      </div>

      <section className="lg:col-span-2 card-sand p-5 md:p-6 grid md:grid-cols-[1fr_auto] gap-5 items-center" data-testid="card-tour-assistant">
        <div>
          <div className="text-xs font-bold uppercase tracking-[0.18em] text-gem">Your tour assistant</div>
          <h3 className="font-display text-2xl mt-1">{sessions} tour assistant session{sessions === 1 ? '' : 's'} unlocked</h3>
          <p className="text-sm text-charcoal/80 mt-1 max-w-2xl">
            On your visit day, {guide.name} lives in the GEM Companion tour assistant, a separate site we send to <b>{b.email || 'your email'}</b> with this booking.
            Every ticket opens one session, all using the same email and mobile number{b.mobile ? ` (${b.mobile})` : ''}. {sessions > 1 ? `Your group of ${sessions} moves together, but each phone gets its own session for the gallery games and the group discount.` : 'Book for a group and each phone gets its own session for the gallery games.'}
          </p>
        </div>
        <div className="flex md:flex-col gap-2 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full bg-white border border-sandline px-3 py-1.5"><Smartphone size={15} className="text-gem" /> {sessions} phone{sessions === 1 ? '' : 's'}</span>
          <span className="inline-flex items-center gap-2 rounded-full bg-white border border-sandline px-3 py-1.5"><Gamepad2 size={15} className="text-gem" /> Group games</span>
        </div>
      </section>

      <Drawer open={open} onClose={() => setOpen(false)} title="My Guide — visit day preview">
        <div className="rounded-2xl p-6 text-center" style={{ background: `radial-gradient(circle at 50% 30%, ${TOMBS[guide.tomb].glow}55, #FDF8F0 70%)` }}>
          <div className="flex justify-center"><GuideHero id={guide.id} mood="greet" /></div>
        </div>
        <div className="mt-4 rounded-2xl bg-sand2 border border-sandline p-4 relative">
          <div className="text-xs font-bold text-gem uppercase tracking-wider">{guide.name}</div>
          <p className="text-espresso mt-1">Good morning, {b.name.split(' ')[0] || 'friend'}. {guide.greeting}</p>
        </div>
        <div className="mt-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-charcoal/55">First up</div>
          {stops.slice(0, 3).map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-xl bg-white border border-sandline p-3">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
              <span className="flex-1 font-semibold text-espresso text-sm">{s.label}</span>
              <span className="text-xs text-charcoal/60">{s.minutes} min</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-charcoal/55 mt-5">The full tour assistant, with the map, live route and room stories, opens on its own site on your visit day.</p>
      </Drawer>
    </div>
  );
}
