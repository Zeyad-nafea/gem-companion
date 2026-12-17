import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus, Maximize2 } from 'lucide-react';

const MAX = 5;
type T = { s: number; x: number; y: number };

/**
 * Pinch-to-zoom and drag-to-pan for the map, built for phones first.
 * One finger scrolls the page until the map is zoomed in; then it pans the map.
 * A drag never counts as a tap, so rooms and keys only open on a real tap.
 */
export function ZoomPan({ children, resetKey }: { children: ReactNode; resetKey?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<T>({ s: 1, x: 0, y: 0 });
  const [anim, setAnim] = useState(false);
  const tRef = useRef(t); tRef.current = t;
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ kind: 'pan' | 'pinch'; t0: T; c0: { x: number; y: number }; d0: number } | null>(null);
  const moved = useRef(false);
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
  const downAt = useRef<{ x: number; y: number } | null>(null);

  const clamp = useCallback((n: T): T => {
    const r = box.current?.getBoundingClientRect();
    const s = Math.min(MAX, Math.max(1, n.s));
    if (!r) return { s, x: 0, y: 0 };
    return { s, x: Math.min(0, Math.max(r.width - r.width * s, n.x)), y: Math.min(0, Math.max(r.height - r.height * s, n.y)) };
  }, []);

  // zoom about a point given in container coordinates
  const zoomAt = useCallback((s: number, px: number, py: number, animate = true) => {
    const o = tRef.current;
    const cx = (px - o.x) / o.s, cy = (py - o.y) / o.s;
    setAnim(animate);
    setT(clamp({ s, x: px - cx * s, y: py - cy * s }));
  }, [clamp]);

  const local = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  useEffect(() => { setAnim(false); setT({ s: 1, x: 0, y: 0 }); }, [resetKey]);

  useEffect(() => {
    const el = box.current; if (!el) return;
    // trackpad pinch and ctrl+wheel zoom the map, not the page
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && tRef.current.s === 1) return;
      e.preventDefault();
      const p = local(e);
      zoomAt(tRef.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), p.x, p.y, false);
    };
    const stop = (e: Event) => e.preventDefault(); // Safari page-zoom gestures
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', stop);
    el.addEventListener('gesturechange', stop);
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('gesturestart', stop); el.removeEventListener('gesturechange', stop); };
  }, [zoomAt]);

  const begin = () => {
    const pts = [...ptrs.current.values()];
    if (pts.length >= 2) {
      const [a, b] = pts;
      gesture.current = { kind: 'pinch', t0: tRef.current, c0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d0: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
    } else if (pts.length === 1) {
      gesture.current = { kind: 'pan', t0: tRef.current, c0: pts[0], d0: 1 };
    } else gesture.current = null;
  };

  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = local(e);
    ptrs.current.set(e.pointerId, p);
    if (ptrs.current.size === 1) { moved.current = false; downAt.current = p; }
    begin();
  };
  const onMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    const p = local(e);
    ptrs.current.set(e.pointerId, p);
    const g = gesture.current; if (!g) return;
    if (downAt.current && Math.hypot(p.x - downAt.current.x, p.y - downAt.current.y) > 6) moved.current = true;
    if (g.kind === 'pinch') {
      const [a, b] = [...ptrs.current.values()];
      const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = Math.min(MAX, Math.max(1, g.t0.s * Math.hypot(a.x - b.x, a.y - b.y) / g.d0));
      const cx = (g.c0.x - g.t0.x) / g.t0.s, cy = (g.c0.y - g.t0.y) / g.t0.s;
      setAnim(false); setT(clamp({ s, x: c.x - cx * s, y: c.y - cy * s }));
      moved.current = true;
    } else if (g.t0.s > 1) {
      setAnim(false); setT(clamp({ s: g.t0.s, x: g.t0.x + p.x - g.c0.x, y: g.t0.y + p.y - g.c0.y }));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    const p = local(e);
    ptrs.current.delete(e.pointerId);
    begin();
    // double tap (touch) toggles a close-up
    if (ptrs.current.size === 0 && !moved.current && e.pointerType !== 'mouse') {
      const now = performance.now(), l = lastTap.current;
      if (l && now - l.time < 320 && Math.hypot(p.x - l.x, p.y - l.y) < 30) {
        lastTap.current = null;
        if (tRef.current.s > 1.05) { setAnim(true); setT({ s: 1, x: 0, y: 0 }); } else zoomAt(2.5, p.x, p.y);
      } else lastTap.current = { time: now, x: p.x, y: p.y };
    }
  };
  // a drag or pinch must not open a room or key underneath
  const onClickCapture = (e: React.MouseEvent) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } };

  const zoomed = t.s > 1.01;
  const step = (f: number) => { const r = box.current!.getBoundingClientRect(); zoomAt(tRef.current.s * f, r.width / 2, r.height / 2); };
  const btn = 'w-10 h-10 grid place-items-center rounded-full bg-white/95 border border-sandline text-espresso shadow-[0_2px_8px_rgba(60,30,5,.18)] active:scale-95 disabled:opacity-40';

  return (
    <div className="relative rounded-xl border border-sandline bg-white overflow-hidden" data-testid="map-zoom">
      <div ref={box} className="relative overflow-hidden" style={{ touchAction: zoomed ? 'none' : 'pan-y' }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onUp(e); }}
        onClickCapture={onClickCapture} onDoubleClick={(e) => { const p = local(e); if (tRef.current.s > 1.05) { setAnim(true); setT({ s: 1, x: 0, y: 0 }); } else zoomAt(2.5, p.x, p.y); }}>
        <div style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, transformOrigin: '0 0', transition: anim ? 'transform 260ms cubic-bezier(.2,.7,.2,1)' : 'none', willChange: 'transform', cursor: zoomed ? 'grab' : undefined }}>
          {children}
        </div>
      </div>
      <div className="absolute right-2 top-2 flex flex-col gap-1.5">
        <button type="button" className={btn} onClick={() => step(1.6)} disabled={t.s >= MAX - 0.01} aria-label="Zoom in" data-testid="button-map-zoom-in"><Plus size={18} /></button>
        <button type="button" className={btn} onClick={() => step(1 / 1.6)} disabled={!zoomed} aria-label="Zoom out" data-testid="button-map-zoom-out"><Minus size={18} /></button>
        {zoomed && <button type="button" className={btn} onClick={() => { setAnim(true); setT({ s: 1, x: 0, y: 0 }); }} aria-label="Show the whole map" data-testid="button-map-zoom-reset"><Maximize2 size={16} /></button>}
      </div>
      {!zoomed && (
        <div className="md:hidden pointer-events-none absolute left-2 bottom-2 rounded-full bg-espresso/80 text-[#FFE7B0] text-[11px] font-semibold px-2.5 py-1">
          Pinch or double-tap to zoom
        </div>
      )}
    </div>
  );
}
