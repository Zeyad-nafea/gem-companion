import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Footprints, Star, Volume2, VolumeX } from 'lucide-react';
import { GuideInitial } from '@/components/GuideAvatar';
import type { Guide } from '@/data/guides';
import type { GuideMood } from '@/components/three/GuideModel';

const GuideViewer3D = lazy(() => import('@/components/three/GuideViewer3D'));

class Safe extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
const canWebGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } };
const VOICE_KEY = 'gem-companion:guide-voice';

export type Gain = { key: number; amount: number; label: string };

function speak(text: string, guide: Guide) {
  const s = window.speechSynthesis;
  if (!s || !text) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const voices = s.getVoices().filter((v) => v.lang.startsWith('en'));
  const female = /female|samantha|victoria|karen|zira|susan|moira|tessa|google uk english female/i;
  const pick = guide.id === 'nefertari' ? voices.find((v) => female.test(v.name)) : voices.find((v) => !female.test(v.name));
  if (pick) u.voice = pick;
  u.rate = guide.id === 'nefertari' ? 0.95 : 1.05;
  u.pitch = guide.id === 'nefertari' ? 1.05 : 1.15;
  s.speak(u);
}

/** The 3D guide who walks with the visitor through the whole visit: talks, gives directions and hands out points. */
export function Companion({ guide, say, mood, points, gain, direction }: {
  guide: Guide; say: string; mood: GuideMood; points: number; gain: Gain | null; direction: string | null;
}) {
  const reduce = !!useReducedMotion();
  const [gl] = useState(canWebGL);
  const [open, setOpen] = useState(true);
  const [voice, setVoice] = useState(() => localStorage.getItem(VOICE_KEY) === 'on');
  const first = useRef(true);

  useEffect(() => localStorage.setItem(VOICE_KEY, voice ? 'on' : 'off'), [voice]);
  // speak each new line (browsers only allow it after the visitor has tapped something, which every update follows)
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (voice) speak(say, guide);
  }, [say]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  // every new line opens the bubble; on phones it tucks itself away again so the map stays usable
  useEffect(() => {
    setOpen(true);
    if (window.innerWidth >= 768) return;
    const t = window.setTimeout(() => setOpen(false), 9000);
    return () => clearTimeout(t);
  }, [say]);

  const toggleVoice = () => {
    const on = !voice;
    setVoice(on);
    if (on) speak(say, guide); else window.speechSynthesis?.cancel();
  };

  const figure = (portrait: boolean) => gl
    ? <Safe fallback={<GuideInitial id={guide.id} className="w-full h-full rounded-full" />}><Suspense fallback={null}><GuideViewer3D characterId={guide.id} mood={portrait ? 'idle' : mood} reduce={reduce} portrait={portrait} /></Suspense></Safe>
    : <GuideInitial id={guide.id} className="w-full h-full rounded-full" />;

  return (
    <div className="fixed z-50 right-3 bottom-3 md:right-6 md:bottom-6 flex items-end gap-2 pointer-events-none" data-testid="companion">
      <AnimatePresence>
        {open && (
          <motion.div key="bubble" initial={{ opacity: 0, x: reduce ? 0 : 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: reduce ? 0 : 16 }}
            className="pointer-events-auto relative mb-10 w-[min(62vw,340px)] rounded-2xl bg-white border border-sandline shadow-[0_12px_32px_rgba(59,36,16,0.18)] p-3.5">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-gem">{guide.name}</span>
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#FFF3E2] text-[#9A4A00] px-2 py-0.5 text-xs font-extrabold" data-testid="text-points">
                <Star size={12} className="fill-current" /> {points}
              </span>
              <button onClick={toggleVoice} aria-pressed={voice} aria-label={voice ? 'Mute the guide' : 'Let the guide speak'} data-testid="button-guide-voice"
                className="w-7 h-7 grid place-items-center rounded-full border border-sandline text-espresso hover:border-gem">
                {voice ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button onClick={() => setOpen(false)} aria-label="Hide the guide" data-testid="button-guide-hide"
                className="w-7 h-7 grid place-items-center rounded-full border border-sandline text-espresso hover:border-gem"><ChevronDown size={14} /></button>
            </div>
            <AnimatePresence mode="wait">
              <motion.p key={say} initial={{ opacity: 0, y: reduce ? 0 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                className="text-[13px] md:text-sm text-espresso font-medium leading-snug" data-testid="text-guide-says">{say}</motion.p>
            </AnimatePresence>
            {direction && (
              <p className="mt-2 pt-2 border-t border-sandline text-xs md:text-[13px] text-nile flex gap-1.5" data-testid="text-guide-direction">
                <Footprints size={14} className="shrink-0 mt-0.5" /> {direction}
              </p>
            )}
            <span className="absolute -right-2 bottom-6 w-4 h-4 rotate-45 bg-white border-r border-t border-sandline" />
          </motion.div>
        )}
      </AnimatePresence>

      <button onClick={() => setOpen((o) => !o)} aria-label={open ? 'Hide the guide' : 'Show the guide'} data-testid="button-guide-toggle"
        className={`pointer-events-auto relative shrink-0 transition-all ${open ? 'w-[120px] h-[160px] md:w-[150px] md:h-[200px]' : 'w-[76px] h-[76px] rounded-full bg-white border-2 border-gem shadow-lg overflow-hidden'}`}>
        {figure(!open)}
        <AnimatePresence>
          {gain && (
            <motion.span key={gain.key} initial={{ opacity: 0, y: 10, scale: 0.8 }} animate={{ opacity: [0, 1, 1, 0], y: -46, scale: 1 }} transition={{ duration: 2.2, times: [0, 0.15, 0.75, 1] }}
              className="absolute left-1/2 -translate-x-1/2 top-2 whitespace-nowrap rounded-full bg-gem text-white text-xs font-extrabold px-2.5 py-1 shadow" data-testid="text-points-gain">
              +{gain.amount} · {gain.label}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  );
}
