import type { TombId } from './guides';

export type PlanVariant = 'recommended' | 'shorter' | 'slower';
export type StopType = 'Arrival' | 'Gallery' | 'Highlight' | 'Add-on' | 'Immersive' | 'Break' | 'Garden' | 'Shop';

export interface PlanStop {
  id: string;
  label: string;
  minutes: number;
  type: StopType;
  color: string;
  note: string;
  pill?: string;
}

export interface PlanInput {
  stay: StayId;
  tomb: TombId;
  addons: string[];
  immersive: string[];
  wheelchair: boolean;
  breaks: boolean;
  slot: string;
}

export type StayId = '2h' | 'half' | 'full';
export const STAYS: { id: StayId; label: string; sub: string; minutes: number }[] = [
  { id: '2h', label: 'About 2 hours', sub: 'The essentials', minutes: 120 },
  { id: 'half', label: 'Half day', sub: '3 to 4 hours', minutes: 220 },
  { id: 'full', label: 'Full day', sub: '6 hours or more', minutes: 380 },
];

const GAL = {
  green: '#3E8F5A', blue: '#2C64B0', orange: '#F57C00', red: '#B83A2E',
  stone: '#8B6A45', gold: '#C9921E', nile: '#1F478C', garden: '#4E8A4A',
};

const S = (id: string, label: string, minutes: number, type: StopType, color: string, note: string, pill?: string): PlanStop =>
  ({ id, label, minutes, type, color, note, pill });

export function buildPlan(input: PlanInput, variant: PlanVariant): PlanStop[] {
  const { stay, tomb, addons, immersive } = input;
  const stops: PlanStop[] = [];
  stops.push(S('hall', 'Grand Hall', 20, 'Arrival', GAL.stone, 'Ramesses II colossus greets you'));
  stops.push(S('stairs', 'Grand Stairs', stay === '2h' ? 25 : 40, 'Highlight', GAL.stone, '60+ royal statues on the ascent'));

  const galleries: PlanStop[] = [
    S('g01', 'Main Galleries 01-03', 35, 'Gallery', GAL.green, 'Prehistory to Old Kingdom'),
    S('g04', 'Main Galleries 04-06', 35, 'Gallery', GAL.blue, 'Middle Kingdom to New Kingdom'),
    S('g07', 'Main Galleries 07-09', 35, 'Gallery', GAL.orange, 'New Kingdom splendour'),
    S('g10', 'Main Galleries 10-12', 35, 'Gallery', GAL.red, 'Late Period to Graeco-Roman'),
  ];
  const lead: Record<TombId, string[]> = {
    gold: ['g07', 'g04', 'g01', 'g10'],
    limestone: ['g01', 'g04', 'g07', 'g10'],
    black: ['g10', 'g07', 'g04', 'g01'],
    green: ['g04', 'g01', 'g07', 'g10'],
  };
  const galCount = stay === '2h' ? 1 : stay === 'half' ? 2 : 4;
  const tut = S('tut', 'Tutankhamun Galleries', stay === '2h' ? 40 : 60, 'Highlight', GAL.gold, 'The complete tomb collection, together for the first time');

  if (tomb === 'gold') stops.push(tut);
  lead[tomb].slice(0, galCount).forEach((id) => stops.push({ ...galleries.find((g) => g.id === id)! }));
  if (tomb !== 'gold') stops.push(tut);

  if (stay !== '2h' || input.breaks) stops.push(S('cafe', 'GEM Cafes', stay === 'full' ? 45 : 20, 'Break', GAL.nile, 'Coffee with a pyramid view'));
  if (addons.includes('childmuseum')) stops.push(S('childmuseum', "Children's Museum", 45, 'Add-on', GAL.green, 'Hands-on ancient Egypt for ages 6 to 12', 'Add-on'));
  if (addons.includes('discovery')) stops.push(S('discovery', 'GEM Discovery Challenge', 60, 'Add-on', GAL.orange, 'Clues, puzzles and a hidden treasure key', 'Add-on'));
  if (immersive.includes('mr')) stops.push(S('mr', 'Mixed Reality Hall', 30, 'Immersive', GAL.nile, 'HoloLens journey through the tombs', 'Immersive'));
  if (stay !== '2h') stops.push(S('garden', 'Palm & Temple Garden', stay === 'full' ? 30 : 20, 'Garden', GAL.garden, 'Shade, palms and fresh air'));
  stops.push(S('shop', 'GEM Shop', 15, 'Shop', GAL.orange, 'Replicas and books on the way out'));
  if (immersive.includes('sun')) stops.push(S('sun', 'Eternal Sun', 50, 'Immersive', GAL.gold, 'After-closing immersive show', 'Immersive'));

  if (variant === 'shorter') {
    return stops
      .filter((s) => !['garden', 'cafe', 'shop'].includes(s.id) || stops.length < 5)
      .map((s) => ({ ...s, minutes: Math.max(10, Math.round((s.minutes * 0.7) / 5) * 5) }));
  }
  if (variant === 'slower') {
    const out: PlanStop[] = [];
    stops.forEach((s, i) => {
      out.push({ ...s, minutes: Math.round((s.minutes * 1.2) / 5) * 5 });
      if (i === 2 && !stops.some((x) => x.id === 'cafe')) out.push(S('rest', 'Seated Rest Point', 15, 'Break', GAL.nile, 'Benches beside the atrium'));
    });
    return out;
  }
  return stops;
}

export function planTotals(stops: PlanStop[]) {
  const minutes = stops.reduce((a, s) => a + s.minutes, 0);
  const walk = stops.filter((s) => ['Gallery', 'Highlight', 'Garden', 'Add-on'].includes(s.type)).length;
  const effort = walk <= 3 ? 'Light walking' : walk <= 5 ? 'Moderate walking' : 'Plenty of walking — wear comfy shoes';
  return { minutes, effort };
}

export function fmtMinutes(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h ? `${h} h${r ? ` ${r} min` : ''}` : `${r} min`;
}
