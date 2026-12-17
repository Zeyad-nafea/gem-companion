/**
 * Visit planner, ported from the team's journey-planner notebook and refined with the scheduler's rule:
 * a must-see room is never dropped for crowding, it is moved to a quieter time instead.
 *
 * - slow pace: greedy by interest per minute (walk + queue + dwell) inside the time budget
 * - fast pace: the building in physical order, short skims, full stops at the two best rooms
 * - timeline order re-sorts the chosen rooms; food break after 90 min (75 with children) on long visits
 * - reduced mobility: 1.6x walking time, 1.2x dwell
 * - crowd-aware: load is forecast for the minute you would arrive, so busy rooms drop in rank or get a queue
 */
import { CHRONO, DIST, ZONE, ZONES, type Tag } from '@/data/gemMap';
import type { TombId } from '@/data/guides';
import { QUIZ } from '@/data/quiz';

export type Pace = 'slow' | 'fast';
export type Group = 'solo' | 'couple' | 'family_kids' | 'group';

export interface Profile {
  weights: Record<Tag, number>;
  pace: Pace;
  timeline: boolean;
  minutes: number;
  group: Group;
  reduced: boolean;
  wantTut: boolean;
  /** booked or pinned rooms that must stay in the plan */
  pins: string[];
  /** the two rooms whose story keys unlock on this visit (never shown to the visitor) */
  storyRooms: string[];
}

export type Action = 'visit' | 'stop' | 'skim' | 'meal' | 'rest';
export interface Stop {
  zone: string; action: Action; travel: number; wait: number; dwell: number;
  arrive: number; start: number; end: number; score: number; load: number | null;
  /** why the planner put it here, in the guide's words */
  why: string;
  /** shown instead of the zone name, e.g. a show held inside a hall */
  label?: string;
}

export type CrowdFn = (zone: string, clock: number) => number | null;

const SKIM = 3, MIN_SCORE = 25;
export const MUST_SEE = ['T05'];

/* ---------------- crowd ---------------- */
export const level = (l: number | null | undefined) => (l == null ? 'none' : l < 0.6 ? 'green' : l < 0.85 ? 'amber' : 'red') as 'none' | 'green' | 'amber' | 'red';
export const LEVEL_COLOR = { none: '#CFC6B8', green: '#3E8F5A', amber: '#E8A317', red: '#C8372D' };
export const LEVEL_LABEL = { none: 'No data', green: 'Calm', amber: 'Busy', red: 'Crowded' };
const crowdFactor = (l: number | null, hardCap?: number) => {
  if (l == null) return 1;
  if (hardCap != null && l >= hardCap) return 0;
  return Math.max(0.05, 1 - (0.6 * Math.max(0, l - 0.6)) / 0.4);
};
export const waitMin = (l: number | null) => (l == null || l < 0.85 ? 0 : Math.min(20, Math.round((20 * (l - 0.85)) / 0.15)));

/**
 * Demo forecast standing in for camera counts: arrivals peak around 11:30 (the notebook's gauss(120, 80) after 09:00),
 * lunch peaks at the cafés, and popular rooms fill first. `rush` adds a surge at the Tutankhamun rooms to show re-routing.
 */
export function demoCrowd(rush = false): CrowdFn {
  return (zone, clock) => {
    const z = ZONE[zone];
    if (!z) return null;
    const day = Math.exp(-((clock - 690) ** 2) / (2 * 110 ** 2));
    const lunch = Math.exp(-((clock - 780) ** 2) / (2 * 40 ** 2));
    let l = zone === 'F01' ? 0.25 + 0.7 * lunch : 0.12 + day * (0.16 * z.pop - 0.1);
    const h = [...zone].reduce((a, c) => a + c.charCodeAt(0), 0);
    l += Math.sin(clock / 23 + h) * 0.04;
    if (rush && zone.startsWith('T') && clock >= 600 && clock <= 735) l += 0.45 * Math.min(1, (735 - clock) / 20);
    return Math.max(0.03, Math.round(l * 100) / 100);
  };
}

