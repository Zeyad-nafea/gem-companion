import type { PlanVariant, StayId } from '@/data/planner';

/** What the visitor is buying. 'experience' = an immersive experience on its own, no museum admission. */
export type TicketKind = 'admission' | 'guided' | 'experience';
export type Category = 'egyptian' | 'foreign' | 'expat';
export type TicketKey = 'adult' | 'child' | 'student' | 'senior' | 'under6' | 'disability';
type Paid = 'adult' | 'child' | 'student' | 'senior';

export const KINDS: { id: TicketKind; label: string; sub: string; photo: string; pos?: string }[] = [
  { id: 'admission', label: 'Admission Ticket', sub: 'Explore the galleries at your own pace, with a personal guide plan.', photo: 'brand/gem-hero.jpg' },
  { id: 'guided', label: 'Guided Tour', sub: 'Admission plus a group tour with an Egyptologist, in Arabic or English.', photo: 'brand/gem-hero.jpg', pos: '50% 85%' },
  { id: 'experience', label: 'Immersive Experience Only', sub: 'Book Eternal Sun or the Mixed Reality Hall on its own, without gallery admission.', photo: 'brand/eternal-sun.jpg' },
];

/** Category names and messages as worded on tickets.gem.eg. */
export const CATEGORIES: { id: Category; label: string; note: string }[] = [
  { id: 'egyptian', label: 'Egyptian', note: 'For Egyptian citizens. A valid national ID is required on entry.' },
  { id: 'foreign', label: 'Arab or Other Nationality', note: 'This admission pass is for all non-Egyptian visitors, including Arab nationals.' },
  { id: 'expat', label: 'Expatriate', note: "Expatriate tickets are for foreigners living in Egypt only and require valid proof of residency upon entry. If you are visiting Egypt as a tourist, please select 'Arabs & Other Nationalities.'" },
];

/** Admission prices in EGP, from tickets.gem.eg (Dec 2026). The senior ticket exists for Egyptians only. */
export const PRICES: Record<Category, Record<Paid, number>> = {
  egyptian: { adult: 220, child: 110, student: 110, senior: 110 },
  foreign: { adult: 1830, child: 920, student: 920, senior: 0 },
  expat: { adult: 920, child: 460, student: 460, senior: 0 },
};
/** Guided tour supplement per paying visitor (illustrative). */
export const GUIDED_EXTRA: Record<Category, number> = { egyptian: 150, foreign: 450, expat: 300 };

export const TICKETS: { key: TicketKey; label: string; sub: string }[] = [
  { key: 'adult', label: 'Adult', sub: 'Ages 25 and over' },
  { key: 'student', label: 'Student', sub: 'Ages 13 to 24, valid student ID' },
  { key: 'child', label: 'Child', sub: 'Ages 6 to 12' },
  { key: 'senior', label: 'Senior', sub: 'Ages 60 and over' },
  { key: 'under6', label: 'Child under 6', sub: 'Free entry' },
  { key: 'disability', label: 'Visitor with disability', sub: 'Free entry' },
];
const PAID: Paid[] = ['adult', 'student', 'child', 'senior'];
export const isPaid = (k: TicketKey): k is Paid => (PAID as string[]).includes(k);

export function ticketPrice(b: Booking, k: TicketKey) {
  if (!isPaid(k) || b.kind === 'experience') return 0;
  return PRICES[b.category][k] + (b.kind === 'guided' ? GUIDED_EXTRA[b.category] : 0);
}

/** Add-ons as listed on tickets.gem.eg (names, prices, photos and details from the official site, Dec 2026). */
export type Addon = { id: string; label: string; tagline: string; desc: string; points: string[]; price: number; per: 'person' | 'child'; photo: string; minutes?: number };
export const ADDONS: Addon[] = [
  { id: 'audio', label: 'GEM Audio Guide', tagline: "Don't just see history, hear it", price: 270, per: 'person', photo: 'brand/addon-audio-guide.jpg',
    desc: "Egypt's first full-collection museum audio guide. Hear the stories behind every artefact in your own language.",
    points: ['Arabic, English, Japanese and German', '130 audio stops in five areas of the museum', 'Headphones included, no internet needed', 'A valid ID is held as a deposit for the device'] },
  { id: 'discovery', label: 'GEM Discovery Challenge', tagline: 'A treasure hunt through the galleries', price: 125, per: 'person', photo: 'brand/addon-discovery.jpg', minutes: 60,
    desc: "Seek clues, solve puzzles and decipher the hidden treasure's key with friends and family. Winners take home a souvenir.",
    points: ['Daily at 12 PM, 2 PM and 4 PM, plus 6 PM on Wed & Sat', 'Up to 1 hour, suitable for all ages', 'Each player needs a ticket and a smartphone', 'Under 12s play with someone 16 or older'] },
  { id: 'childmuseum', label: "Children's Museum", tagline: 'An ancient Egyptian adventure for young explorers', price: 150, per: 'child', photo: 'brand/addon-children-museum.jpg', minutes: 45,
    desc: "Hands-on learning that sparks your child's curiosity about ancient Egypt, with interactive zones and a guidebook.",
    points: ['Daily, 10:00 AM to 5:00 PM', 'For children aged 6 to 12', 'Children stay with an adult at all times', 'One accompanying adult per child enters free'] },
];

