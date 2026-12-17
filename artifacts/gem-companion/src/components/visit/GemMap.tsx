import { motion, useReducedMotion } from 'framer-motion';
import {
  CAFES, CAVES, GALLERY_CELLS, GALLERY_STAIRS, GALLERY_WALL, PERIODS, SHOPS, THEMES, TUT_ANGLE, TUT_BANDS, TUT_RECEPTION, TUT_WALL, ZONE, galleryPoint, pathBetween, doorsBetween, tutPoint, BUILDING_FACADE, BUILDING_WALLS, type FloorId,
} from '@/data/gemMap';
import { LEVEL_COLOR, level, type Stop } from '@/lib/journey';
import { Legend, NumMark, Sym, type LegendRow, type SymKind } from './mapSymbols';
import { LIFE_KEYS, keyState } from '@/data/keys';
import { useMemo, useState } from 'react';
import { KeyQuestion } from './KeyQuestion';
import { walkRoute } from '@/lib/mapRoute';
import { ChevronDown } from 'lucide-react';
import { ZoomPan } from './ZoomPan';
import { GuidingLight, drawSeconds, measureSegs } from './GuidingLight';

export const FLOORS: { id: FloorId; label: string; sub: string }[] = [
  { id: 'site', label: 'GEM Complex', sub: 'Gardens, boats, entrance' },
  { id: 'building', label: 'Main Building', sub: 'Levels 0 to 2' },
  { id: 'galleries', label: 'Galleries', sub: 'Level 3' },
];

type Props = {
  floor: FloorId;
  stops: Stop[];
  visited: string[];
  current: string;
  crowdNow: (zone: string) => number | null;
  selected: string | null;
  onSelect: (zone: string) => void;
  /** the story rooms whose Key of Life is on this visit's path; the other keys show sealed */
  keys?: string[];
};

const INK = '#5A3210';
const WALL = '#3B2410';
const LINE = '#EFE2CE';
const SAND = '#FDF8F0';
const poly = (p: [number, number][]) => p.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ');

/* ---------- what each floor shows, from the brochure legends and the museum's floor kiosks ---------- */
const ROUTE_ROWS: LegendRow[] = [
  { head: 'Your plan' },
  { line: true, label: 'Your route' },
  { dot: '#1F478C', label: 'Next stops (numbered)' },
  { dot: '#3E8F5A', ring: true, label: 'Already seen' },
  { dot: LEVEL_COLOR.green, label: 'Calm', half: true }, { dot: LEVEL_COLOR.amber, label: 'Busy', half: true },
  { dot: LEVEL_COLOR.red, label: 'Crowded', half: true },
];

const SHORT: Record<SymKind, string> = {
  wc: 'Restroom', lift: 'Lift', ramp: 'Ramp', stairs: 'Stairs', travelator: 'Travelator', info: 'Info desk', audio: 'Audio guide', earphones: 'Earphones',
  prayer: 'Prayer', clinic: 'First aid', atm: 'ATM', cloak: 'Lockers', charge: 'Charging', giftshop: 'Gift shop', seat: 'Seats', tactile: 'Tactile', entry: 'Entrance',
  exit: 'Exit', parking: 'Parking', ticket: 'Tickets', view: 'Viewpoint', wheelchair: 'Wheelchair', art: 'GEM Artspace',
};

/* Main Building, traced from the printed brochure (coordinates are in the brochure photo's space, 1024 x 500). */
const ATTRACTIONS: { n: number; label: string; at: [number, number] }[] = [
  { n: 1, label: 'Colossal Ramesses II', at: [630, 272] },
  { n: 2, label: 'Victory Column of Merenptah', at: [655, 148] },
  { n: 3, label: 'Ptolemaic King & Queen', at: [655, 112] },
  { n: 4, label: 'Senwosret I Statues', at: [493, 297] },
  { n: 5, label: 'Ramesses II (San el-Hagar)', at: [876, 220] },
  { n: 6, label: 'Temporary Exhibition · 1F', at: [445, 284] },
  { n: 7, label: 'Saqqara King List · 1F', at: [465, 236] },
  { n: 8, label: 'Mixed Reality Hall · 1F', at: [535, 85] },
  { n: 9, label: "Children's Museum · 2F", at: [428, 78] },
  { n: 10, label: 'Tutankhamun Galleries · 3F', at: [205, 102] },
  { n: 11, label: 'Main Galleries · 3F', at: [208, 245] },
];
const SHOP_AT: [number, number][] = [[690, 334], [707, 322], [722, 330], [734, 315], [688, 305], [709, 298], [767, 258], [775, 242], [797, 184]];
const CAFE_AT: [number, number][] = [[689, 92], [787, 90], [811, 90], [834, 90], [701, 182], [764, 160], [811, 154], [840, 154], [820, 196], [803, 222], [697, 48]];
const SHOP_C = '#24525C', CAFE_C = '#B8452F';
const BUILDING_FAC: [SymKind, [number, number]][] = [
  ['info', [227, 72]], ['info', [210, 295]], ['info', [578, 210]], ['info', [635, 338]], ['info', [527, 367]], ['info', [882, 90]],
  ['wheelchair', [243, 138]], ['wheelchair', [593, 119]], ['wheelchair', [688, 228]],
  ['lift', [440, 113]], ['lift', [428, 140]],
  ['wc', [452, 384]], ['wc', [725, 90]], ['wc', [762, 80]], ['wc', [731, 252]],
  ['audio', [478, 378]], ['earphones', [490, 360]], ['atm', [613, 52]], ['prayer', [584, 82]],
  ['giftshop', [744, 195]], ['clinic', [783, 213]], ['art', [790, 256]], ['art', [761, 290]], ['art', [751, 327]],
];
const FACADE = BUILDING_FACADE;
const STAIRS_A: [number, number][] = [[205, 165], [392, 150], [392, 200], [205, 212]];
const STAIRS_B: [number, number][] = [[398, 150], [496, 144], [468, 334], [400, 300]];
const STAIRS_C: [number, number][] = [[516, 140], [588, 138], [530, 318], [474, 334]];
const BUILDING_LEGEND: LegendRow[] = [
  ...ROUTE_ROWS,
  { head: 'Museum attractions' },
  ...ATTRACTIONS.map((a) => ({ num: a.n, shape: 'star' as const, label: a.label })),
  { head: 'Facilities' },
  ...(['wc', 'wheelchair', 'lift', 'info', 'audio', 'earphones', 'prayer', 'clinic', 'atm', 'giftshop', 'art'] as SymKind[])
    .map((k) => ({ sym: k, half: true, label: SHORT[k] })),
];