/* ---------------- interest ---------------- */
const ALL_TAGS: Tag[] = ['lux', 'treasure', 'daily', 'story', 'dynasty', 'belief', 'kid', 'calm'];

/** Quiz answers lean toward a tomb; each tomb stands for a way of looking at the past. */
const TOMB_TAGS: Record<TombId, Partial<Record<Tag, number>>> = {
  gold: { lux: 1, treasure: 1 },
  limestone: { dynasty: 1, story: 0.4 },
  black: { belief: 1, story: 0.7 },
  green: { daily: 1, story: 0.5, calm: 0.6 },
};

export function weightsFromAnswers(answers: (number | null)[]): { weights: Record<Tag, number>; counts: Record<TombId, number> } {
  const counts: Record<TombId, number> = { gold: 0, limestone: 0, black: 0, green: 0 };
  answers.forEach((a, i) => { if (a != null && QUIZ[i]?.options[a]) counts[QUIZ[i].options[a].tomb] += 1; });
  const n = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
  const weights = Object.fromEntries(ALL_TAGS.map((t) => [t, 0.2])) as Record<Tag, number>;
  (Object.keys(counts) as TombId[]).forEach((tomb) => {
    Object.entries(TOMB_TAGS[tomb]).forEach(([t, v]) => { weights[t as Tag] += (1.6 * (counts[tomb] / n)) * (v as number); });
  });
  weights.kid = 0;
  return { weights, counts };
}

export function scores(p: Profile): Record<string, number> {
  const w = { ...p.weights, kid: p.group === 'family_kids' ? 1 : 0 };
  const raw: Record<string, number> = {};
  ZONES.forEach((z) => { if (!z.service || z.id === 'B01') raw[z.id] = Object.entries(z.tags).reduce((a, [t, v]) => a + (w[t as Tag] ?? 0) * (v as number), 0) + z.pop * 0.04; });
  const mx = Math.max(...Object.values(raw), 0.001);
  const s: Record<string, number> = {};
  Object.entries(raw).forEach(([z, r]) => { s[z] = Math.round((100 * r) / mx); });
  if (p.wantTut) ZONES.forEach((z) => { if (z.id.startsWith('T')) s[z.id] = Math.max(s[z.id], 92); });
  MUST_SEE.forEach((z) => { s[z] = Math.max(s[z] ?? 0, 90); });
  p.pins.forEach((z) => { s[z] = Math.max(s[z] ?? 0, 95); });
  p.storyRooms.forEach((z) => { s[z] = Math.max(s[z] ?? 0, 85); });
  return s;
}

/* ---------------- planner ---------------- */
const travel = (a: string, b: string, reduced: boolean) => (a === b ? 0 : Math.ceil((DIST[a]?.[b] ?? 30) * (reduced ? 1.6 : 1)));
const dwellOf = (z: string, p: Profile, action: Action, override?: number) => {
  if (override != null) return override;
  if (action === 'skim') return z === 'Z01' ? 2 : SKIM;
  const d = ZONE[z].dwell;
  return p.reduced ? Math.ceil(d * 1.2) : d;
};

export interface PlanOpts {
  start?: string;
  visited?: string[];
  /** minutes since the visit began */
  elapsed?: number;
  /** clock minute of day at which the visit began, e.g. 600 for 10:00 */
  entry: number;
  minutes?: number;
  ate?: boolean;
  crowd?: CrowdFn | null;
  hardCap?: number;
  /** add a rest stop soon (visitor is tired) */
  rest?: boolean;
}

