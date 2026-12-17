import type { ReactNode } from 'react';

/** Facility symbols for the GEM map, in the style of the printed brochure legend. */
export type SymKind =
  | 'wc' | 'lift' | 'stairs' | 'ramp' | 'travelator' | 'info' | 'audio' | 'earphones' | 'prayer' | 'clinic' | 'atm'
  | 'cloak' | 'charge' | 'giftshop' | 'seat' | 'tactile' | 'entry' | 'exit' | 'parking' | 'ticket' | 'view' | 'wheelchair' | 'art';

const ACCESS = '#2C7A4B', SERVICE = '#1F478C', WAY = '#5A3210';

export const SYM: Record<SymKind, { label: string; color: string }> = {
  wc: { label: 'Restroom', color: SERVICE },
  lift: { label: 'Lift (with sound)', color: ACCESS },
  ramp: { label: 'Step-free / ramp', color: ACCESS },
  stairs: { label: 'Stairs', color: WAY },
  travelator: { label: 'Travelator', color: WAY },
  seat: { label: 'Seating', color: ACCESS },
  tactile: { label: 'Tactile station', color: ACCESS },
  info: { label: 'Information desk', color: SERVICE },
  audio: { label: 'Audio guide desk', color: SERVICE },
  earphones: { label: 'Tour earphones desk', color: SERVICE },
  prayer: { label: 'Prayer room', color: SERVICE },
  clinic: { label: 'Clinic / first aid', color: '#C8372D' },
  atm: { label: 'ATM', color: SERVICE },
  cloak: { label: 'Cloakroom & lockers', color: SERVICE },
  charge: { label: 'Phone charging', color: SERVICE },
  giftshop: { label: 'GEM Gift Shop', color: '#2A1A0C' },
  entry: { label: 'Entrance', color: '#3E8F5A' },
  exit: { label: 'Exit', color: '#B83A2E' },
  parking: { label: 'Parking', color: '#6B7280' },
  ticket: { label: 'Ticketing & entrance', color: '#3E8F5A' },
  view: { label: 'Viewpoint', color: WAY },
  wheelchair: { label: 'Wheelchair access', color: SERVICE },
  art: { label: 'GEM Artspace', color: '#2A1A0C' },
};

