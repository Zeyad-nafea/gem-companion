import { ZONE, pathBetween } from '@/data/gemMap';

const isGallery = (id: string) => /^G\d\d$/.test(id);
const isTut = (id: string) => /^T0\d$/.test(id);
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** Spoken-style walking directions from one zone to the next, following the walking graph (so they match the map line). */
export function directions(from: string, to: string): string {
  const to_ = ZONE[to];
  if (!to_ || from === to) return '';
  const path = pathBetween(from, to);
  const parts: string[] = [];
  let through: string[] = [];
  const flush = () => {
    if (!through.length) return;
    parts.push(through.length === 1 ? `walk through gallery ${through[0]}` : `walk through galleries ${list(through)}`);
    through = [];
  };
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const fa = ZONE[a]?.floor, fb = ZONE[b]?.floor;
    if (a === 'G07' && b === 'T01') { flush(); parts.push('take the door on the left of gallery 07 into the Tutankhamun Galleries'); }
    else if (a === 'T05' && b === 'G09') { flush(); parts.push('leave by the far exit and follow the corridor back into the galleries'); }
    else if (a === 'G01' && b === 'C01') { flush(); parts.push("follow the signs from gallery 01 to the Children's Museum"); }
    else if (a === 'C01' && b === 'G01') { flush(); parts.push('follow the signs from the Children\'s Museum back to gallery 01'); }
    else if (fa === 'building' && fb === 'galleries') { flush(); parts.push('take the Grand Stairs up and go in through the main gallery entrance'); }
    else if (fa === 'galleries' && fb === 'building') { flush(); parts.push('leave by the main gallery exit and go back down the Grand Stairs'); }
    else if (fb === 'site' && fa !== 'site') { flush(); parts.push('go out through the Main Entrance'); }
    else if (fa === 'site' && fb !== 'site') { flush(); parts.push('come back in through the Main Entrance'); }
    if (i < path.length - 1) {
      if (isGallery(b)) through.push(b.slice(1));
      else if (isTut(b) && !isTut(a)) { flush(); parts.push('through the Tutankhamun rooms'); }
    }
  }
  flush();
  const name = to_.name;
  if (!parts.length) return `${name} is right next to you.`;
  const text = parts.join(', then ');
  return `To reach ${name}, ${text}.`;
}

/** Points the guide awards on arrival. */
export function pointsFor(zone: string, opts: { mustSee: boolean; story: boolean; action: string }): { amount: number; label: string } {
  if (opts.action === 'meal') return { amount: 5, label: 'Lunch break' };
  if (opts.action === 'rest') return { amount: 5, label: 'Took a rest' };
  if (opts.mustSee) return { amount: 30, label: 'Must-see found' };
  if (opts.story) return { amount: 20, label: 'Key of Life found' };
  return { amount: 10, label: ZONE[zone]?.short ? `Room seen` : 'Room seen' };
}