export function planRoute(p: Profile, o: PlanOpts): Stop[] {
  const start = o.start ?? 'Z00';
  const visited = new Set(o.visited ?? []);
  const elapsed = o.elapsed ?? 0;
  const minutes = o.minutes ?? p.minutes - elapsed;
  const base = scores(p);
  const total = elapsed + minutes;
  const needFood = !o.ate && total >= 150;
  const foodD = total < 240 ? 20 : 35;
  const budget = minutes - (needFood ? foodD + 5 : 0) - (o.rest ? 15 : 0);
  const breakAfter = p.group === 'family_kids' ? 75 : 90;
  const crowd = o.crowd ?? null;
  const loadAt = (z: string, rel: number) => (crowd ? crowd(z, o.entry + rel) : null);
  const must = new Set([...MUST_SEE, ...p.pins].filter((z) => !visited.has(z)));

  const cands = Object.keys(base).filter((z) => !visited.has(z) && (z !== 'C01' || p.group === 'family_kids' || p.pins.includes('C01')));
  const adjAt = (z: string, rel: number) => base[z] * (must.has(z) ? 1 : crowdFactor(loadAt(z, rel), o.hardCap));

  const timeOf = (seq: string[], act: (z: string) => Action) => {
    let cur = start, t = elapsed;
    for (const z of seq) { t += travel(cur, z, p.reduced); t += waitMin(loadAt(z, t)) + dwellOf(z, p, act(z)); cur = z; }
    return t - elapsed;
  };

  let seq: string[] = [];
  let act: (z: string) => Action = () => 'visit';
  let deep = new Set<string>();

  if (p.pace === 'fast') {
    seq = CHRONO.filter((z) => cands.includes(z) && !['B01', 'C01'].includes(z) && adjAt(z, 0) > 0);
    const pickDeep = () => new Set([...seq].sort((a, b) => adjAt(b, 0) - adjAt(a, 0)).slice(0, 2));
    while (seq.length) {
      deep = pickDeep();
      act = (z) => (deep.has(z) || MUST_SEE.includes(z) ? 'stop' : 'skim');
      if (timeOf(seq, act) <= budget) break;
      const rest = seq.filter((z) => !deep.has(z) && !must.has(z));
      const pool = rest.length ? rest : seq;
      seq.splice(seq.indexOf(pool.reduce((m, z) => (adjAt(z, 0) < adjAt(m, 0) ? z : m))), 1);
    }
    deep = pickDeep();
  } else {
    const remaining = new Set(cands.filter((z) => base[z] >= MIN_SCORE || must.has(z)));
    let cur = start, used = 0;
    for (;;) {
      let best: { r: number; z: string; cost: number } | null = null;
      for (const z of remaining) {
        const tr = travel(cur, z, p.reduced);
        const cost = tr + waitMin(loadAt(z, elapsed + used + tr)) + dwellOf(z, p, 'visit');
        if (used + cost > budget) continue;
        const r = adjAt(z, elapsed + used + tr) / cost;
        if (!best || r > best.r) best = { r, z, cost };
      }
      if (!best) break;
      seq.push(best.z); remaining.delete(best.z); used += best.cost; cur = best.z;
    }
    if (!p.timeline) {
      // greedy picks WHAT to see; walk it in the shortest order (nearest neighbour) so the route never zig-zags between floors
      const left = [...seq]; const ordered: string[] = []; let at = start;
      while (left.length) {
        const n = left.reduce((m, z) => (travel(at, z, p.reduced) < travel(at, m, p.reduced) ? z : m));
        ordered.push(n); left.splice(left.indexOf(n), 1); at = n;
      }
      seq = ordered;
    }
    if (p.timeline) {
      seq.sort((a, b) => CHRONO.indexOf(a) - CHRONO.indexOf(b));
      while (seq.length && timeOf(seq, act) > budget) {
        const pool = seq.filter((z) => !must.has(z));
        if (!pool.length) break;
        seq.splice(seq.indexOf(pool.reduce((m, z) => (base[z] < base[m] ? z : m))), 1);
      }
    }
  }

  const build = (order: string[]): Stop[] => {
    const out: Stop[] = [];
    let cur = start, clock = elapsed, foodDone = !needFood, restDone = !o.rest;
    const add = (z: string, action: Action, d?: number, why = '') => {
      const tr = travel(cur, z, p.reduced);
      const arrive = clock + tr;
      const l = loadAt(z, arrive);
      const w = action === 'meal' || action === 'rest' ? 0 : waitMin(l);
      const dm = dwellOf(z, p, action, d);
      out.push({ zone: z, action, travel: tr, wait: w, dwell: dm, arrive, start: arrive + w, end: arrive + w + dm, score: base[z] ?? 0, load: l, why });
      cur = z; clock = arrive + w + dm;
    };
    for (const z of order) {
      if (!restDone) { add(p.reduced ? 'F01' : 'GD', 'rest', 15, 'A sit-down first. The plan waits for you.'); restDone = true; }
      if (!foodDone && clock >= breakAfter) { add('F01', 'meal', foodD, 'Lunch break, before the afternoon rooms.'); foodDone = true; }
      add(z, act(z));
    }
    if (!restDone) add(p.reduced ? 'F01' : 'GD', 'rest', 15, 'A sit-down first.');
    return out;
  };

  // drop the weakest optional rooms until the plan fits the time left
  const fit = (order: string[]) => {
    const q = [...order];
    let b = build(q);
    while (b.length && b[b.length - 1].end > total + 5) {
      const pool = q.filter((z) => !must.has(z) && !deep.has(z));
      if (!pool.length) break;
      q.splice(q.indexOf(pool.reduce((m, z) => (base[z] < base[m] ? z : m))), 1);
      b = build(q);
    }
    return q;
  };

  // crowded optional rooms are rerouted away from (the notebook's live re-plan)
  if (crowd) {
    const red = build(seq).filter((x) => !must.has(x.zone) && !p.storyRooms.includes(x.zone) && level(x.load) === 'red').map((x) => x.zone);
    seq = seq.filter((z) => !red.includes(z));
  }
  // scheduler rule: a must-see is never dropped for crowding; it is moved to the calmest time slot in the plan
  const crowdedMust = crowd ? [...must].filter((z) => seq.includes(z) && level(build(seq).find((x) => x.zone === z)!.load) === 'red') : [];
  crowdedMust.forEach((z) => seq.splice(seq.indexOf(z), 1));
  const missing = [...must].filter((z) => cands.includes(z) && !seq.includes(z));
  for (const z of missing) {
    let bestSeq: string[] | null = null, bestLoad = Infinity;
    for (let i = 0; i <= seq.length; i++) {
      const trial = fit([...seq.slice(0, i), z, ...seq.slice(i)]);
      const s = build(trial).find((x) => x.zone === z)!;
      const l = s.load ?? 0;
      if (l < bestLoad - 0.02) { bestLoad = l; bestSeq = trial; }
    }
    seq = bestSeq ?? [...seq, z];
  }
  // the Tutankhamun rooms tell one story: keep them in order (Rebirth stays put only if it was moved for crowding)
  const tRe = crowdedMust.includes('T05') ? /^T0[1-4]$/ : /^T0[1-5]$/;
  const tSlots = seq.map((z, i) => (tRe.test(z) ? i : -1)).filter((i) => i >= 0);
  const tSorted = tSlots.map((i) => seq[i]).sort();
  tSlots.forEach((i, k) => { seq[i] = tSorted[k]; });

  seq = fit(seq);
  const out = build(seq);

  // explain each stop
  const quietest = (z: string) => !!crowd && must.has(z);
  out.forEach((s) => {
    if (s.why) return;
    const lv = level(s.load);
    if (MUST_SEE.includes(s.zone) && quietest(s.zone)) s.why = lv === 'red' ? 'A must-see. Even at its quietest today there is a short queue.' : 'A must-see, timed for when the room is calmer.';
    else if (p.pins.includes(s.zone)) s.why = 'You booked this, so it stays in the plan.';
    else if (p.storyRooms.includes(s.zone)) s.why = 'I have something to tell you in this room.';
    else if (s.action === 'skim') s.why = 'A quick look on the way.';
    else if (s.action === 'stop') s.why = 'One of your two long stops on this route.';
    else if (lv === 'amber') s.why = 'A strong match for you. It is getting busy, so it comes now.';
    else s.why = s.score >= 85 ? 'One of your strongest matches.' : s.score >= 60 ? 'A good match for your answers.' : 'Close by, and fits your time.';
  });
  return out;
}

