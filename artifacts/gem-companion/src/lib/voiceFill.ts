import { ADDONS, IMMERSIVE, emptyTickets, isEvening, slotsFor, todayISO, type Booking, type TicketKey } from '@/lib/booking';

/** What the server returns: booking fields the visitor mentioned, already shaped like the form. */
export type SpokenFields = Partial<Omit<Booking, 'tickets'>> & { tickets?: Partial<Record<TicketKey, number>> };

const NATIONALITIES = ['Egyptian', 'Arab national', 'British', 'American', 'German', 'French', 'Italian', 'Japanese', 'Chinese', 'Other'];
const LABEL: Partial<Record<keyof Booking, string>> = {
  kind: 'ticket type', category: 'category', tourLang: 'tour language', date: 'date', slot: 'time', stay: 'length of stay', tickets: 'tickets',
  addons: 'add-ons', immersive: 'experiences', name: 'name', email: 'email', mobile: 'phone', nationality: 'nationality', wheelchair: 'wheelchair',
  wheelchairCount: 'wheelchair', breaks: 'rest breaks', stroller: 'stroller', firstVisit: 'first visit', visitingWith: 'visiting with', childAge: "children's ages",
};

/** Send speech (or a typed sentence) to the server: Groq Whisper transcribes it, Gemini 2.5 Flash picks out the booking fields. */
export async function askVoiceFill(input: { audio?: Blob; text?: string; lang: 'en' | 'ar' }): Promise<{ transcript: string; fields: SpokenFields }> {
  const audio = input.audio ? await blobToBase64(input.audio) : undefined;
  const r = await fetch('/api/voice-fill', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audio, mime: input.audio?.type, text: input.text, lang: input.lang, today: todayISO(0) }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error ?? 'Voice filling failed. Please try again.');
  return data;
}

function blobToBase64(b: Blob) {
  return new Promise<string>((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(String(fr.result).split(',')[1] ?? '');
    fr.onerror = () => rej(fr.error);
    fr.readAsDataURL(b);
  });
}

/** Check every spoken field against the form's own rules and turn it into a safe update. Anything invalid is dropped. */
export function toPatch(f: SpokenFields, b: Booking): { patch: Partial<Booking>; filled: string[] } {
  const p: Partial<Booking> = {};
  const one = <T,>(v: unknown, ok: readonly T[]) => (ok.includes(v as T) ? (v as T) : undefined);
  const bool = (v: unknown) => (typeof v === 'boolean' ? v : undefined);
  const count = (v: unknown) => (typeof v === 'number' && v >= 0 && v <= 20 ? Math.round(v) : undefined);

  const kind = one(f.kind, ['admission', 'guided', 'experience'] as const); if (kind) p.kind = kind;
  const category = one(f.category, ['egyptian', 'foreign', 'expat'] as const); if (category) p.category = category;
  const tourLang = one(f.tourLang, ['en', 'ar'] as const); if (tourLang) p.tourLang = tourLang;
  if (typeof f.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.date) && f.date >= todayISO(0)) p.date = f.date;
  const stay = one(f.stay, ['2h', 'half', 'full'] as const); if (stay) p.stay = stay;
  if (Array.isArray(f.addons)) p.addons = f.addons.filter((a) => ADDONS.some((x) => x.id === a));
  if (Array.isArray(f.immersive)) {
    const date = p.date ?? b.date;
    p.immersive = f.immersive.filter((i) => IMMERSIVE.some((x) => x.id === i && (!x.eveningOnly || isEvening(date))));
  }
  if (f.tickets && typeof f.tickets === 'object') {
    const t = emptyTickets();
    (Object.keys(t) as TicketKey[]).forEach((k) => { t[k] = count(f.tickets?.[k]) ?? 0; });
    const cat = p.category ?? b.category;
    if (cat !== 'egyptian' && (p.kind ?? b.kind) !== 'experience') { t.adult += t.senior; t.senior = 0; }
    if (Object.values(t).some((n) => n > 0)) p.tickets = t;
  }
  if (typeof f.name === 'string' && f.name.trim().length > 1) p.name = f.name.trim();
  if (typeof f.email === 'string' && /^\S+@\S+\.\S+$/.test(f.email.trim())) { p.email = f.email.trim().toLowerCase(); if (p.email !== b.email) p.emailVerified = false; }
  if (typeof f.mobile === 'string' && f.mobile.replace(/\D/g, '').length >= 7) p.mobile = f.mobile.replace(/[^\d+]/g, '');
  const nat = one(f.nationality, NATIONALITIES); if (nat) p.nationality = nat;
  else if (p.category === 'egyptian') p.nationality = 'Egyptian';
  const wc = bool(f.wheelchair); if (wc !== undefined) p.wheelchair = wc;
  const wcn = count(f.wheelchairCount); if (wcn) { p.wheelchairCount = wcn; p.wheelchair = true; }
  const br = bool(f.breaks); if (br !== undefined) p.breaks = br;
  const st = bool(f.stroller); if (st !== undefined) p.stroller = st;
  const fv = bool(f.firstVisit); if (fv !== undefined) p.firstVisit = fv;
  const vw = one(f.visitingWith, ['solo', 'family', 'friends', 'school'] as const); if (vw) p.visitingWith = vw;
  const ca = one(f.childAge, ['Under 6', '6 to 10', '11 to 15', 'Mixed ages']); if (ca) p.childAge = ca;

  // the time must be one the chosen ticket actually offers on that day
  if (typeof f.slot === 'string') {
    const kindNow = p.kind ?? b.kind ?? 'admission';
    const date = p.date ?? b.date;
    let ok = slotsFor(date, kindNow || 'admission');
    const imm = p.immersive ?? b.immersive;
    if (kindNow === 'experience') ok = imm.includes('mr') ? ok.filter((x) => x !== '21:15') : imm.includes('sun') ? ['21:15'] : [];
    if (ok.includes(f.slot)) p.slot = f.slot;
  } else if (p.date || p.kind || p.immersive) {
    p.slot = '';
  }

  const filled = [...new Set((Object.keys(p) as (keyof Booking)[]).filter((k) => k !== 'emailVerified' && !(k === 'slot' && !p.slot)).map((k) => LABEL[k] ?? k))];
  return { patch: p, filled };
}
