import { getGuide } from '@/data/guides';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { TOMBS, type TombId } from '@/data/guides';

const GLYPHS = [
  'M0 -7 A4 4 0 1 1 0.1 -7 M0 -3 V8 M-6 -1 H6', // ankh
  'M-7 0 Q0 -8 7 0 Q0 6 -7 0 M0 -2 A2 2 0 1 1 0.1 -2 M-2 4 L-4 9', // eye
  'M-7 6 H7 M-5 6 V-6 H5 V6', // djed-ish
  'M0 8 V-2 M0 -2 Q-7 -6 -6 -10 Q0 -6 0 -2 Q0 -6 6 -10 Q7 -6 0 -2', // lotus
  'M-6 -6 A6 6 0 1 0 6 -6 M-8 0 H8', // sun
];

export function MysteryTombStage({ answered, tomb, characterId, compact = false }:
  { answered: number; tomb: TombId | null; characterId: string | null; compact?: boolean }) {
  const reduce = useReducedMotion();
  const t = TOMBS[tomb ?? 'gold'];
  const lit = tomb != null && answered >= 1;
  const glow = lit ? t.glow : '#B98A52';
  const revealed = answered >= 5;
  const tease = answered >= 3 && !revealed;
  const ease = { duration: reduce ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className={`relative w-full overflow-hidden rounded-[22px] ${compact ? 'h-[300px]' : 'h-[560px]'}`} data-testid="stage-mystery-tomb"
      style={{ background: `radial-gradient(120% 80% at 50% 30%, ${lit ? t.deep : '#2A1A0C'} 0%, #120A05 75%)` }}>
      {/* ambient light */}
      <motion.div className="absolute inset-0" animate={{ opacity: answered === 0 ? 0.15 : 0.35 + answered * 0.1 }} transition={ease}
        style={{ background: `radial-gradient(60% 50% at 50% 55%, ${glow}55, transparent 70%)` }} />
      {/* wall glyph pattern */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.08]" aria-hidden>
        <defs>
          <pattern id="wall" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M0 30 H60 M30 0 V60" stroke="#E9D4AE" strokeWidth="0.6" />
            <path d="M10 10 h10 v10 h-10z M40 40 l6 -8 l6 8z" stroke="#E9D4AE" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#wall)" />
      </svg>
      {/* dust layer (clears at 1) */}
      <motion.div className="absolute inset-0 pointer-events-none" animate={{ opacity: answered >= 1 ? 0 : 0.5 }} transition={ease}
        style={{ background: 'repeating-radial-gradient(circle at 30% 40%, rgba(200,170,130,.12) 0 2px, transparent 2px 7px)' }} />

      {/* light rays on reveal */}
      <AnimatePresence>
        {revealed && (
          <motion.div key="rays" className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[140%] aspect-square pointer-events-none"
            initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 0.55, scale: 1, rotate: reduce ? 0 : 20 }} exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 2.4 }}
            style={{ background: `repeating-conic-gradient(from 0deg, ${t.glow}40 0deg 6deg, transparent 6deg 20deg)`, maskImage: 'radial-gradient(circle, black 10%, transparent 60%)', WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 60%)' }} />
        )}
      </AnimatePresence>

      {/* dust motes */}
      {answered >= 3 && !reduce && Array.from({ length: 14 }).map((_, i) => (
        <motion.span key={i} className="absolute rounded-full" style={{ left: `${30 + ((i * 37) % 40)}%`, bottom: '22%', width: 3 + (i % 3), height: 3 + (i % 3), background: t.glow }}
          initial={{ y: 0, opacity: 0 }} animate={{ y: -220 - (i % 4) * 30, opacity: [0, 0.9, 0] }}
          transition={{ duration: 4 + (i % 5), repeat: Infinity, delay: i * 0.35, ease: 'easeOut' }} />
      ))}

      {/* sarcophagus */}
      <div className={`absolute left-1/2 -translate-x-1/2 ${compact ? 'bottom-6 w-[190px] h-[230px]' : 'bottom-16 w-[260px] h-[380px]'}`}>
        {/* inner chamber / character */}
        <div className="absolute inset-[10px] rounded-[48%_48%_14px_14px/30%_30%_14px_14px] overflow-hidden" style={{ background: `radial-gradient(circle at 50% 40%, ${t.glow}${answered >= 4 ? '88' : '00'}, #0B0603 75%)` }}>
          <AnimatePresence>
            {answered === 4 && (
              <motion.div key="sil" initial={{ opacity: 0 }} animate={{ opacity: 0.8 }} exit={{ opacity: 0 }} className="absolute inset-0 flex items-end justify-center" style={{ filter: 'brightness(0)' }}>
                <div className="font-display text-6xl text-white mb-10">?</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <AnimatePresence>
          {revealed && (
            <motion.div key="char" className="absolute inset-x-0 bottom-0 flex justify-center z-20"
              initial={{ y: reduce ? 0 : 60, opacity: 0 }} animate={{ y: compact ? -10 : -20, opacity: 1 }}
              transition={{ delay: reduce ? 0 : 0.9, duration: reduce ? 0 : 1, ease: [0.22, 1, 0.36, 1] }}>
              <div className="font-display text-2xl text-[#F5E6CC] mb-16 drop-shadow" data-testid="text-tomb-guide">{characterId ? getGuide(characterId).name : ''}</div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* lid halves */}
        {(['left', 'right'] as const).map((side) => (
          <motion.div key={side} className="absolute top-0 bottom-0 w-1/2 z-10 overflow-hidden"
            style={{
              [side]: 0,
              background: `linear-gradient(${side === 'left' ? '100deg' : '260deg'}, ${lit ? t.stone : '#8C6B48'}, #3B2716)`,
              borderRadius: side === 'left' ? '50% 0 0 14px / 28% 0 0 14px' : '0 50% 14px 0 / 0 28% 14px 0',
              boxShadow: 'inset 0 0 30px rgba(0,0,0,.45)',
            }}
            animate={revealed ? { x: side === 'left' ? '-115%' : '115%', opacity: 0.0 } : answered === 4 ? { x: side === 'left' ? '-14%' : '6%', rotate: side === 'left' ? -2 : 1.5, opacity: 1 } : { x: 0, rotate: 0, opacity: 1 }}
            transition={ease}>
            <div className="absolute inset-3 border rounded-[inherit]" style={{ borderColor: `${glow}55` }} />
          </motion.div>
        ))}
        {/* crest */}
        <motion.svg viewBox="-40 -40 80 80" className="absolute left-1/2 -translate-x-1/2 top-[14%] w-[44%] z-10 pointer-events-none"
          animate={{ opacity: answered >= 2 && !revealed ? 1 : 0 }} transition={ease}
          style={{ filter: `drop-shadow(0 0 10px ${t.glow})` }}>
          <circle r="16" fill="none" stroke={t.glow} strokeWidth="2.5" />
          <path d="M-36 0 Q-22 -12 -16 0 M36 0 Q22 -12 16 0 M-30 6 Q-20 -2 -16 6 M30 6 Q20 -2 16 6" stroke={t.glow} strokeWidth="2" fill="none" />
          <path d="M0 -6 A4 4 0 1 1 0.1 -6 M0 -2 V10 M-6 1 H6" stroke={t.glow} strokeWidth="2" fill="none" />
        </motion.svg>
        {/* seam */}
        <motion.div className="absolute left-1/2 top-[6%] bottom-[4%] w-[3px] -translate-x-1/2 z-10 origin-top"
          initial={false} animate={{ scaleY: answered >= 3 && !revealed ? 1 : 0, opacity: answered >= 3 && !revealed ? 1 : 0 }} transition={ease}
          style={{ background: t.glow, boxShadow: `0 0 18px 4px ${t.glow}` }} />
      </div>

      {/* seals */}
      <div className="absolute top-5 left-1/2 -translate-x-1/2 flex gap-3 z-30" aria-label={`${answered} of 5 seals open`}>
        {GLYPHS.map((d, i) => {
          const on = answered > i;
          return (
            <motion.svg key={i} viewBox="-12 -12 24 24" className="w-8 h-8 rounded-full" data-testid={`seal-${i + 1}`}
              animate={{ scale: on ? [1, 1.25, 1] : 1, backgroundColor: on ? `${t.glow}33` : 'rgba(255,255,255,0.04)' }}
              transition={{ duration: reduce ? 0 : 0.6 }}
              style={{ border: `1px solid ${on ? t.glow : 'rgba(233,212,174,.25)'}`, boxShadow: on ? `0 0 14px ${t.glow}88` : 'none' }}>
              <path d={d} stroke={on ? t.glow : 'rgba(233,212,174,.35)'} strokeWidth="1.5" fill="none" strokeLinecap="round" />
            </motion.svg>
          );
        })}
      </div>

      {/* tease / label */}
      <div className="absolute bottom-3 inset-x-0 text-center z-30 px-4">
        <AnimatePresence mode="wait">
          <motion.p key={revealed ? 'r' : tease ? 't' : answered} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="font-display text-sm" style={{ color: '#E9D4AE' }} data-testid="text-stage-tease">
            {revealed ? t.house + ' has opened' : tease ? t.tease : answered === 0 ? 'A sealed sarcophagus waits in the dark' : lit ? `The stone warms toward ${t.house}` : ''}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

export default MysteryTombStage;