const GALLERY_LEGEND: LegendRow[] = [
  ...ROUTE_ROWS,
  { head: 'Keys of Life' },
  { key: 'waiting', label: 'On your path, still locked' },
  { key: 'found', label: 'Found', half: true }, { key: 'sealed', label: 'Next visit', half: true },
  { head: 'Periods (rows)' },
  ...PERIODS.map((p) => ({ swatch: p.color, label: `${p.rows} ${p.label}`, sub: p.when })),
  { head: 'Caves' },
  ...CAVES.map((c) => ({ num: c.n, shape: 'square' as const, fill: '#2A1A0C', label: `Cave ${c.n} · ${c.name}` })),
  { head: 'Facilities' },
  { swatch: '#9C8466', label: 'Stairs between rows', sub: 'each period row sits a step higher' },
  ...(['entry', 'exit', 'ramp', 'lift', 'wc', 'seat', 'tactile'] as SymKind[]).map((k) => ({ sym: k, half: true, label: SHORT[k] })),
];

/* GEM Complex, traced from the brochure. The brochure prints it sideways, so shapes are drawn in the photo's
   portrait space (705 x 1024) and turned a quarter to read left to right: (x, y) -> (y, 705 - x). */
const RS = (x: number, y: number): [number, number] => [y, 705 - x];
const KEY_C = '#3A3A3A';
const SITE_KEY: { n: number; label: string; at: [number, number] }[] = [
  { n: 1, label: 'Hanging Obelisk', at: RS(125, 565) },
  { n: 2, label: 'Events Area', at: RS(172, 828) },
  { n: 3, label: "Khufu's Boats Museum", at: RS(326, 748) },
  { n: 4, label: 'Pyramids Steps', at: RS(410, 488) },
  { n: 5, label: 'Conservation Centre', at: RS(570, 540) },
];
const GREY = '#B9B9B9', DARK = '#6E6E6E', GREEN = '#7DBA6A', ORANGE = '#E8642C', ROAD = '#8C8C8C';
const SITE_LEGEND: LegendRow[] = [
  ...ROUTE_ROWS,
  { head: 'GEM Complex' },
  ...SITE_KEY.map((k) => ({ num: k.n, shape: 'square' as const, fill: KEY_C, label: k.label })),
  { head: 'Symbols' },
  { sym: 'ticket', label: 'Ticketing & entrance' }, { sym: 'parking', half: true, label: 'Parking' }, { sym: 'entry', half: true, label: 'Entrance' },
  { swatch: GREEN, label: 'Gardens', half: true }, { swatch: ORANGE, label: 'Museum buildings', half: true },
];

const VIEW: Record<FloorId, string> = { site: '0 0 1024 705', building: '0 0 1024 500', galleries: '0 -55 1225 945' };
const LEGEND: Record<FloorId, LegendRow[]> = { site: SITE_LEGEND, building: BUILDING_LEGEND, galleries: GALLERY_LEGEND };

