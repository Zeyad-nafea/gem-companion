/**
 * GEM map and zone data for the on-site visit companion.
 *
 * Sources: the printed brochures (GEM Complex, Main Building, Main Galleries, Tutankhamun Galleries),
 * the team's gem_zones_info.csv (capacity, dwell, popularity, content, story keys) and journey-planner notebook
 * (interest tags, walking graph). Geometry is a schematic redraw of the brochures, not a survey.
 */

import zonesCsv from './gem_zones_info.csv?raw';

export type FloorId = 'site' | 'building' | 'galleries';
export type Tag = 'lux' | 'treasure' | 'daily' | 'story' | 'dynasty' | 'belief' | 'kid' | 'calm';

export interface Zone {
  id: string;
  name: string;
  short: string;
  floor: FloorId;
  /** where the route pin sits on its floor (svg units) */
  at: [number, number];
  cap: number;
  dwell: number;
  pop: number;
  tags: Partial<Record<Tag, number>>;
  blurb: string;
  color: string;
  /** shown in the plan but never chosen by interest alone */
  service?: boolean;
  /** the team's story key for this room (hidden from the visitor) */
  story?: string;
  note?: string;
}

export const PERIODS = [
  { rows: '01-03', label: 'Prehistory to Old Kingdom', when: 'about 700,000 - 2034 BC', color: '#3E8F5A' },
  { rows: '04-06', label: 'Middle Kingdom', when: 'about 2034 - 1550 BC', color: '#2C9AD1' },
  { rows: '07-09', label: 'New Kingdom', when: 'about 1550 - 1069 BC', color: '#E8962E' },
  { rows: '10-12', label: 'Late Period to Graeco-Roman', when: 'about 1069 BC - 394 AD', color: '#B83A2E' },
];
export const THEMES = ['Society', 'Kingship', 'Beliefs'] as const;

/* ---------- Main Galleries geometry: 4 period rows x 3 theme columns, slanted like the printed gallery plan ----------
   Columns run left to right (Society, Kingship, Beliefs) and drift down; each period row climbs up and to the left. */
const O: [number, number] = [560, 680];
const CV: [number, number] = [200, 58];   // one theme column
const RV: [number, number] = [-70, -150]; // one period row
/** a point on the Main Galleries plan, in column / row units (0,0 = front-left corner of gallery 01) */
export const galleryPoint = (c: number, r: number): [number, number] => [O[0] + c * CV[0] + r * RV[0], O[1] + c * CV[1] + r * RV[1]];
/** gallery number by [row][col]; rows front to back, cols Society / Kingship / Beliefs (serpentine, as on the brochure) */
const GRID = [['01', '02', '03'], ['06', '05', '04'], ['07', '08', '09'], ['12', '11', '10']];
const quad = (c0: number, c1: number, r0: number, r1: number, P = galleryPoint): [number, number][] => [P(c0, r0), P(c1, r0), P(c1, r1), P(c0, r1)];

export const GALLERY_CELLS: { id: string; row: number; col: number; poly: [number, number][]; c: [number, number] }[] = [];
GRID.forEach((row, r) => row.forEach((id, c) => {
  GALLERY_CELLS.push({ id: 'G' + id, row: r, col: c, poly: quad(c + 0.03, c + 0.97, r + 0.1, r + 0.9), c: galleryPoint(c + 0.5, r + 0.42) });
}));
export const GALLERY_WALL = quad(-0.05, 3.05, -0.03, 4.03);
/** stairs between period rows (each row sits higher than the one in front of it) */
export const GALLERY_STAIRS = [[0.5, 1], [2.5, 1], [1.5, 2], [1.5, 3]].map(([c, r]) => quad(c - 0.2, c + 0.2, r - 0.1, r + 0.1));
const gc = (id: string) => GALLERY_CELLS.find((g) => g.id === id)!.c;

/** the four small caves between galleries, drawn as rooms in the gap between two rows */
export const CAVES = [
  { n: 1, name: 'Priestesses of Goddess Hathor', col: 1, row: 1 },
  { n: 2, name: 'Valley of the Kings', col: 2, row: 2 },
  { n: 3, name: 'Deir El-Medina', col: 0, row: 2 },
  { n: 4, name: 'Underwater Cities', col: 0, row: 3 },
].map((c) => ({ ...c, poly: quad(c.col + 0.3, c.col + 0.7, c.row - 0.13, c.row + 0.13), at: galleryPoint(c.col + 0.5, c.row) }));
void gc;

