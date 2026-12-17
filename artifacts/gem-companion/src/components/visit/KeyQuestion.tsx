import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { LIFE_KEYS, type KeyState } from '@/data/keys';
import { ZONE } from '@/data/gemMap';

const NOTE: Record<KeyState, string> = {
  waiting: 'This key is on your path today. Its room will open it.',
  found: 'You opened this key on this visit.',
  sealed: 'This key waits for your next visit.',
};

/** The reflection question behind a Key of Life. The visitor finds their own answer in the room. */
export function KeyQuestion({ zone, state, onClose }: { zone: string | null; state: KeyState; onClose: () => void }) {
  const k = LIFE_KEYS.find((x) => x.zone === zone);
  return (
    <Dialog open={!!k} onOpenChange={(o) => !o && onClose()}>
      {k && (
        <DialogContent className="max-w-md bg-[#FFFBF3] border-sandline text-center" data-testid={`dialog-key-${k.zone}`}>
          <img src={import.meta.env.BASE_URL + k.img} alt={k.label} className="mx-auto h-28 w-auto"
            style={{ filter: `drop-shadow(0 10px 8px rgba(60,30,5,.35))${state === 'sealed' ? ' grayscale(1)' : ''}` }} />
          <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-gem">{k.king} · <span dir="rtl">{k.kingAr}</span></p>
          <DialogTitle className="text-xl font-extrabold text-charcoal leading-snug" data-testid="text-key-question">{k.question}</DialogTitle>
          <DialogDescription className="text-sm text-charcoal/75">
            <span className="block font-semibold text-charcoal/85">{k.topic}</span>
            Explore the answer yourself in {ZONE[k.zone]?.name ?? 'the room'}.
          </DialogDescription>
          <p className="text-xs text-charcoal/55">{NOTE[state]}</p>
        </DialogContent>
      )}
    </Dialog>
  );
}