/** Schematic GEM map redrawn from the printed brochures, with the route, facilities, crowd levels and a key. */
export function GemMap({ floor, stops, visited, current, crowdNow, selected, onSelect, keys = [], legend = 'side' }: Props & { legend?: 'side' | 'below' }) {
  const reduce = useReducedMotion();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [hoverKey, setHoverKey] = useState<string | null>(null);
  const order = new Map(stops.map((s, i) => [s.zone, i + 1]));

  // follows the walking graph, so the line passes through the rooms you actually walk through (e.g. 10 -> 09 -> 08 -> 07 -> Discovery)
  // the walk on this floor, split wherever it leaves for another map and comes back (e.g. stairs -> galleries -> stairs -> Children's Museum)
  const segs: [number, number][][] = [[]];
  const walk = [current, ...stops.map((s) => s.zone)].reduce<string[]>((acc, z, i, all) => (i === 0 ? [z] : [...acc, ...pathBetween(all[i - 1], z).slice(1)]), []);
  const add = (p: [number, number]) => { const seg = segs[segs.length - 1]; const last = seg[seg.length - 1]; if (!last || last[0] !== p[0] || last[1] !== p[1]) seg.push(p); };
  walk.forEach((id, i) => {
    const z = ZONE[id];
    if (z?.floor !== floor) return;
    const prev = walk[i - 1];
    // the last room on this floor, even if the walk left the floor in between
    const back = walk.slice(0, i).reverse().find((w) => ZONE[w]?.floor === floor);
    if (prev && ZONE[prev]?.floor === floor) doorsBetween(prev, id).forEach(add);
    else if (back && floor === 'building') { if (segs[segs.length - 1].length) segs.push([]); add(ZONE[back].at); doorsBetween(back, id).forEach(add); }
    else if (prev && floor === 'galleries') { if (segs[segs.length - 1].length) segs.push([]); add(galleryPoint(0.3, -0.03)); } // in through the main entrance
    add(z.at);
    const nxt = walk[i + 1];
    if (nxt && ZONE[nxt]?.floor !== floor && floor === 'galleries') add(galleryPoint(0.64, -0.03)); // out through the main exit
  });
  const segKey = segs.map((sg) => sg.map((p) => p.join(',')).join(' ')).join('|');
  const routes = useMemo(() => segs.filter((sg) => sg.length > 1).map((sg) => walkRoute(floor, sg)).filter((r) => r.length > 1), [floor, segKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const d = segKey;
  // each numbered pin pops in when the guiding light reaches it
  const { pts: route, cum, total } = useMemo(() => measureSegs(routes), [routes]);
  const drawT = drawSeconds(total);
  const arriveAt = (at: [number, number]) => {
    if (route.length < 2) return 0;
    let best = 0, bd = Infinity;
    route.forEach((q, i) => { const dd = Math.hypot(q[0] - at[0], q[1] - at[1]); if (dd < bd) { bd = dd; best = i; } });
    const f = cum[best] / total;
    // inverse of the light's ease-in-out, so the pop matches the head
    const t = f < 0.5 ? Math.sqrt(f / 2) : 1 - Math.sqrt((1 - f) / 2);
    return t * drawT;
  };

  const pin = (zone: string, at: [number, number], r = 24) => {
    const n = order.get(zone);
    const seen = visited.includes(zone);
    const isHere = zone === current;
    if (!n && !seen && !isHere) return null;
    return (
      <g key={'pin' + zone} transform={`translate(${at[0]},${at[1]})`} style={{ pointerEvents: 'none' }}>
        <motion.g key={d} initial={{ scale: isHere ? 1 : 0, opacity: isHere ? 1 : 0 }} animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 16, delay: isHere ? 0 : arriveAt(at) }}>
        {isHere && !reduce && (
          <motion.circle r={r} fill="#F57C00" initial={{ opacity: 0.5, scale: 1 }} animate={{ opacity: 0, scale: 2.4 }} transition={{ duration: 1.8, repeat: Infinity }} />
        )}
        <circle r={r} fill={isHere ? '#F57C00' : seen ? '#fff' : '#1F478C'} stroke={isHere ? '#fff' : seen ? '#3E8F5A' : '#fff'} strokeWidth={3} />
        <text textAnchor="middle" dy="0.36em" fontSize={r * 0.95} fontWeight={800} fill={isHere ? '#fff' : seen ? '#3E8F5A' : '#fff'}>
          {isHere ? '●' : seen ? '✓' : n}
        </text>
        </motion.g>
      </g>
    );
  };

  const badge = (zone: string, at: [number, number], r = 10) => (
    <circle key={'cb' + zone} cx={at[0]} cy={at[1]} r={r} fill={LEVEL_COLOR[level(crowdNow(zone))]} stroke="#fff" strokeWidth={r / 3.3} style={{ pointerEvents: 'none' }} />
  );
  // Keys of Life: the ones on this visit's path glow softly like a level not yet unlocked
  const lifeKey = (zone: string, img: string, at: [number, number]) => {
    const st = keyState(zone, keys, visited);
    const H = 72, W = H * 0.5;
    const phase = LIFE_KEYS.findIndex((k) => k.zone === zone) * 0.6; // keys bob out of step with each other
    return (
      <g key={'key' + zone} transform={`translate(${at[0]},${at[1]})`} style={{ cursor: 'pointer' }} data-testid={`map-key-${zone}`} data-state={st}
        role="button" aria-label={`Key of Life question in ${ZONE[zone]?.name}`} onClick={(e) => { e.stopPropagation(); setOpenKey(zone); }}
        onMouseEnter={() => setHoverKey(zone)} onMouseLeave={() => setHoverKey((h) => (h === zone ? null : h))}>
        <motion.g animate={{ scale: hoverKey === zone ? 1.22 : 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }}>
        {hoverKey === zone && <circle r={40} fill="url(#keyGlow)" opacity={0.85} />}
        {/* ground shadow: shrinks and fades as the key rises */}
        <motion.ellipse cx={0} cy={H / 2 + 6} rx={W * 0.6} ry={6} fill="#2A1405" filter="url(#keyShadowBlur)"
          initial={{ opacity: st === 'sealed' ? 0.22 : 0.45, scale: 1 }}
          animate={{ opacity: st === 'sealed' ? [0.22, 0.12, 0.22] : [0.45, 0.25, 0.45], scale: [1, 0.72, 1] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: phase }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
        {st === 'waiting' && (
          <motion.circle r={46} fill="url(#keyGlow)" initial={{ opacity: 0.45, scale: 0.85 }} animate={{ opacity: [0.45, 1, 0.45], scale: [0.85, 1.12, 0.85] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }} />)}
        {st === 'found' && <circle r={44} fill="url(#keyGlow)" opacity={0.9} />}
        {/* the key floats gently above the floor */}
        <motion.g initial={{ y: 0 }} animate={{ y: [0, -9, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: phase }}>
          <image href={import.meta.env.BASE_URL + img} x={-W / 2} y={-H / 2} width={W} height={H}
            filter={st === 'found' ? 'url(#keyDrop)' : st === 'waiting' ? 'url(#keyLocked)' : 'url(#keySealed)'} opacity={st === 'sealed' ? 0.45 : 1} />
          {st !== 'found' && (
            <g transform={`translate(${W / 2 + 1},${H / 2 - 9})`} opacity={st === 'sealed' ? 0.55 : 0.9}>
              <circle r={7.5} fill={st === 'sealed' ? '#8A8A8A' : '#5A3210'} stroke="#fff" strokeWidth={1.5} />
              <rect x={-3.2} y={-1} width={6.4} height={4.6} rx={1} fill="#fff" />
              <path d="M-2,-1 v-1.6 a2,2 0 0 1 4,0 v1.6" stroke="#fff" strokeWidth={1.3} fill="none" />
            </g>
          )}
        </motion.g>
        </motion.g>
        {hoverKey === zone && (() => {
          const k = LIFE_KEYS.find((x) => x.zone === zone)!;
          const txt = `${k.king} · tap for the question`;
          const tw = txt.length * 6.6 + 20;
          return (
            <g transform={`translate(0,${-H / 2 - 26})`} style={{ pointerEvents: 'none' }}>
              <rect x={-tw / 2} y={-13} width={tw} height={26} rx={13} fill="#3B2410" opacity={0.92} />
              <text textAnchor="middle" dy="0.35em" fontSize={12} fontWeight={700} fill="#FFE7B0">{txt}</text>
            </g>
          );
        })()}
      </g>
    );
  };
  const ring = (zone: string) => (selected === zone ? { stroke: '#F57C00', strokeWidth: 5 } : { stroke: '#fff', strokeWidth: 2 });
  const tap = (zone: string) => ({ onClick: () => onSelect(zone), style: { cursor: 'pointer' }, 'data-testid': `map-zone-${zone}`, role: 'button', 'aria-label': ZONE[zone]?.name });

  return (
    <div className={legend === 'side' ? 'flex flex-col md:flex-row gap-3 items-start' : 'space-y-3'}>
    <div className="w-full md:flex-1 min-w-0 space-y-3">
    <ZoomPan resetKey={floor}>
    <svg viewBox={VIEW[floor]} className="block w-full h-auto select-none bg-white" data-testid={`map-floor-${floor}`}>
      <defs>
        <radialGradient id="keyGlow"><stop offset="0%" stopColor="#FFD66B" stopOpacity={1} /><stop offset="45%" stopColor="#F5A623" stopOpacity={0.7} /><stop offset="100%" stopColor="#F5B841" stopOpacity={0} /></radialGradient>
        <filter id="keyLocked" x="-50%" y="-50%" width="200%" height="200%"><feColorMatrix type="saturate" values="0.7" /><feComponentTransfer><feFuncR type="linear" slope="1.15" /><feFuncG type="linear" slope="1.1" /><feFuncB type="linear" slope="1.05" /></feComponentTransfer><feDropShadow dx="2" dy="4" stdDeviation="2.5" floodColor="#3C1E05" floodOpacity="0.45" /></filter>
        <filter id="keySealed" x="-50%" y="-50%" width="200%" height="200%"><feColorMatrix type="saturate" values="0" /><feDropShadow dx="2" dy="4" stdDeviation="2.5" floodColor="#000" floodOpacity="0.25" /></filter>
        <filter id="keyDrop" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="2" dy="4" stdDeviation="2.5" floodColor="#3C1E05" floodOpacity="0.5" /></filter>
        <filter id="keyShadowBlur" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="2.5" /></filter>
      </defs>
      <rect x={-50} y={-50} width={2000} height={900} fill={SAND} />

      {floor === 'site' && (
        <g>
          <g transform="matrix(0,-1,1,0,0,705)">
            {/* roads: Cairo–Alexandria Desert Road on the west, the loop road, roundabouts */}
            <g fill="none" stroke={ROAD} strokeWidth={13} strokeLinejoin="round">
              <path d="M30,-20 L30,1050" />
              <path d="M58,365 L58,875 Q66,955 170,948 L560,846" />
              <path d="M40,100 L135,100 M155,120 L150,345 L660,345 M662,0 L662,760 Q650,820 580,846" />
              <path d="M575,870 L705,975 M50,1000 L-20,1050" />
            </g>
            {[[155, 118], [557, 852], [52, 1000]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={20} fill="#fff" stroke={ROAD} strokeWidth={11} />)}
            {/* parking by the main road */}
            <rect x={44} y={138} width={84} height={214} rx={14} fill={GREY} />
            <path d="M78,368 l6,6 l6,-6 M94,368 l6,6 l6,-6 M110,368 l6,6 l6,-6 M126,368 l6,6 l6,-6" stroke="#2C6BC9" strokeWidth={2} fill="none" />
            {/* the plot */}
            <g {...tap('GD')}>
              <polygon points="140,380 237,383 237,428 205,560 140,440" fill={GREEN} {...ring('GD')} />
              <polygon points="240,405 425,402 405,445 240,430" fill={GREEN} {...ring('GD')} />
              <polygon points="75,595 185,640 170,720 125,925 75,925" fill={GREEN} {...ring('GD')} />
              <polygon points="345,578 420,650 395,700 300,660" fill={GREEN} {...ring('GD')} />
              <polygon points="420,650 525,775 470,800 395,700" fill="#9CCB8C" {...ring('GD')} />
              <polygon points="240,800 345,795 352,870 245,895" fill={GREEN} {...ring('GD')} />
            </g>
            <polygon points="75,378 138,378 138,440 200,560 190,640 75,590" fill={GREY} />
            <polygon points="440,402 625,402 622,690 555,752 450,640 360,500 400,452" fill={GREY} />
            <polygon points="548,415 598,440 578,640 540,620" fill={DARK} />
            <polygon points="262,436 440,455 430,505 396,530 380,500 300,470" fill={DARK} opacity={0.8} />
            <path d="M280,446 L425,470 M290,458 L418,486 M300,468 L410,502" stroke="#fff" strokeWidth={2} />
            <polygon points="175,722 228,782 196,922 130,925" fill={DARK} />
            <polygon points="237,428 255,432 262,450 282,442 292,462 312,458 318,480 340,478 352,492 375,495 300,640 228,780 170,720 180,640 185,600 195,595 205,560" fill={ORANGE} stroke="#fff" strokeWidth={2} />
            <g {...tap('B01')}>
              <polygon points="318,702 370,730 338,795 283,770" fill={ORANGE} {...ring('B01')} />
            </g>
            {[[355, 760], [390, 772], [425, 785], [262, 812]].map(([x, y], i) => <rect key={i} x={x} y={y} width={30} height={44} rx={4} fill={GREY} />)}
            <path d="M300,640 L318,702 M228,780 L262,812" stroke="#D8D8D8" strokeWidth={10} />
          </g>
          {/* labels, upright */}
          {[['Main Building', 255, 600, 22, '#fff'], ['Palm Garden', 125, 700, 16, '#fff'], ['Sculpture Garden', 185, 455, 13, '#fff'], ['Terraced Gardens', 378, 600, 13, '#2F5F23'], ['Giza Pyramids ↑', 335, 200, 15, '#8A6A2A']].map(([t, x, y, f, c]) => {
            const [X, Y] = RS(Number(x), Number(y));
            return <text key={String(t)} x={X} y={Y} textAnchor="middle" fontSize={Number(f)} fontWeight={800} fill={String(c)} style={{ pointerEvents: 'none' }}>{t}</text>;
          })}
          <g transform={`translate(${RS(335, 190).join(',')})`} style={{ pointerEvents: 'none' }}>
            <path d="M-40,-28 L0,-62 L40,-28 Z" fill="#C9A75A" /><path d="M-6,-28 L22,-50 L40,-28 Z" fill="#E2C47E" />
          </g>
          <text x={400} y={699} textAnchor="middle" fontSize={12} fontWeight={700} fill={ROAD}>CAIRO – ALEXANDRIA DESERT ROAD</text>
          <text x={955} y={690} textAnchor="end" fontSize={12} fontWeight={700} fill={ROAD}>RING ROAD ›</text>
          <Sym kind="parking" at={RS(85, 245)} size={22} />
          {[[372, 790], [407, 802], [442, 815], [277, 834]].map(([x, y], i) => <Sym key={i} kind="parking" at={RS(x, y)} size={16} />)}
          <Sym kind="ticket" at={RS(110, 412)} size={22} />
          {(() => { const [x, y] = RS(108, 368); return <text x={x - 22} y={y + 4} textAnchor="end" fontSize={12} fontWeight={700} fill="#2C6BC9">Entrance ›</text>; })()}
          {SITE_KEY.map((k) => <NumMark key={k.n} n={k.n} at={k.at} shape="square" fill={KEY_C} size={22} />)}
          {/* compass, turned with the map */}
          <g transform={`translate(${RS(565, 240).join(',')}) rotate(45)`} style={{ pointerEvents: 'none' }}>
            <circle r={26} fill="#fff" stroke="#ddd" />
            <path d="M0,-22 L5,0 L0,22 L-5,0 Z M-22,0 L0,-5 L22,0 L0,5 Z" fill="#777" />
          </g>
          {(() => { const [x, y] = RS(565, 240); return <text x={x} y={y + 44} textAnchor="middle" fontSize={11} fill="#777">N ↘ (as printed)</text>; })()}
        </g>
      )}

      {floor === 'building' && (
        <g>
          <defs>
            <pattern id="stairHatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
              <rect width="7" height="7" fill="#E7C39B" /><rect width="3" height="7" fill="#C98E5A" />
            </pattern>
            <pattern id="stairHatchDiag" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
              <rect width="7" height="7" fill="#E7C39B" /><rect width="7" height="3" fill="#C98E5A" />
            </pattern>
          </defs>
          <polygon points={poly(FACADE)} fill="#F8E7D2" stroke={WALL} strokeWidth={4} strokeLinejoin="round" />
          {/* inner walls, as on the brochure */}
          <g stroke="#D9A877" strokeWidth={2.5} fill="none" style={{ pointerEvents: 'none' }}>
            <path d={BUILDING_WALLS.map(([a, b]) => `M${a[0]},${a[1]} L${b[0]},${b[1]}`).join(' ')} />
          </g>
          {/* Grand Stairs: the flat run toward the galleries and the two wide flights down to the hall */}
          <g {...tap('Z01')}>
            <polygon points={poly(STAIRS_A)} fill="url(#stairHatch)" {...ring('Z01')} />
            <polygon points={poly(STAIRS_B)} fill="url(#stairHatchDiag)" {...ring('Z01')} />
            <polygon points={poly(STAIRS_C)} fill="url(#stairHatchDiag)" {...ring('Z01')} />
          </g>
          <text x={300} y={238} textAnchor="middle" fontSize={17} fontWeight={700} fill={INK} style={{ pointerEvents: 'none' }}>Grand Stairs</text>
          {/* Grand Hall with the colossal statue of Ramesses II */}
          <g {...tap('Z00')}>
            <polygon points="592,40 668,40 668,348 640,378 590,378 560,340 592,300" fill="#EFD3B0" {...ring('Z00')} />
          </g>
          <g transform="translate(635,0)" fill="#2A1A0C" style={{ pointerEvents: 'none' }}>
            <rect x={-14} y={240} width={28} height={8} rx={1} />
            <path d="M-7,240 L-8,205 L-11,190 L-9,172 L-5,168 L-6,160 L0,152 L6,160 L5,168 L9,172 L11,190 L8,205 L7,240 Z" />
          </g>
          <text x={628} y={318} textAnchor="middle" fontSize={17} fontWeight={700} fill={INK} style={{ pointerEvents: 'none' }}>Grand Hall</text>
          {/* Children's Museum (2F) and Mixed Reality Hall (1F) */}
          <g {...tap('C01')}><rect x={396} y={58} width={72} height={44} rx={6} fill="#D8E8CF" {...ring('C01')} /></g>
          <g {...tap('MR')}><rect x={503} y={62} width={66} height={44} rx={6} fill="#D6DFEE" {...ring('MR')} /></g>
          {/* commercial wing: shops and cafés */}
          <g {...tap('F01')}>
            <polygon points="674,40 850,40 850,236 730,320 720,345 674,345" fill="#F3DCC0" {...ring('F01')} />
          </g>
          <g fill="none" stroke="#E2B98D" strokeWidth={1.5} style={{ pointerEvents: 'none' }}>
            <path d="M676,62 h60 M770,62 h70 M676,116 h50 M760,118 h85 M700,170 h40 M780,170 h65 M690,205 h40 M745,235 h60 M690,280 h30" />
          </g>
          {/* Glass Hall with Ramesses II (San el-Hagar) */}
          <polygon points="852,40 1003,40 958,190 902,220 852,236" fill="#EEF3F8" stroke="#C7D4E2" strokeWidth={2} style={{ pointerEvents: 'none' }} />
          <g transform="translate(878,0)" fill="#2A1A0C" style={{ pointerEvents: 'none' }}>
            <rect x={-9} y={196} width={18} height={5} />
            <path d="M-5,196 L-6,172 L-8,162 L-5,152 L-3,148 L0,142 L3,148 L5,152 L8,162 L6,172 L5,196 Z" />
          </g>
          <text x={905} y={130} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK} style={{ pointerEvents: 'none' }}>Glass Hall</text>
          {SHOP_AT.map((at, i) => <NumMark key={'s' + i} n={i + 1} at={at} shape="square" fill={SHOP_C} size={16} />)}
          {CAFE_AT.map((at, i) => <NumMark key={'c' + i} n={i + 1} at={at} shape="square" fill={CAFE_C} size={16} />)}
          {BUILDING_FAC.map(([k, at], i) => <Sym key={i} kind={k} at={at} size={16} />)}
          {ATTRACTIONS.map((a) => <NumMark key={a.n} n={a.n} at={a.at} shape="star" size={30} />)}
          {/* main entrance */}
          <path d="M548,392 L585,405" stroke="#F8E7D2" strokeWidth={6} />
          <Sym kind="entry" at={[566, 426]} size={16} />
          <text x={566} y={455} textAnchor="middle" fontSize={15} fontWeight={800} fill="#C26A12">Main Entrance</text>
        </g>
      )}

      {floor === 'galleries' && (() => {
        const ang = (Math.atan2(58, 200) * 180) / Math.PI;
        const T = (at: [number, number], txt: string, o: { size?: number; weight?: number; fill?: string; rot?: number; anchor?: 'start' | 'middle' | 'end'; op?: number } = {}) => (
          <text transform={`translate(${at[0]},${at[1]}) rotate(${o.rot ?? ang})`} textAnchor={o.anchor ?? 'middle'} dy="0.35em" fontSize={o.size ?? 16} fontWeight={o.weight ?? 700}
            fill={o.fill ?? INK} opacity={o.op ?? 1} style={{ pointerEvents: 'none' }}>{txt}</text>
        );
        return (
          <g>
            <defs>
              <pattern id="galStairs" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${ang + 90})`}>
                <rect width="6" height="6" fill="#E9DCC8" /><rect width="2.5" height="6" fill="#9C8466" />
              </pattern>
            </defs>

            {/* ---- Tutankhamun Galleries, on the left ---- */}
            {T(tutPoint(0.42, -0.13), 'Tutankhamun Galleries', { size: 19, weight: 800 })}
            <polygon points={poly(TUT_WALL)} fill="#fff" stroke={WALL} strokeWidth={5} strokeLinejoin="round" />
            <polygon points={poly(TUT_RECEPTION)} fill="#F4E6CF" />
            {T(tutPoint(0.4, 0.065), 'Reception', { size: 15, rot: TUT_ANGLE })}
            {TUT_BANDS.map((t) => (
              <g key={t.id} {...tap(t.id)}>
                <polygon points={poly(t.poly)} fill={t.color} fillOpacity={visited.includes(t.id) ? 0.35 : 0.85} {...ring(t.id)} />
                {T(tutPoint(0.07, (t.v0 + t.v1) / 2), t.name, { size: 17, weight: 800, fill: '#fff', rot: TUT_ANGLE, anchor: 'start' })}
                <circle cx={tutPoint(0.95, t.v0 + 0.035)[0]} cy={tutPoint(0.95, t.v0 + 0.035)[1]} r={6} fill={LEVEL_COLOR[level(crowdNow(t.id))]} stroke="#fff" strokeWidth={2} />
              </g>
            ))}
            {/* seats and tactile stations, from the inclusive leaflet */}
            {[0.2, 0.45, 0.7, 0.92].map((v) => <Sym key={'ts' + v} kind="seat" at={tutPoint(0.58, v)} size={15} />)}
            {[0.33, 0.58, 0.83].map((v) => <Sym key={'tt' + v} kind="tactile" at={tutPoint(0.58, v)} size={15} />)}
            {/* in from gallery 07 at the near end, out at the far end */}
            <path d={`M${galleryPoint(-0.02, 2.3).join(',')} L${tutPoint(1.09, 0.06).join(',')}`} stroke="#3E8F5A" strokeWidth={3} strokeDasharray="5 4" markerEnd="" />
            <Sym kind="entry" at={tutPoint(1.08, 0.06)} size={20} />
            {T([tutPoint(1.08, 0.06)[0] + 6, tutPoint(1.08, 0.06)[1] + 26], 'In from 07', { size: 12, rot: 0, fill: '#3E8F5A' })}
            <Sym kind="exit" at={tutPoint(0.5, 1.03)} size={20} />
            {T([tutPoint(0.5, 1.03)[0] + 16, tutPoint(0.5, 1.03)[1] - 4], 'Exit → galleries 08–09', { size: 12, rot: 0, anchor: 'start', fill: '#B83A2E' })}
            <Sym kind="wc" at={tutPoint(-0.12, 0.3)} size={18} />
            <Sym kind="lift" at={tutPoint(-0.2, 0.5)} size={18} />

            {/* ---- Main Galleries 01–12 ---- */}
            {T(galleryPoint(1.5, 4.22), 'Main Galleries 01–12', { size: 19, weight: 800 })}
            <polygon points={poly(GALLERY_WALL)} fill="#fff" stroke={WALL} strokeWidth={5} strokeLinejoin="round" />
            {/* door at the front of 01: main entrance and exit, side by side */}
            <path d={`M${galleryPoint(0.12, -0.03).join(',')} L${galleryPoint(0.82, -0.03).join(',')}`} stroke="#fff" strokeWidth={8} />
            {GALLERY_CELLS.map((g) => (
              <g key={g.id} {...tap(g.id)}>
                <polygon points={poly(g.poly)} fill={PERIODS[g.row].color} fillOpacity={visited.includes(g.id) ? 0.16 : 0.3} {...ring(g.id)} />
                <circle cx={galleryPoint(g.col + 0.88, g.row + 0.78)[0]} cy={galleryPoint(g.col + 0.88, g.row + 0.78)[1]} r={6} fill={LEVEL_COLOR[level(crowdNow(g.id))]} />
                {T(galleryPoint(g.col + 0.2, g.row + 0.72), g.id.slice(1), { size: 26, weight: 800 })}
              </g>
            ))}
            {GALLERY_STAIRS.map((q, i) => <polygon key={'st' + i} points={poly(q)} fill="url(#galStairs)" stroke="#fff" strokeWidth={1.5} style={{ pointerEvents: 'none' }} />)}
            {CAVES.map((c) => (
              <g key={c.n} style={{ pointerEvents: 'none' }}>
                <polygon points={poly(c.poly)} fill="#2A1A0C" stroke="#fff" strokeWidth={2} />
                {T(c.at, `Cave ${c.n}`, { size: 12, weight: 800, fill: '#F5E6CC' })}
              </g>
            ))}
            {/* themes along the front, as on the brochure */}
            {THEMES.map((t, c) => <g key={t}>{T(galleryPoint(c + (c ? 0.5 : 0.9), -0.24), t, { size: 16, weight: 800, fill: '#8A2D4E' })}</g>)}
            <Sym kind="entry" at={galleryPoint(0.3, -0.03)} size={20} />
            <Sym kind="exit" at={galleryPoint(0.64, -0.03)} size={20} />
            {T(galleryPoint(0.47, -0.5), '↑ Main entrance & exit (from the Grand Stairs)', { size: 12, op: 0.85 })}
            {/* lifts and step-free ramps along the right wall, restrooms on both sides */}
            {[1, 2, 3].map((r) => <Sym key={'lf' + r} kind="lift" at={galleryPoint(3.12, r)} size={18} />)}
            {[1, 3].map((r) => <Sym key={'rp' + r} kind="ramp" at={galleryPoint(-0.13, r)} size={18} />)}
            <Sym kind="wc" at={galleryPoint(-0.13, 1.6)} size={18} />
            <Sym kind="wc" at={galleryPoint(3.12, 1.6)} size={18} />
            <Sym kind="wc" at={galleryPoint(3.12, 3.5)} size={18} />
            {[[0, 0], [1, 1], [2, 2], [0, 3], [2, 0], [1, 3]].map(([c, r]) => <Sym key={'gs' + c + r} kind="seat" at={galleryPoint(c + 0.86, r + 0.25)} size={14} />)}
            {[[1, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 3]].map(([c, r]) => <Sym key={'gt' + c + r} kind="tactile" at={galleryPoint(c + 0.14, r + 0.25)} size={14} />)}
          </g>
        );
      })()}

      {routes.length > 0 && (
        <GuidingLight segments={routes} width={floor === 'building' ? 3.5 : 5} dash={floor === 'building' ? '2 8' : '2 12'} />
      )}
      {floor === 'site' && <>{badge('GD', RS(160, 655), 8)}{badge('B01', RS(345, 715), 8)}{pin('GD', ZONE.GD.at, 18)}{pin('B01', ZONE.B01.at, 18)}</>}
      {floor === 'building' && [['Z01', [214, 172]], ['Z00', [658, 52]], ['C01', [405, 66]], ['MR', [511, 70]], ['F01', [684, 334]]].map(([z, at]) => badge(z as string, at as [number, number], 6))}
      {floor === 'building' && ['Z01', 'Z00', 'C01', 'MR', 'F01'].map((z) => pin(z, ZONE[z].at, 15))}
      {floor === 'galleries' && [...GALLERY_CELLS.map((g) => g.id), ...TUT_BANDS.map((t) => t.id)].map((z) => pin(z, ZONE[z].at, 21))}
      {floor === 'galleries' && LIFE_KEYS.map((k) => {
        const g = GALLERY_CELLS.find((c) => c.id === k.zone);
        const t = TUT_BANDS.find((b) => b.id === k.zone);
        const at = g ? galleryPoint(g.col + 0.8, g.row + 0.4) : t ? tutPoint(0.64, (t.v0 + t.v1) / 2) : null;
        return at ? lifeKey(k.zone, k.img, at) : null;
      })}

    </svg>
    </ZoomPan>
    <KeyQuestion zone={openKey} state={openKey ? keyState(openKey, keys, visited) : 'sealed'} onClose={() => setOpenKey(null)} />
    {floor === 'building' && <div className="hidden md:block"><Directory /></div>}
    </div>
    {/* on phones the key moves to the bottom of the page (MapKeyMobile) so the map's buttons sit right under it */}
    <Legend rows={LEGEND[floor]} className={`hidden md:block ${legend === 'side' ? 'md:w-[250px] shrink-0' : 'w-full'}`} wide={legend === 'below'} />
    </div>
  );
}

/** Phone-only map key: collapsed by default and placed after the map's controls. */
export function MapKeyMobile({ floor, className = '' }: { floor: FloorId; className?: string }) {
  return (
    <details className={`md:hidden group rounded-xl bg-white border border-sandline overflow-hidden ${className}`} data-testid="map-key-mobile">
      <summary className="list-none cursor-pointer flex items-center justify-between px-4 py-3 text-sm font-bold text-espresso">
        <span>Map key · {FLOORS.find((f) => f.id === floor)?.label}</span>
        <ChevronDown size={18} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="p-2 pt-0 space-y-2">
        <Legend rows={LEGEND[floor]} className="w-full !border-0" />
        {floor === 'building' && <Directory />}
      </div>
    </details>
  );
}

/** Shops and cafés by their brochure numbers, so the squares on the map can be looked up. */
function Directory() {
  const col = (title: string, names: string[], fill: string) => (
    <div>
      <div className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-gem mb-1.5">{title}</div>
      <ol className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1">
        {names.map((n, i) => (
          <li key={n} className="flex items-center gap-1.5 text-[12.5px] text-espresso min-w-0">
            <span className="shrink-0 w-5 h-5 rounded-[4px] text-white text-[10px] font-extrabold grid place-items-center" style={{ background: fill }}>{i + 1}</span>
            <span className="truncate">{n}</span>
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <div className="rounded-xl bg-white border border-sandline p-3 grid sm:grid-cols-2 gap-4" data-testid="map-directory">
      {col('Retail shops', SHOPS, SHOP_C)}
      {col('Restaurants & cafés', CAFES, CAFE_C)}
    </div>
  );
}