/* ---------- Tutankhamun Galleries: five diagonal bands, as on the leaflet ---------- */
export const TUT_ROOMS = [
  { id: 'T01', name: 'Discovery', color: '#D8904F' },
  { id: 'T02', name: 'Identity', color: '#D76F60' },
  { id: 'T03', name: 'Funeral', color: '#D8B343' },
  { id: 'T04', name: 'Lifestyle', color: '#C9824C' },
  { id: 'T05', name: 'Rebirth', color: '#D9B943' },
];
/* Tutankhamun Galleries: one long hall to the left of the Main Galleries, entered from gallery 07.
   Reception at the near end, then the five rooms in story order, exit at the far end. */
const TB = galleryPoint(-1.25, 1.6);
const TWV: [number, number] = [CV[0] * 0.98, CV[1] * 0.98];
const TLV: [number, number] = [RV[0] * 2.4, RV[1] * 2.4];
/** a point in the Tutankhamun hall: u across its width (0..1), v along its length from the entrance (0..1) */
export const tutPoint = (u: number, v: number): [number, number] => [TB[0] + u * TWV[0] + v * TLV[0], TB[1] + u * TWV[1] + v * TLV[1]];
const tq = (v0: number, v1: number, u0 = 0, u1 = 1): [number, number][] => [tutPoint(u0, v0), tutPoint(u1, v0), tutPoint(u1, v1), tutPoint(u0, v1)];
const R0 = 0.13, RL = (1 - R0) / 5;
export const TUT_BANDS = TUT_ROOMS.map((t, i) => {
  const v0 = R0 + i * RL, v1 = v0 + RL;
  return { ...t, poly: tq(v0 + 0.006, v1 - 0.006), c: tutPoint(0.8, (v0 + v1) / 2), v0, v1 };
});
export const TUT_WALL = tq(-0.03, 1.03, -0.07, 1.07);
/** the Reception hall in front of Discovery */
export const TUT_RECEPTION = tq(0, R0 - 0.006);
/** the hall's slant, for labels that sit across it */
export const TUT_ANGLE = (Math.atan2(TWV[1], TWV[0]) * 180) / Math.PI;
const tc = (id: string) => TUT_BANDS.find((b) => b.id === id)!.c;

/* ---------- zones used by the planner: the team's gem_zones_info.csv ---------- */

export interface ZoneRow {
  zone_id: string; zone_name: string; zone_type: string; level: string; capacity_est: string; dwell_min_typical: string;
  popularity_1to5: string; confidence: string; notes: string; 'attached storykey': string; content: string;
}
function parseCsv(text: string): ZoneRow[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((c) => c)) rows.push(row); row = []; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows[0].map((h) => h.replace(/^\uFEFF/, '').trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])) as unknown as ZoneRow);
}
export const ZONE_ROWS = parseCsv(zonesCsv);
const ROW = Object.fromEntries(ZONE_ROWS.map((r) => [r.zone_id, r])) as Record<string, ZoneRow>;

/** Interest tags from the team's notebook (hand-tagged from the CSV's content column). */
const TAGS: Record<string, Partial<Record<Tag, number>>> = {
  Z00: { lux: 0.5, dynasty: 0.5, kid: 0.5 },
  Z01: { lux: 0.6, treasure: 0.5, story: 0.2, kid: 0.5 },
  G01: { daily: 0.9, story: 0.3, belief: 0.4, kid: 0.4 }, G02: { lux: 0.4, story: 0.6, dynasty: 0.7 },
  G03: { lux: 0.5, daily: 0.6, belief: 0.6, dynasty: 0.5, treasure: 0.4 }, G04: { lux: 0.5, treasure: 0.5, dynasty: 0.5 },
  G05: { daily: 0.8, belief: 0.8, story: 0.4 }, G06: { story: 0.8, dynasty: 0.8, treasure: 0.2 },
  G07: { lux: 0.6, story: 0.9, dynasty: 0.9 }, G08: { daily: 0.6, belief: 0.9, story: 0.8, dynasty: 0.8 },
  T01: { story: 0.95, treasure: 0.3 }, T02: { story: 0.8, dynasty: 0.9, belief: 0.5 },
  T03: { lux: 0.8, treasure: 0.8, belief: 0.9 }, T04: { daily: 0.8, lux: 0.5, treasure: 0.6, kid: 0.4 }, T05: { lux: 1, treasure: 1, belief: 0.9 },
  G09: { lux: 0.6, story: 0.8, dynasty: 0.8 },
  G10: { lux: 0.95, treasure: 0.95, belief: 0.5, dynasty: 0.3 }, G11: { lux: 0.3, treasure: 0.4, belief: 0.6 }, G12: { daily: 0.3, lux: 0.4, story: 0.4, dynasty: 0.4 },
  B01: { story: 0.6, treasure: 0.5, belief: 0.5, kid: 0.5 }, C01: { kid: 1, daily: 0.4, story: 0.2 },
  GD: { calm: 1 },
};