export const IMMERSIVE = [
  { id: 'sun', label: 'Eternal Sun', when: 'Wed & Sat after closing, 21:15', price: 900, photo: 'brand/es-inside.jpg', tagline: 'Where light, music and history converge',
    desc: 'Step into the Grand Hall after dark, where 5,000 years of heritage awaken in a 35-minute spectacle of projection mapping, light and bilingual storytelling.',
    note: 'Ages 6 and over; under 15s with an adult. Includes lasers and flashing lights. Partly open-air, bring a warm layer.', eveningOnly: true },
  { id: 'mr', label: 'Mixed Reality Hall', when: 'Daily, sessions every 30 min', price: 300, photo: 'brand/eternal-sun-2.jpg', tagline: 'The tomb, assembled around you',
    desc: 'Put on a HoloLens headset and watch the tomb of Tutankhamun assemble around you, object by object.',
    note: 'Ages 13 and over. 25 minute session.', eveningOnly: false },
];

/** How many of an add-on are charged: per visitor, or per child aged 6 to 12. */
export const addonQty = (b: Booking, a: Addon) => a.per === 'child' ? b.tickets.child : Math.max(1, headCount(b) - b.tickets.under6);

export interface Booking {
  termsAccepted: boolean;
  kind: TicketKind | '';
  category: Category;
  tourLang: 'en' | 'ar';
  date: string;
  slot: string;
  stay: StayId | '';
  tickets: Record<TicketKey, number>;
  addons: string[];
  immersive: string[];
  name: string;
  email: string;
  emailVerified: boolean;
  mobile: string;
  nationality: string;
  /** Set when an AI agent books on behalf of the visitor. */
  agent: { on: boolean; name: string; authorized: boolean };
  wheelchair: boolean | null;
  wheelchairCount: number;
  breaks: boolean;
  stroller: boolean;
  firstVisit: boolean | null;
  visitingWith: '' | 'solo' | 'family' | 'friends' | 'school';
  childAge: string;
  answers: (number | null)[];
  guideId: string | null;
  variant: PlanVariant;
}

export function todayISO(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const emptyTickets = (): Record<TicketKey, number> => ({ adult: 0, child: 0, student: 0, senior: 0, under6: 0, disability: 0 });

export const emptyBooking = (): Booking => ({
  termsAccepted: false, kind: '', category: 'foreign', tourLang: 'en',
  date: todayISO(1), slot: '', stay: '',
  tickets: emptyTickets(),
  addons: [], immersive: [],
  name: '', email: '', emailVerified: false, mobile: '', nationality: '',
  agent: { on: false, name: '', authorized: false },
  wheelchair: null, wheelchairCount: 1, breaks: false, stroller: false,
  firstVisit: null, visitingWith: '', childAge: '',
  answers: [null, null, null, null, null], guideId: null, variant: 'recommended',
});

export const isEvening = (iso: string) => {
  const d = new Date(iso + 'T12:00:00').getDay();
  return d === 3 || d === 6;
};

export function slotsFor(iso: string, kind: TicketKind | '' = 'admission') {
  if (kind === 'guided') return ['10:00', '12:00', '14:00'];
  if (kind === 'experience') return isEvening(iso) ? ['10:00', '12:00', '14:00', '16:00', '21:15'] : ['10:00', '12:00', '14:00', '16:00'];
  const base = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'];
  return isEvening(iso) ? [...base, '17:00', '18:00', '19:00'] : base;
}

export function paidCount(b: Booking) {
  return PAID.reduce((a, k) => a + b.tickets[k], 0);
}
export function headCount(b: Booking) {
  return Object.values(b.tickets).reduce((a, n) => a + n, 0);
}

const KIND_SHORT: Record<TicketKind, string> = { admission: 'Admission', guided: 'Guided tour', experience: 'Experience' };

export function lineItems(b: Booking) {
  const items: { label: string; amount: number }[] = [];
  const kind = b.kind || 'admission';
  TICKETS.forEach((t) => {
    const n = b.tickets[t.key];
    if (!n) return;
    if (kind === 'experience') return;
    items.push({ label: `${KIND_SHORT[kind]} · ${t.label} x ${n}`, amount: ticketPrice(b, t.key) * n });
  });
  const ppl = Math.max(kind === 'experience' ? 0 : 1, headCount(b) - b.tickets.under6);
  IMMERSIVE.forEach((i) => { if (b.immersive.includes(i.id) && ppl) items.push({ label: `${i.label} x ${ppl}`, amount: i.price * ppl }); });
  if (kind !== 'experience') ADDONS.forEach((a) => { const q = addonQty(b, a); if (b.addons.includes(a.id) && q) items.push({ label: `${a.label} x ${q}`, amount: a.price * q }); });
  return items;
}
export const total = (b: Booking) => lineItems(b).reduce((a, i) => a + i.amount, 0);
export const egp = (n: number) => `EGP ${n.toLocaleString('en-US')}`;
export const kindLabel = (k: TicketKind | '') => KINDS.find((x) => x.id === k)?.label ?? 'Ticket';

export const STORAGE_KEY = 'gem_companion_booking';
export const DRAFT_KEY = 'gem_companion_draft_v2';

export function load<T>(key: string): T | null {
  try { const r = localStorage.getItem(key); return r ? (JSON.parse(r) as T) : null; } catch { return null; }
}
export function save(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage unavailable */ }
}
export function clear(key: string) {
  try { localStorage.removeItem(key); } catch { /* storage unavailable */ }
}

