/**
 * Wall-aware route drawing. Each floor is turned into a grid of walkable cells (inside rooms, through doorways,
 * along corridors; never through a wall). The route's waypoints (room pins and doors) are joined with A* on that grid,
 * then straightened wherever there is a clear line of sight, so the line bends only at doors and corners.
 */
import {
  BUILDING_FACADE, BUILDING_OPENINGS, BUILDING_WALLS, GALLERY_CELLS, GALLERY_LINKS, GALLERY_OPENINGS, TUT_BANDS, TUT_RECEPTION, type FloorId,
} from '@/data/gemMap';

type P = [number, number];

const inPoly = (p: P, poly: P[]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const segDist = (p: P, a: P, b: P) => {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const near = (p: P, q: P, r: number) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= r;
const nearLine = (p: P, pts: P[], r: number) => pts.some((q, i) => i > 0 && segDist(p, pts[i - 1], q) <= r);

type Grid = { x0: number; y0: number; step: number; cols: number; rows: number; ok: Uint8Array };

const SPEC: Partial<Record<FloorId, { box: [number, number, number, number]; step: number; walk: (p: P) => boolean }>> = {
  galleries: {
    box: [-60, -60, 1240, 960], step: 3,
    walk: (p) =>
      GALLERY_CELLS.some((g) => inPoly(p, g.poly)) || TUT_BANDS.some((t) => inPoly(p, t.poly)) || inPoly(p, TUT_RECEPTION)
      || GALLERY_OPENINGS.some((q) => near(p, q, 18)) || GALLERY_LINKS.some((l) => nearLine(p, l, 6)),
  },
  building: {
    box: [0, 0, 1024, 500], step: 3,
    walk: (p) => inPoly(p, BUILDING_FACADE) && (BUILDING_OPENINGS.some(([x, y, r]) => near(p, [x, y], r)) || !BUILDING_WALLS.some(([a, b]) => segDist(p, a, b) < 4)),
  },
};

const grids: Partial<Record<FloorId, Grid>> = {};
function gridFor(floor: FloorId): Grid | null {
  const s = SPEC[floor];
  if (!s) return null;
  if (grids[floor]) return grids[floor]!;
  const [x0, y0, x1, y1] = s.box;
  const cols = Math.ceil((x1 - x0) / s.step), rows = Math.ceil((y1 - y0) / s.step);
  const ok = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) ok[r * cols + c] = s.walk([x0 + (c + 0.5) * s.step, y0 + (r + 0.5) * s.step]) ? 1 : 0;
  return (grids[floor] = { x0, y0, step: s.step, cols, rows, ok });
}

const cellAt = (g: Grid, p: P) => {
  const c = Math.floor((p[0] - g.x0) / g.step), r = Math.floor((p[1] - g.y0) / g.step);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? -1 : r * g.cols + c;
};
const centre = (g: Grid, i: number): P => [g.x0 + ((i % g.cols) + 0.5) * g.step, g.y0 + (Math.floor(i / g.cols) + 0.5) * g.step];
const free = (g: Grid, p: P) => { const i = cellAt(g, p); return i >= 0 && g.ok[i] === 1; };

/** nearest walkable cell to a point (waypoints drawn on a wall line are nudged off it) */
function snap(g: Grid, p: P): number {
  const start = cellAt(g, p);
  if (start >= 0 && g.ok[start]) return start;
  let best = -1, bd = Infinity;
  const c0 = Math.floor((p[0] - g.x0) / g.step), r0 = Math.floor((p[1] - g.y0) / g.step);
  for (let rad = 1; rad < 20 && best < 0; rad++) {
    for (let r = r0 - rad; r <= r0 + rad; r++) for (let c = c0 - rad; c <= c0 + rad; c++) {
      if (r < 0 || c < 0 || r >= g.rows || c >= g.cols || !g.ok[r * g.cols + c]) continue;
      const d = (r - r0) ** 2 + (c - c0) ** 2;
      if (d < bd) { bd = d; best = r * g.cols + c; }
    }
  }
  return best;
}

function astar(g: Grid, a: number, b: number): number[] | null {
  const n = g.cols * g.rows;
  const cost = new Float32Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const bc = b % g.cols, br = Math.floor(b / g.cols);
  const h = (i: number) => { const dx = Math.abs((i % g.cols) - bc), dy = Math.abs(Math.floor(i / g.cols) - br); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  const heap: [number, number][] = [];
  const push = (f: number, i: number) => { heap.push([f, i]); let k = heap.length - 1; while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return top; };
  cost[a] = 0; push(h(a), a);
  while (heap.length) {
    const [, i] = pop();
    if (done[i]) continue;
    if (i === b) break;
    done[i] = 1;
    const c = i % g.cols, r = Math.floor(i / g.cols);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= g.cols || nr >= g.rows) continue;
      const j = nr * g.cols + nc;
      if (!g.ok[j] || done[j]) continue;
      if (dr && dc && (!g.ok[r * g.cols + nc] || !g.ok[nr * g.cols + c])) continue; // no squeezing diagonally past a wall corner
      const nc2 = cost[i] + (dr && dc ? 1.414 : 1);
      if (nc2 < cost[j]) { cost[j] = nc2; from[j] = i; push(nc2 + h(j), j); }
    }
  }
  if (from[b] < 0 && a !== b) return null;
  const out = [b];
  while (out[out.length - 1] !== a) out.push(from[out[out.length - 1]]);
  return out.reverse();
}

const clear = (g: Grid, p: P, q: P) => {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(len / (g.step / 2)));
  for (let k = 0; k <= n; k++) if (!free(g, [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n])) return false;
  return true;
};

/** keep only the corners: from each kept point jump to the farthest point still in plain sight */
function straighten(g: Grid, path: P[]): P[] {
  if (path.length < 3) return path;
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = path.length - 1;
    while (j > i + 1 && !clear(g, path[i], path[j])) j--;
    out.push(path[j]);
    i = j;
  }
  return out;
}

/** the drawn route through the given waypoints, kept inside rooms, doorways and corridors */
export function walkRoute(floor: FloorId, waypoints: P[]): P[] {
  const g = gridFor(floor);
  if (!g || waypoints.length < 2) return waypoints;
  const out: P[] = [waypoints[0]];
  for (let k = 1; k < waypoints.length; k++) {
    const a = waypoints[k - 1], b = waypoints[k];
    if (clear(g, a, b)) { out.push(b); continue; }
    const ia = snap(g, a), ib = snap(g, b);
    const cells = ia >= 0 && ib >= 0 ? astar(g, ia, ib) : null;
    if (!cells) {
      if (import.meta.env.DEV) console.warn('[map route] no walkable way', floor, a, b);
      out.push(b);
      continue;
    }
    out.push(...straighten(g, [a, ...cells.slice(1, -1).map((i) => centre(g, i)), b]).slice(1));
  }
  return out;
}