/** Where each zone sits on our redrawn map, and its colour. Everything else comes from the CSV. */
const PLACE: Record<string, { floor: FloorId; at: [number, number]; color: string; short?: string; name?: string; service?: boolean }> = {
  Z00: { floor: 'building', at: [606, 215], color: '#8B6A45', name: 'Grand Hall' },
  Z01: { floor: 'building', at: [430, 196], color: '#8B6A45', name: 'Grand Stairs' },
  C01: { floor: 'building', at: [458, 52], color: '#3E8F5A' },
  F01: { floor: 'building', at: [730, 128], color: '#1F478C', name: 'Cafés & restaurants', service: true },
  B01: { floor: 'site', at: [770, 400], color: '#8B6A45', name: "Khufu's Boats Museum" },
};

const TUT_NAME: Record<string, string> = { T01: 'Discovery', T02: 'Identity', T03: 'Funeral', T04: 'Lifestyle', T05: 'Rebirth' };

export const ZONES: Zone[] = [
  ...ZONE_ROWS.map((r): Zone => {
    const id = r.zone_id;
    const g = id.startsWith('G') ? GALLERY_CELLS.find((c) => c.id === id) : null;
    const t = id.startsWith('T');
    const pl = PLACE[id];
    return {
      id,
      name: pl?.name ?? (t ? `Tutankhamun · ${TUT_NAME[id]}` : r.zone_name),
      short: t ? TUT_NAME[id] : g ? id.slice(1) : r.zone_name,
      floor: pl?.floor ?? 'galleries',
      at: pl?.at ?? (g ? g.c : tc(id)),
      cap: Number(r.capacity_est) || 150,
      // the notebook treats the Grand Stairs as a quick look, not the CSV's 25 min
      dwell: id === 'Z01' ? 12 : Number(r.dwell_min_typical) || 15,
      pop: Number(r.popularity_1to5) || 3,
      tags: TAGS[id] ?? {},
      blurb: r.content,
      color: pl?.color ?? (g ? PERIODS[g.row].color : '#C9921E'),
      service: pl?.service,
      story: r['attached storykey'] || undefined,
      note: r.notes,
    };
  }),
  // not in the CSV: added so the map's own extras can be planned
  { id: 'MR', name: 'Mixed Reality Hall', short: 'MR', floor: 'building', at: [552, 50], cap: 40, dwell: 30, pop: 3, tags: { story: 0.6, treasure: 0.4, kid: 0.3 },
    blurb: 'The tomb of Tutankhamun, assembled around you (HoloLens, ages 13+).', color: '#1F478C', service: true },
  { id: 'GD', name: 'Palm & Temple Gardens', short: 'Garden', floor: 'site', at: [690, 590], cap: 600, dwell: 20, pop: 2, tags: TAGS.GD,
    blurb: 'Shade, palms and a view of the pyramids.', color: '#4E8A4A', service: true },
];
export const ZONE = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<string, Zone>;

/** Physical order through the building (the notebook's CHRONO): the Tutankhamun rooms sit between 08 and 09. */
export const CHRONO = ['Z01', 'G01', 'C01', 'G02', 'G03', 'G04', 'G05', 'G06', 'G07', 'G08', 'T01', 'T02', 'T03', 'T04', 'T05', 'G09', 'G10', 'G11', 'G12', 'B01'];