/* ---------------- from a booking ---------------- */
export interface BookingLike {
  answers: (number | null)[];
  guideId: string | null;
  stay: string;
  slot: string;
  addons: string[];
  immersive: string[];
  tickets: Record<string, number>;
  wheelchair: boolean | null;
  breaks?: boolean;
  variant?: string;
}

const STAY_MIN: Record<string, number> = { '2h': 120, half: 210, full: 330 };

export function profileFromBooking(b: BookingLike): Profile {
  const { weights, counts } = weightsFromAnswers(b.answers);
  const heads = Object.values(b.tickets).reduce((a, n) => a + n, 0);
  const kids = (b.tickets.child ?? 0) + (b.tickets.under6 ?? 0);
  const pins: string[] = [];
  if (b.addons.includes('childmuseum')) pins.push('C01');
  if (b.immersive.includes('mr')) pins.push('MR');
  const base: Profile = {
    weights,
    pace: 'slow',
    timeline: counts.limestone >= 2,
    minutes: STAY_MIN[b.stay] ?? 150,
    group: kids ? 'family_kids' : heads <= 1 ? 'solo' : heads === 2 ? 'couple' : 'group',
    reduced: !!b.wheelchair || (b.tickets.disability ?? 0) > 0,
    wantTut: b.guideId === 'tutankhamun' || counts.gold >= 2,
    pins,
    storyRooms: [],
  };
  return { ...base, storyRooms: pickStoryRooms(base) };
}