function Glyph({ kind }: { kind: SymKind }) {
  const w = { stroke: '#fff', strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const t = (s: string, fs = 13) => <text textAnchor="middle" dy="0.36em" fontSize={fs} fontWeight={800} fill="#fff">{s}</text>;
  switch (kind) {
    case 'wc': return t('WC', 10);
    case 'lift': return <><path d="M-4,-2 L0,-7 L4,-2Z M-4,2 L0,7 L4,2Z" fill="#fff" /></>;
    case 'stairs': return <path d="M-8,7 h5 v-5 h5 v-5 h5 v-5 h3" {...w} />;
    case 'ramp': return <><path d="M-8,7 L8,7 L8,-6 Z" fill="#fff" /></>;
    case 'travelator': return <path d="M-8,3 L8,-5 M3,-6 L8,-5 L6,0" {...w} />;
    case 'info': return t('i', 15);
    case 'audio': return t('♪', 14);
    case 'earphones': return <path d="M-6,4 v-3 a6,6 0 0 1 12,0 v3" {...w} />;
    case 'prayer': return t('☾', 14);
    case 'clinic': return <path d="M0,-7 v14 M-7,0 h14" {...w} strokeWidth={3.2} />;
    case 'atm': return t('$', 14);
    case 'cloak': return <path d="M-6,-6 h12 v12 h-12z M0,-6 v12" {...w} />;
    case 'charge': return <path d="M2,-8 L-4,1 L1,1 L-2,8 L5,-2 L0,-2 Z" fill="#fff" />;
    case 'giftshop': return <path d="M-6,-2 h12 l-1,9 h-10z M-3,-2 v-2 a3,3 0 0 1 6,0 v2" {...w} />;
    case 'seat': return <path d="M-5,-7 v9 h9 v6 M-5,2 v6" {...w} />;
    case 'tactile': return <><circle cx={-4} cy={-4} r={1.8} fill="#fff" /><circle cx={4} cy={-4} r={1.8} fill="#fff" /><circle cx={-4} cy={2} r={1.8} fill="#fff" /><circle cx={4} cy={2} r={1.8} fill="#fff" /><circle cx={-4} cy={8} r={1.8} fill="#fff" /></>;
    case 'entry': return <path d="M-6,0 h11 M1,-5 l5,5 l-5,5" {...w} />;
    case 'exit': return <path d="M6,0 h-11 M-1,-5 l-5,5 l5,5" {...w} />;
    case 'parking': return t('P', 14);
    case 'ticket': return <path d="M-7,-4 h14 v8 h-14z M-1,-4 v8" {...w} />;
    case 'wheelchair': return <><circle cx={1} cy={-7} r={2} fill="#fff" /><path d="M1,-4 v6 h5 l2,5 M-1,-1 a5.5,5.5 0 1 0 6,7" {...w} strokeWidth={2} /></>;
    case 'art': return <><circle r={2.6} fill="#fff" /><path d="M-8,0 q8,-8 16,0 q-8,8 -16,0" {...w} strokeWidth={1.8} /></>;
    case 'view': return <><circle r={3} fill="#fff" /><path d="M-8,0 q8,-8 16,0 q-8,8 -16,0" {...w} strokeWidth={1.8} /></>;
  }
}

/** One facility symbol at a point. */
export function Sym({ kind, at, size = 26 }: { kind: SymKind; at: [number, number]; size?: number }) {
  const s = size / 26;
  return (
    <g transform={`translate(${at[0]},${at[1]}) scale(${s})`} style={{ pointerEvents: 'none' }}>
      <title>{SYM[kind].label}</title>
      <rect x={-13} y={-13} width={26} height={26} rx={kind === 'ramp' || kind === 'lift' || kind === 'seat' || kind === 'tactile' ? 13 : 6} fill={SYM[kind].color} stroke="#fff" strokeWidth={1.5} />
      <Glyph kind={kind} />
    </g>
  );
}

/** Numbered marker: star for museum attractions, square for shops (black) and cafés (red), circle for site key points. */
export function NumMark({ n, at, shape, fill = '#F57C00', size = 26 }: { n: number | string; at: [number, number]; shape: 'star' | 'square' | 'circle'; fill?: string; size?: number }) {
  const r = size / 2;
  const star = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI / 5) * i - Math.PI / 2; const rr = i % 2 ? r * 0.55 : r * 1.15; return `${(Math.cos(a) * rr).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
  return (
    <g transform={`translate(${at[0]},${at[1]})`} style={{ pointerEvents: 'none' }}>
      {shape === 'star' && <polygon points={star} fill={fill} stroke="#fff" strokeWidth={1.5} />}
      {shape === 'square' && <rect x={-r} y={-r} width={size} height={size} rx={3} fill={fill} stroke="#fff" strokeWidth={1.5} />}
      {shape === 'circle' && <circle r={r} fill={fill} stroke="#fff" strokeWidth={2} />}
      <text textAnchor="middle" dy="0.36em" fontSize={shape === 'star' ? size * 0.46 : size * 0.55} fontWeight={800} fill="#fff">{n}</text>
    </g>
  );
}

export type LegendRow = (
  | { sym: SymKind; label?: string }
  | { num: number | string; shape: 'star' | 'square' | 'circle'; fill?: string; label: string }
  | { swatch: string; label: string; sub?: string }
  | { dot: string; ring?: boolean; label: string }
  | { line: true; label: string }
  | { key: 'waiting' | 'found' | 'sealed'; label: string }
  | { head: string }
) & { half?: boolean };

const Mark = ({ children }: { children: ReactNode }) => (
  <svg width={20} height={20} viewBox="-13 -13 26 26" className="shrink-0 overflow-visible" aria-hidden>{children}</svg>
);

function Row({ r }: { r: Exclude<LegendRow, { head: string }> }) {
  let mark: ReactNode = null, label = '', sub = '';
  if ('sym' in r) { mark = <Sym kind={r.sym} at={[0, 0]} size={24} />; label = r.label ?? SYM[r.sym].label; }
  else if ('num' in r) { mark = <NumMark n={r.num} at={[0, 0]} shape={r.shape} fill={r.fill} size={String(r.num).length > 2 ? 26 : 22} />; label = r.shape === 'star' ? `${r.num}. ${r.label}` : r.label; }
  else if ('swatch' in r) { mark = <rect x={-11} y={-11} width={22} height={22} rx={5} fill={r.swatch} />; label = r.label; sub = r.sub ?? ''; }
  else if ('dot' in r) { mark = <circle r={8} fill={r.ring ? '#fff' : r.dot} stroke={r.ring ? r.dot : '#fff'} strokeWidth={r.ring ? 3 : 2} />; label = r.label; }
  else if ('key' in r) {
    const c = r.key === 'found' ? '#C9962A' : r.key === 'waiting' ? '#9C8466' : '#BDBDBD';
    mark = <>{r.key !== 'sealed' && <circle r={11} fill="#F5B841" opacity={r.key === 'found' ? 0.45 : 0.25} />}
      <g fill="none" stroke={c} strokeWidth={2.6} strokeLinecap="round"><ellipse cx={0} cy={-5} rx={3.6} ry={4.6} /><path d="M-7,0.5 h14 M0,0.5 v10" /></g></>;
    label = r.label;
  }
  else if ('line' in r) { mark = <path d="M-12,0 h24" stroke="#F57C00" strokeWidth={4} strokeDasharray="2 6" strokeLinecap="round" />; label = r.label; }
  return (
    <li className="flex items-start gap-2 min-w-0">
      <Mark>{mark}</Mark>
      <span className="min-w-0 leading-tight pt-0.5">
        <span className="block text-[12.5px] text-espresso">{label}</span>
        {sub && <span className="block text-[11px] text-charcoal/55">{sub}</span>}
      </span>
    </li>
  );
}

/** The map key, shown beside the map. Rows marked `half` sit two to a line. */
export function Legend({ rows, className = '', wide = false }: { rows: LegendRow[]; className?: string; wide?: boolean }) {
  const groups: { head?: string; rows: LegendRow[] }[] = [];
  rows.forEach((r) => { if ('head' in r) groups.push({ head: r.head, rows: [] }); else (groups[groups.length - 1] ?? groups[groups.push({ rows: [] }) - 1]).rows.push(r); });
  return (
    <aside className={`rounded-xl bg-white border border-sandline overflow-hidden ${className}`} data-testid="map-legend">
      <div className="bg-espresso text-[#F5E6CC] text-[11px] font-extrabold tracking-[0.16em] px-3 py-2">MAP KEY</div>
      <div className={wide ? "p-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" : "p-3 space-y-3"}>
        {groups.map((g, i) => {
          const full = g.rows.filter((r) => !r.half);
          const half = g.rows.filter((r) => r.half);
          return (
            <div key={i}>
              {g.head && <div className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-gem mb-1.5">{g.head}</div>}
              {full.length > 0 && <ul className="space-y-1.5">{full.map((r, j) => <Row key={j} r={r as Exclude<LegendRow, { head: string }>} />)}</ul>}
              {half.length > 0 && <ul className={`grid grid-cols-2 gap-x-2 gap-y-1.5 ${full.length ? 'mt-1.5' : ''}`}>{half.map((r, j) => <Row key={j} r={r as Exclude<LegendRow, { head: string }>} />)}</ul>}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