/** Walking graph in minutes, from the notebook (assumed). MR and the gardens are our additions. */
const TUT = ['T01', 'T02', 'T03', 'T04', 'T05'];
const E: [string, string, number][] = [
  ['Z00', 'Z01', 6], ['Z00', 'F01', 3], ['Z01', 'F01', 4], ['Z00', 'B01', 15], ['Z01', 'G01', 3], ['G01', 'C01', 4],
  ...[1, 2, 3, 4, 5].map((i): [string, string, number] => [`G0${i}`, `G0${i + 1}`, 2]),
  ['G06', 'G07', 2], ['G07', 'G08', 2], ['G08', 'G09', 2], ['G09', 'G10', 2], ['G10', 'G11', 2], ['G11', 'G12', 2],
  ['G01', 'G06', 3], ['G02', 'G05', 3], ['G03', 'G04', 3], ['G04', 'G09', 3], ['G05', 'G08', 3], ['G07', 'G12', 3], ['G08', 'G11', 3],
  ['G07', 'T01', 2], ...TUT.slice(1).map((b, i): [string, string, number] => [TUT[i], b, 1.5]), ['T05', 'G09', 2],
  ['Z01', 'MR', 2], ['Z00', 'GD', 5], ['GD', 'B01', 10],
];
export const EDGES = E;

const IDS = ZONES.map((z) => z.id);
const INF = 1e9;
/** all-pairs walking minutes and next hop (Floyd-Warshall), for travel time and drawing the route */
export const DIST: Record<string, Record<string, number>> = {};
export const NEXT: Record<string, Record<string, string | null>> = {};
IDS.forEach((a) => { DIST[a] = {}; NEXT[a] = {}; IDS.forEach((b) => { DIST[a][b] = a === b ? 0 : INF; NEXT[a][b] = a === b ? b : null; }); });
E.forEach(([a, b, m]) => { DIST[a][b] = DIST[b][a] = m; NEXT[a][b] = b; NEXT[b][a] = a; });
IDS.forEach((k) => IDS.forEach((i) => IDS.forEach((j) => {
  if (DIST[i][k] + DIST[k][j] < DIST[i][j]) { DIST[i][j] = DIST[i][k] + DIST[k][j]; NEXT[i][j] = NEXT[i][k]; }
})));

export function pathBetween(a: string, b: string): string[] {
  if (!NEXT[a]?.[b]) return [a, b];
  const out = [a];
  let cur = a;
  while (cur !== b && out.length < 40) { cur = NEXT[cur][b]!; out.push(cur); }
  return out;
}

/* ---------- Main Building brochure directory, numbered as printed ---------- */
export const SHOPS = ['Okhtein', 'Dima', 'Kahhal Looms', 'Atef Wassef', 'Nakhla', 'Azza Fahmy', 'Nuniz', 'Premium Mart', 'Nefertari'];
export const CAFES = ['Zooba', 'Bittersweet', 'Sandough', 'Ladurée', '30 North', 'Starbucks', 'Dolato', 'Ratios', "Beano's", 'Mandarin Koueider', 'Nahr'];

/* ---------- walking lines that respect walls ----------
   The route is drawn room centre → door → room centre, so it never cuts through a wall. Doors between galleries sit on the
   shared wall (on the stairs where the brochure shows stairs, beside a cave where a cave fills the gap). */
const cellOf = (id: string) => GALLERY_CELLS.find((g) => g.id === id);
const STAIR_AT: Record<string, number> = { '0,1': 0.5, '2,1': 2.5, '1,2': 1.5, '1,3': 1.5 };
const CAVE_AT = new Set(CAVES.map((c) => `${c.col},${c.row}`));
/** corridor between the Tutankhamun hall and the Main Galleries' left wall */
const corridor = (r: number) => galleryPoint(-0.125, r);
const TUT_IN = tutPoint(0.92, 0.06);
const TUT_OUT = tutPoint(0.5, 1.0);
const TUT_OUT_DOOR = tutPoint(0.5, 1.06);
/** hand-drawn doorways for the building floor, keyed "from>to" (reverse is used for the other direction) */
const BUILDING_DOORS: Record<string, [number, number][]> = {
  'Z00>Z01': [[600, 330], [560, 352], [470, 300]],
  'Z00>F01': [[645, 366], [692, 349], [700, 300]],
  'Z01>F01': [[470, 300], [560, 352], [645, 366], [692, 349], [700, 300]],
  'Z01>C01': [[447, 132]],
  'Z01>MR': [[480, 130], [530, 118]],
  'Z00>MR': [[600, 330], [560, 352], [470, 300], [480, 130], [530, 118]],
};