/** The booking's chosen plan: Recommended as is, Shorter skims on the way with two long stops, Slower adds a sit-down. */
export function profileFor(b: BookingLike): Profile {
  const p = profileFromBooking(b);
  if (b.variant === 'shorter') return { ...p, pace: 'fast', minutes: Math.min(p.minutes, 120) };
  if (b.variant === 'slower') return { ...p, pace: 'slow', reduced: p.reduced };
  return p;
}
/** Plan options for the booking's variant (Slower asks for an early rest stop). */
export const restFor = (b: BookingLike) => b.variant === 'slower' || !!b.breaks;

/** Two story keys per visit: the story rooms that best match this visitor. The rest wait for the next visit. */
export function pickStoryRooms(p: Profile): string[] {
  const s = scores({ ...p, storyRooms: [] });
  return ZONES.filter((z) => z.story).sort((a, b) => (s[b.id] ?? 0) - (s[a.id] ?? 0)).slice(0, 2).map((z) => z.id);
}

/** What the guide says on arrival in a story room. Story text itself comes from the team's story files. */
const STORY_LINE: Record<string, string> = {
  hatshepsut_imposter_syndrome: 'Look for Hatshepsut. She ruled as king, and still worried she was not enough. Stay a minute, I will tell you how she handled it.',
  akhenaten_black_and_white_thinking: 'Akhenaten is here. He saw the world in black and white, one god or nothing. Let me tell you what that cost him.',
  ramses_ii_fear_of_being_forgotten: 'Ramesses II put his name on everything. Ask me why a king that great was afraid of being forgotten.',
  tutankhamun_overcompensating: 'This room is about me. My thrones, my statues, all a little too big for a boy king. I will tell you why.',
};
export const storyLine = (key: string) => STORY_LINE[key] ?? 'I have a story for you in this room.';

export const clockStr = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
export const parseClock = (s: string) => { const [h, m] = (s || '10:00').split(':').map(Number); return h * 60 + (m || 0); };
