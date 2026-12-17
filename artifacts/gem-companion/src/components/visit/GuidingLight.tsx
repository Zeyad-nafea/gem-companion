import { useEffect, useId, useMemo, useRef, useState } from 'react';

type P = [number, number];

/** Total length and cumulative distance of each vertex of a polyline. */
export function measure(pts: P[]) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { cum, total: cum[cum.length - 1] || 1 };
}

/** Several polylines walked one after another: flat points, cumulative distance (no jumps between parts), part start offsets. */
export function measureSegs(segs: P[][]) {
  const pts: P[] = [], cum: number[] = [], offs: number[] = [], lens: number[] = [];
  let acc = 0;
  segs.forEach((sg) => {
    const m = measure(sg);
    offs.push(acc); lens.push(m.total);
    sg.forEach((q, i) => { pts.push(q); cum.push(acc + m.cum[i]); });
    acc += m.total;
  });
  return { pts, cum, offs, lens, total: acc || 1 };
}

/** Seconds the light takes to draw a route of this length (map units). */
export const drawSeconds = (total: number) => Math.min(10, Math.max(5, total / 290)); // unhurried, like the route video

const pointAt = (pts: P[], cum: number[], dist: number): P => {
  if (pts.length < 2) return pts[0] ?? [0, 0];
  let i = 1;
  while (i < cum.length - 1 && cum[i] < dist) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (dist - cum[i - 1]) / seg));
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
};

type Spark = { x: number; y: number; vx: number; vy: number; life: number; r: number };
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/**
 * The guiding light: a glowing comet draws the visitor's route on the map, leaving sparks behind,
 * and fades out where the route ends (the exit, or the stairs to another floor). It never loops back. Always animates (the team asked for it, like the keys).
 */
export function GuidingLight({ segments, width, dash }: { segments: P[][]; width: number; dash: string }) {
  const id = useId().replace(/:/g, '');
  const parts = useMemo(() => segments.map((sg) => ({ pts: sg, ...measure(sg), d: sg.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ') })), [segments]);
  const { offs, total } = useMemo(() => measureSegs(segments), [segments]);
  const key = parts.map((q) => q.d).join('|');
  const dur = drawSeconds(total) * 1000;
  const fadeLen = Math.min(total * 0.05, 120);
  const [, tick] = useState(0);
  const start = useRef(0);
  const sparks = useRef<Spark[]>([]);
  const last = useRef(0);

  // where the light is and how bright: it dims out where the route leaves this map and lights up again where it comes back
  const headAt = (dist: number): { at: P; o: number } => {
    let i = offs.length - 1;
    while (i > 0 && offs[i] > dist) i--;
    const q = parts[i], local = Math.min(q.total, dist - offs[i]);
    let o = 1;
    if (i > 0) o = Math.min(o, local / fadeLen);
    if (i < parts.length - 1) o = Math.min(o, (q.total - local) / fadeLen);
    return { at: pointAt(q.pts, q.cum, local), o: Math.max(0, Math.min(1, o)) };
  };

  useEffect(() => {
    start.current = performance.now();
    sparks.current = [];
    last.current = start.current;
    let raf = 0;
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last.current) / 1000);
      last.current = now;
      const el = now - start.current;
      const h = el < dur ? headAt(total * ease(el / dur)) : null;
      if (h && h.o > 0.3) for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2, sp = (18 + Math.random() * 40) * (width / 4);
        sparks.current.push({ x: h.at[0], y: h.at[1], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, life: 1, r: width * (0.5 + Math.random() * 0.6) });
      }
      sparks.current = sparks.current.filter((sp) => (sp.life -= dt * 1.6) > 0);
      sparks.current.forEach((sp) => { sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vx *= 0.94; sp.vy *= 0.94; });
      tick((n) => n + 1);
      // stop once the light has faded at the end of the route and the last sparks are gone
      if (el < dur + 800 || sparks.current.length) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const el = performance.now() - start.current;
  const p = Math.min(1, el / dur);
  const drawn = total * ease(p);
  const h = headAt(drawn);
  const headFade = (p < 1 ? 1 : Math.max(0, 1 - (el - dur) / 700)) * h.o;
  const head = h.at;
  const glowW = width * 3.4;

  return (
    <g style={{ pointerEvents: 'none' }} data-testid="guiding-light">
      <defs>
        <filter id={`gl-blur-${id}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={width * 1.1} /></filter>
        <radialGradient id={`gl-head-${id}`}>
          <stop offset="0%" stopColor="#FFF8E1" stopOpacity={1} />
          <stop offset="35%" stopColor="#FFD66B" stopOpacity={0.85} />
          <stop offset="100%" stopColor="#F5A623" stopOpacity={0} />
        </radialGradient>
        {parts.map((q, i) => {
          const shown = Math.max(0, Math.min(q.total, drawn - offs[i]));
          return (
            <mask key={i} id={`gl-mask-${id}-${i}`} maskUnits="userSpaceOnUse">
              <path d={q.d} fill="none" stroke="#fff" strokeWidth={width * 4} strokeLinecap="round" strokeLinejoin="round"
                strokeDasharray={`${q.total} ${q.total + 10}`} strokeDashoffset={q.total - shown} />
            </mask>
          );
        })}
      </defs>
      {parts.map((q, i) => {
        const shown = Math.max(0, Math.min(q.total, drawn - offs[i]));
        return (
          <g key={i}>
            {/* warm glow under the line */}
            <path d={q.d} fill="none" stroke="#FFB43A" strokeOpacity={0.55} strokeWidth={glowW} strokeLinecap="round" strokeLinejoin="round"
              filter={`url(#gl-blur-${id})`} strokeDasharray={`${q.total} ${q.total + 10}`} strokeDashoffset={q.total - shown} />
            {/* the dotted route itself, revealed by the light */}
            <path d={q.d} fill="none" stroke="#F57C00" strokeWidth={width} strokeDasharray={dash} strokeLinecap="round" strokeLinejoin="round" mask={`url(#gl-mask-${id}-${i})`} />
          </g>
        );
      })}
      {sparks.current.map((sp, i) => (
        <circle key={i} cx={sp.x} cy={sp.y} r={sp.r * (0.4 + sp.life * 0.6)} fill="#FFE49A" opacity={sp.life} />
      ))}
      {headFade > 0 && (
        <g transform={`translate(${head[0]},${head[1]})`} opacity={headFade}>
          <circle r={width * 8.5} fill={`url(#gl-head-${id})`} />
          <circle r={width * 1.7} fill="#FFFDF5" />
        </g>
      )}
    </g>
  );
}
