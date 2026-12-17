import { Component, lazy, Suspense, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { TOMBS, type TombId } from '@/data/guides';
import { MysteryTombStage } from './MysteryTombStage';

const MysteryTomb3D = lazy(() => import('./three/MysteryTomb3D'));

type Props = { answered: number; tomb: TombId | null; characterId: string | null; compact?: boolean };

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** The Mystery Tomb in 3D. Only devices without WebGL (or a failed scene) get the flat tomb. */
export function TombStage(props: Props) {
  const reduce = !!useReducedMotion();
  const [webgl] = useState(hasWebGL);

  const flat = <MysteryTombStage {...props} />;
  if (!webgl) return flat;

  const { answered, tomb, compact } = props;
  const t = TOMBS[tomb ?? 'gold'];
  const lit = tomb != null && answered >= 1;
  const revealed = answered >= 5;
  const tease = answered >= 3 && !revealed;

  return (
    <div className="relative">
      {(
        <Fallback fallback={flat}>
          <div className={`relative w-full overflow-hidden rounded-[22px] bg-[#1E1208] ${compact ? 'h-[320px]' : 'h-[560px]'}`} data-testid="stage-mystery-tomb-3d"
            aria-label={`${answered} of 5 seals open`}>
            <Suspense fallback={<div className="absolute inset-0 grid place-items-center font-display text-sm text-[#E9D4AE]">Lighting the chamber…</div>}>
              <MysteryTomb3D answered={answered} tomb={tomb} characterId={props.characterId} reduce={reduce} />
            </Suspense>
            {!compact && answered === 0 && (
              <p className="absolute top-4 left-4 text-[11px] uppercase tracking-[0.16em] text-[#E9D4AE]/60 pointer-events-none">Drag to look around</p>
            )}
            <div className="absolute bottom-3 inset-x-0 text-center px-4 pointer-events-none">
              <AnimatePresence mode="wait">
                <motion.p key={revealed ? 'r' : tease ? 't' : answered} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  className="font-display text-sm drop-shadow" style={{ color: '#E9D4AE' }} data-testid="text-stage-tease">
                  {revealed ? t.house + ' has opened' : tease ? t.tease : answered === 0 ? 'A sealed sarcophagus waits in the dark' : lit ? `The stone warms toward ${t.house}` : ''}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </Fallback>
      )}
    </div>
  );
}
