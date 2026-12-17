import { useState } from 'react';
import { ArrowRight, Check, FileText } from 'lucide-react';
import { KINDS, emptyTickets, type Booking, type TicketKind } from '@/lib/booking';
import { TERMS } from '@/data/terms';
import { Modal } from '@/components/Overlay';

const BASE = import.meta.env.BASE_URL;
type Props = { b: Booking; set: (p: Partial<Booking>) => void; onNext: () => void };

/** Step 1: choose what to book. Terms must be accepted before booking starts. */
export function StepType({ b, set, onNext }: Props) {
  const [pending, setPending] = useState<TicketKind | 'read' | null>(null);
  const [agree, setAgree] = useState(false);

  const pick = (k: TicketKind) => {
    // changing ticket type resets the tickets, date and time (same as the official site)
    const changed = b.kind && b.kind !== k;
    const patch: Partial<Booking> = { kind: k, ...(changed ? { tickets: emptyTickets(), slot: '', immersive: [], addons: [] } : {}) };
    if (!b.termsAccepted) { setPending(k); setAgree(false); return; }
    set(patch); onNext();
  };
  const accept = () => {
    if (!pending) return;
    if (pending === 'read') { set({ termsAccepted: true }); setPending(null); return; }
    const changed = b.kind && b.kind !== pending;
    set({ termsAccepted: true, kind: pending, ...(changed ? { tickets: emptyTickets(), slot: '', immersive: [], addons: [] } : {}) });
    setPending(null); onNext();
  };

  return (
    <div>
      <div className="text-center max-w-2xl mx-auto mb-8">
        <h2 className="font-display text-3xl md:text-4xl">What would you like to book?</h2>
        <p className="text-charcoal/70 mt-2">Pick a ticket type. You can change it later, but your ticket selection will reset.</p>
      </div>
      <div className="grid md:grid-cols-3 gap-5">
        {KINDS.map((k) => {
          const on = b.kind === k.id;
          return (
            <button key={k.id} onClick={() => pick(k.id)} data-testid={`button-kind-${k.id}`}
              className={`group text-left rounded-[20px] overflow-hidden border bg-white transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-20px_rgba(42,26,12,.45)] ${on ? 'border-gem ring-2 ring-gem/25' : 'border-sandline'}`}>
              <div className="relative h-44 overflow-hidden">
                <img src={BASE + k.photo} alt="" className="w-full h-full object-cover transition duration-500 group-hover:scale-105" style={k.pos ? { objectPosition: k.pos, transform: 'scale(1.8)', transformOrigin: k.pos } : undefined} />
                <div className="absolute inset-0 bg-gradient-to-t from-[#2A1A0C]/70 to-transparent" />
                {k.id === 'experience' && <span className="absolute top-3 left-3 rounded-full bg-gem text-white text-[11px] font-bold px-2.5 py-1">No admission needed</span>}
                {on && <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-gem text-white grid place-items-center"><Check size={16} /></span>}
                <h3 className="absolute bottom-3 left-4 right-4 font-display text-xl !text-white">{k.label}</h3>
              </div>
              <div className="p-4 flex items-end justify-between gap-3">
                <p className="text-sm text-charcoal/75">{k.sub}</p>
                <ArrowRight size={18} className="text-gem shrink-0 transition group-hover:translate-x-0.5" />
              </div>
            </button>
          );
        })}
      </div>
      <p className="text-center text-sm text-charcoal/60 mt-6 flex items-center justify-center gap-1.5">
        <FileText size={14} /> Before booking you will be asked to accept the <button className="underline font-semibold text-nile" onClick={() => { setPending('read'); setAgree(b.termsAccepted); }} data-testid="button-read-terms">Terms & Conditions</button>.
      </p>
      <button onClick={() => pick('experience')} className="mt-8 block w-full rounded-[18px] overflow-hidden border border-sandline hover:shadow-[0_18px_40px_-20px_rgba(42,26,12,.45)] transition" data-testid="button-banner-eternal-sun" aria-label="Book Eternal Sun, an immersive light experience">
        <img src={BASE + 'brand/eternal-sun-banner.jpg'} alt="Eternal Sun, an immersive light experience" className="w-full" />
      </button>

      <Modal open={!!pending} onClose={() => setPending(null)} wide>
        <h3 className="font-display text-2xl pr-8">Terms & Conditions</h3>
        <p className="text-sm text-charcoal/65 mt-1">Please read before booking. Summary of the terms published on tickets.gem.eg.</p>
        <div className="mt-4 space-y-4 text-sm">
          {TERMS.map((s) => (
            <section key={s.title}>
              <h4 className="font-bold text-espresso">{s.title}</h4>
              <ul className="mt-1 space-y-1 list-disc pl-5 text-charcoal/85">{s.items.map((i) => <li key={i}>{i}</li>)}</ul>
            </section>
          ))}
        </div>
        <div className="sticky -bottom-7 -mx-7 -mb-7 mt-6 bg-white border-t border-sandline px-7 py-4">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" className="accent-[#F57C00] w-4 h-4 mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} data-testid="checkbox-accept-terms" />
            <span className="text-sm font-medium text-espresso">I have read and accept the Terms & Conditions</span>
          </label>
          <button className="btn-gem w-full mt-3" disabled={!agree} onClick={accept} data-testid="button-accept-terms">{pending === 'read' ? 'Accept' : <>Accept and start booking <ArrowRight size={16} /></>}</button>
        </div>
      </Modal>
    </div>
  );
}
