import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { getGuide, TOMBS } from '@/data/guides';
import type { GuideMood } from './three/GuideModel';

const GuideViewer3D = lazy(() => import('./three/GuideViewer3D'));

class Safe extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
const canWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };

/** Placeholder while the 3D guide loads (or when the device has no 3D): the guide's initial on their tomb colour. */
export function GuideInitial({ id, className = '' }: { id: string; className?: string }) {
  const g = getGuide(id);
  return (
    <div className={`grid place-items-center font-display text-white ${className}`} style={{ background: TOMBS[g.tomb].stone }} aria-label={g.name}>
      <span className="text-[1.6em] leading-none">{g.name[0]}</span>
    </div>
  );
}

/** The 3D guide. `portrait` frames head and shoulders for round avatars; otherwise the full figure. */
export function Guide3D({ id, mood = 'greet', portrait = false, className = '' }: { id: string; mood?: GuideMood; portrait?: boolean; className?: string }) {
  const reduce = !!useReducedMotion();
  const [gl] = useState(canWebGL);
  const fallback = <GuideInitial id={id} className="w-full h-full rounded-full" />;
  return (
    <div className={className} data-testid={portrait ? 'guide-avatar-3d' : 'guide-3d'}
      style={portrait ? { background: `radial-gradient(circle at 50% 40%, ${TOMBS[getGuide(id).tomb].glow}66, transparent 72%)` } : undefined}>
      {gl ? <Safe fallback={fallback}><Suspense fallback={fallback}><GuideViewer3D characterId={id} mood={mood} reduce={reduce} portrait={portrait} /></Suspense></Safe> : fallback}
    </div>
  );
}