/** points to pass through between two neighbouring zones on the same floor (not including either zone's own pin) */
export function doorsBetween(a: string, b: string): [number, number][] {
  const A = cellOf(a), B = cellOf(b);
  if (A && B) {
    if (A.row === B.row) { const c = Math.max(A.col, B.col); return [galleryPoint(c, A.row + 0.5)]; }
    if (A.col === B.col) {
      const r = Math.max(A.row, B.row), key = `${A.col},${r}`;
      const u = STAIR_AT[key] ?? (CAVE_AT.has(key) ? A.col + (A.col === 2 ? 0.15 : 0.85) : A.col + 0.5);
      return [galleryPoint(u, r)];
    }
    return [];
  }
  if (a === 'G07' && b === 'T01') return [galleryPoint(0.05, 2.3), galleryPoint(-0.02, 2.3), tutPoint(1.09, 0.06), TUT_IN];
  if (a === 'T01' && b === 'G07') return doorsBetween('G07', 'T01').reverse();
  if (a === 'T05' && b === 'G09') return [TUT_OUT, TUT_OUT_DOOR, corridor(4.15), corridor(2.6), galleryPoint(0.05, 2.6), galleryPoint(1, 2.6), galleryPoint(2, 2.6)];
  if (a === 'G09' && b === 'T05') return doorsBetween('T05', 'G09').reverse();
  if (BUILDING_DOORS[`${a}>${b}`]) return BUILDING_DOORS[`${a}>${b}`];
  if (BUILDING_DOORS[`${b}>${a}`]) return [...BUILDING_DOORS[`${b}>${a}`]].reverse();
  return [];
}

/* ---------- Main Building outline and inner walls (from the brochure), shared by the map drawing and the route finder ---------- */
/** outer wall: stepped facade on the left (the "pyramid" steps), long diagonal glass front on the right, entrance notch at the bottom */
export const BUILDING_FACADE = (() => {
  const p: [number, number][] = [[548, 392], [150, 482], [35, 482]];
  for (let i = 0; i < 7; i++) { p.push([95 + i * 9, 482 - (i + 1) * 66]); p.push([35 + (i + 1) * 17, 482 - (i + 1) * 66]); }
  return [...p, [1005, 38], [958, 192], [585, 405]] as [number, number][];
})();
/** inner walls as straight segments */
export const BUILDING_WALLS: [[number, number], [number, number]][] = [
  [[165, 22], [165, 478]],
  [[165, 215], [398, 203]], [[240, 128], [640, 96]], [[240, 150], [600, 122]],
  [[322, 210], [232, 466]], [[300, 214], [212, 470]],
  [[410, 398], [398, 300]], [[670, 40], [670, 345]], [[590, 40], [590, 300]],
  [[960, 190], [860, 240]], [[672, 345], [730, 322]],
];
/** where the route may pass a building wall: every hand-drawn doorway, plus the lifts up to the Children's Museum (2F)
 *  and the stairs up to the Mixed Reality Hall (1F), which the flat plan draws across the mezzanine walls */
export const BUILDING_OPENINGS: [number, number, number][] = [
  ...Object.values(BUILDING_DOORS).flat().map(([x, y]): [number, number, number] => [x, y, 15]),
  [434, 124, 24], [530, 116, 19],
];

/** walkable links outside the rooms: the 07 → Tutankhamun passage and the corridor from the Tutankhamun exit back to 07–09 */
export const GALLERY_LINKS: [number, number][][] = [
  [galleryPoint(0.05, 2.3), galleryPoint(-0.02, 2.3), tutPoint(1.09, 0.06), TUT_IN],
  [TUT_OUT, TUT_OUT_DOOR, corridor(4.15), corridor(2.6), galleryPoint(0.05, 2.6)],
];
/** doorways inside the galleries: between neighbouring galleries, between the Tutankhamun rooms, and the main entrance and exit */
export const GALLERY_OPENINGS: [number, number][] = [
  ...EDGES.filter(([a, b]) => cellOf(a) && cellOf(b)).flatMap(([a, b]) => doorsBetween(a, b)),
  ...[R0, ...TUT_BANDS.map((t) => t.v1).slice(0, -1)].map((v) => tutPoint(0.5, v)),
  galleryPoint(0.3, -0.03), galleryPoint(0.64, -0.03),
];