function nextWeekday(day: number) {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  while (d.getDay() !== day) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Prefill from the URL so an AI agent can hand a ready booking to its user, e.g.
 * /?agent=Instinct&kind=admission&category=foreign&adult=2&date=2026-12-20&slot=10:00&name=Sara%20Ali&email=sara@example.com&mobile=%2B201001234567
 * Terms are never pre-accepted: the person (or agent acting with permission) accepts them on the page.
 */
export function fromQuery(search: string): Partial<Booking> | null {
  const q = new URLSearchParams(search);
  if (![...q.keys()].length) return null;
  const p: Partial<Booking> = {};
  const kind = q.get('kind');
  if (kind && KINDS.some((k) => k.id === kind)) p.kind = kind as TicketKind;
  const cat = q.get('category');
  if (cat && CATEGORIES.some((c) => c.id === cat)) p.category = cat as Category;
  const date = q.get('date');
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) p.date = date;
  if (q.get('slot')) p.slot = q.get('slot')!;
  if (q.get('lang') === 'ar' || q.get('lang') === 'en') p.tourLang = q.get('lang') as 'en' | 'ar';
  const tickets = emptyTickets();
  let any = false;
  TICKETS.forEach((t) => { const n = Number(q.get(t.key)); if (n > 0) { tickets[t.key] = Math.min(10, Math.floor(n)); any = true; } });
  if (any) p.tickets = tickets;
  const exp = q.get('experience');
  if (exp) p.immersive = exp.split(',').filter((id) => IMMERSIVE.some((i) => i.id === id));
  if (q.get('name')) p.name = q.get('name')!;
  if (q.get('email')) p.email = q.get('email')!;
  if (q.get('mobile')) p.mobile = q.get('mobile')!;
  if (q.get('agent')) p.agent = { on: true, name: q.get('agent')!, authorized: false };
  return Object.keys(p).length ? p : null;
}

export function scenario(n: 1 | 2): Booking {
  const b = emptyBooking();
  if (n === 1) {
    return { ...b, termsAccepted: true, kind: 'admission', category: 'egyptian', date: nextWeekday(4), slot: '10:00', stay: '2h', tickets: { ...b.tickets, adult: 1 }, addons: ['audio'],
      name: 'Laila Hassan', email: 'laila.hassan@example.com', emailVerified: true, mobile: '+20 100 482 1937', nationality: 'Egyptian',
      wheelchair: false, firstVisit: true, visitingWith: 'solo', answers: [0, 0, 0, 0, 0], guideId: 'tutankhamun' };
  }
  return { ...b, termsAccepted: true, kind: 'admission', category: 'foreign', date: nextWeekday(6), slot: '09:00', stay: 'full', tickets: { ...b.tickets, adult: 2, child: 1, under6: 1 }, addons: ['childmuseum', 'discovery'], immersive: ['mr'],
    name: 'Omar & Sarah Whitfield', email: 'whitfield.family@example.com', emailVerified: true, mobile: '+44 7700 913 284', nationality: 'British',
    wheelchair: false, breaks: true, stroller: true, firstVisit: true, visitingWith: 'family', childAge: 'Under 6',
    answers: [1, 1, 1, 1, 1], guideId: 'nefertari' };
}
