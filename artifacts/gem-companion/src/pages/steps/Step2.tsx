import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Accessibility, ArrowLeft, ArrowRight, BadgeCheck, Check, Clock, Info, Lock, Mail, Minus, Plus } from 'lucide-react';
import { STAYS } from '@/data/planner';
import { VoiceFill } from '@/components/VoiceFill';
import type { Booking } from '@/lib/booking';
import { Modal } from '@/components/Overlay';

type Props = { b: Booking; set: (p: Partial<Booking>) => void; onNext: () => void; onBack: () => void };

function YesNo({ value, onChange, id }: { value: boolean | null; onChange: (v: boolean) => void; id: string }) {
  return (
    <div className="inline-flex rounded-full bg-white border border-sandline p-1">
      {[true, false].map((v) => (
        <button key={String(v)} onClick={() => onChange(v)} data-testid={`button-${id}-${v ? 'yes' : 'no'}`}
          className={`px-5 py-1.5 rounded-full text-sm font-semibold transition ${value === v ? 'bg-nile text-white' : 'text-espresso'}`}>{v ? 'Yes' : 'No'}</button>
      ))}
    </div>
  );
}

export function Step2({ b, set, onNext, onBack }: Props) {
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [code, setCode] = useState(['', '', '', '']);
  const [info, setInfo] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const emailOk = /\S+@\S+\.\S+/.test(b.email);
  const exp = b.kind === 'experience';
  const ok = b.name.trim().length > 1 && emailOk && b.emailVerified && b.mobile.trim().length >= 7 && !!b.nationality && (exp || !!b.stay);
  const missing = !b.name.trim() ? 'Add the visitor name' : !emailOk ? 'Add a valid email' : !b.emailVerified ? 'Verify the email' : b.mobile.trim().length < 7 ? 'Add a mobile number' : !b.nationality ? 'Choose a nationality' : !exp && !b.stay ? 'Choose how long you will stay' : '';

  const setDigit = (i: number, v: string) => {
    const d = v.replace(/\D/g, '').slice(-1);
    const next = [...code]; next[i] = d; setCode(next);
    if (d && i < 3) refs.current[i + 1]?.focus();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <section className="card-sand p-6 space-y-4">
        <h3 className="font-display text-xl pt-1">Contact details</h3>
        <VoiceFill b={b} set={set} compact />
        <label className="block"><span className="text-sm font-semibold text-espresso">Full name</span>
          <input className="field mt-1" value={b.name} onChange={(e) => set({ name: e.target.value })} placeholder="As shown on your ID" name="name" autoComplete="name" data-testid="input-name" /></label>
        <label className="block"><span className="text-sm font-semibold text-espresso">Email</span>
          <div className="flex gap-2 mt-1">
            <input className="field" type="email" value={b.email} onChange={(e) => set({ email: e.target.value, emailVerified: false })} placeholder="you@example.com" name="email" autoComplete="email" data-testid="input-email" />
            {b.emailVerified
              ? <span className="inline-flex items-center gap-1 text-sm font-bold text-[#2E7D4F] px-3" data-testid="status-email-verified"><BadgeCheck size={18} /> Verified</span>
              : <button className="btn-nile shrink-0 !px-4" disabled={!emailOk} onClick={() => { setCode(['', '', '', '']); setVerifyOpen(true); }} data-testid="button-verify-email">Verify</button>}
          </div></label>
        <label className="block"><span className="text-sm font-semibold text-espresso">Mobile number</span>
          <input className="field mt-1" value={b.mobile} onChange={(e) => set({ mobile: e.target.value })} placeholder="+20 1XX XXX XXXX" name="mobile" autoComplete="tel" data-testid="input-mobile" /></label>
        <label className="block"><span className="text-sm font-semibold text-espresso">Nationality</span>
          <select className="field mt-1" value={b.nationality} onChange={(e) => set({ nationality: e.target.value })} data-testid="select-nationality">
            <option value="">Select nationality</option>
            {['Egyptian', 'Arab national', 'British', 'American', 'German', 'French', 'Italian', 'Japanese', 'Chinese', 'Other'].map((n) => <option key={n}>{n}</option>)}
          </select></label>
        {!b.emailVerified && emailOk && <p className="text-xs text-[#9A4A00]">Please verify your email to continue.</p>}
      </section>

      <div className="space-y-6">
        {!exp && (
          <section className="card-sand p-6">
            <h3 className="font-display text-xl flex items-center gap-2"><Clock size={20} className="text-gem" /> How long will you stay?</h3>
            <p className="text-xs text-charcoal/65 mt-1">Your guide uses this to plan your route.</p>
            <div className="grid sm:grid-cols-3 gap-2 mt-4">
              {STAYS.map((st) => (
                <button key={st.id} onClick={() => set({ stay: st.id })} data-testid={`button-stay-${st.id}`}
                  className={`rounded-xl px-3 py-2.5 border text-left transition ${b.stay === st.id ? 'border-gem bg-white ring-2 ring-gem/20' : 'border-sandline bg-white/60 hover:bg-white'}`}>
                  <span className="flex items-center justify-between font-semibold text-espresso text-sm">{st.label}{b.stay === st.id && <Check size={15} className="text-gem" />}</span>
                  <span className="text-xs text-charcoal/60">{st.sub}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <section className="card-sand p-6">
          <h3 className="font-display text-xl flex items-center gap-2"><Accessibility size={20} className="text-nile" /> Accessibility</h3>
          <p className="text-xs text-charcoal/65 mt-1 flex items-center gap-1.5"><Lock size={12} /> Used only to plan a step-free route for your visit. Never shared.</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold text-espresso flex items-center gap-1.5">Is anyone in your group using a wheelchair?
              <span className="relative">
                <button onClick={() => setInfo(!info)} className="w-6 h-6 grid place-items-center rounded-full text-nile hover:bg-white" aria-label="About the accessible route" data-testid="button-wheelchair-info"><Info size={16} /></button>
                <AnimatePresence>
                  {info && (
                    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="absolute z-30 left-1/2 -translate-x-1/2 top-8 w-72 rounded-xl bg-white border border-sandline shadow-xl p-4 text-sm font-normal text-charcoal">
                      GEM has a dedicated ramp and lift route running alongside the Grand Stairs, step-free access to every main gallery, and complimentary wheelchairs at the Grand Hall desk. We will route your tour plan along it.
                    </motion.div>
                  )}
                </AnimatePresence>
              </span>
            </span>
            <YesNo id="wheelchair" value={b.wheelchair} onChange={(v) => set({ wheelchair: v })} />
          </div>
          {b.wheelchair && (
            <div className="mt-3 flex items-center gap-3 text-sm">How many?
              <button className="w-8 h-8 rounded-full border border-sandline bg-white grid place-items-center" onClick={() => set({ wheelchairCount: Math.max(1, b.wheelchairCount - 1) })} aria-label="Fewer" data-testid="button-wheelchair-minus"><Minus size={14} /></button>
              <b data-testid="text-wheelchair-count">{b.wheelchairCount}</b>
              <button className="w-8 h-8 rounded-full bg-gem text-white grid place-items-center" onClick={() => set({ wheelchairCount: b.wheelchairCount + 1 })} aria-label="More" data-testid="button-wheelchair-plus"><Plus size={14} /></button>
            </div>
          )}
          <div className="mt-4 grid sm:grid-cols-2 gap-2">
            {([['breaks', 'Plan seating breaks'], ['stroller', 'Bringing a stroller']] as const).map(([k, l]) => (
              <label key={k} className="flex items-center gap-2.5 rounded-xl bg-white border border-sandline px-3 py-2.5 cursor-pointer">
                <input type="checkbox" className="accent-[#F57C00] w-4 h-4" checked={b[k]} onChange={(e) => set({ [k]: e.target.checked })} data-testid={`checkbox-${k}`} />
                <span className="text-sm font-medium">{l}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="card-sand p-6 space-y-4">
          <h3 className="font-display text-xl">A little about your group <span className="text-sm font-sans text-charcoal/50">optional</span></h3>
          <div className="flex flex-wrap items-center justify-between gap-3"><span className="font-semibold text-espresso">First visit to GEM?</span><YesNo id="first" value={b.firstVisit} onChange={(v) => set({ firstVisit: v })} /></div>
          <div>
            <span className="font-semibold text-espresso">Visiting with</span>
            <div className="flex flex-wrap gap-2 mt-2">
              {(['solo', 'family', 'friends', 'school'] as const).map((v) => (
                <button key={v} onClick={() => set({ visitingWith: v })} data-testid={`button-with-${v}`}
                  className={`px-4 py-1.5 rounded-full border text-sm font-semibold capitalize ${b.visitingWith === v ? 'bg-nile text-white border-nile' : 'bg-white border-sandline text-espresso'}`}>{v}</button>
              ))}
            </div>
          </div>
          {(b.visitingWith === 'family' || b.visitingWith === 'school') && (
            <div><span className="text-sm font-semibold text-espresso">Children's ages</span>
              <div className="flex flex-wrap gap-2 mt-2">
                {['Under 6', '6 to 10', '11 to 15', 'Mixed ages'].map((a) => (
                  <button key={a} onClick={() => set({ childAge: a })} data-testid={`button-age-${a}`}
                    className={`px-3 py-1 rounded-full border text-sm ${b.childAge === a ? 'bg-gem text-white border-gem' : 'bg-white border-sandline'}`}>{a}</button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="lg:col-span-2 flex flex-wrap items-center justify-between gap-3">
        <button className="btn-ghost" onClick={onBack} data-testid="button-step2-back"><ArrowLeft size={16} /> Back</button>
        <div className="flex items-center gap-3">
          {missing && <span className="text-xs text-[#9A4A00]">{missing}</span>}
          <button className="btn-gem" disabled={!ok} onClick={onNext} data-testid="button-step2-next">Meet your guide <ArrowRight size={17} /></button>
        </div>
      </div>

      <Modal open={verifyOpen} onClose={() => setVerifyOpen(false)}>
        <div className="text-center">
          <div className="w-12 h-12 rounded-full bg-sand2 grid place-items-center mx-auto text-gem"><Mail size={22} /></div>
          <h3 className="font-display text-2xl mt-3">Check your inbox</h3>
          <p className="text-sm text-charcoal/70 mt-1">We sent a 4-digit code to <b>{b.email}</b>. In this demo, any 4 digits work.</p>
          <div className="flex justify-center gap-3 mt-5">
            {code.map((c, i) => (
              <input key={i} ref={(el) => { refs.current[i] = el; }} value={c} inputMode="numeric" maxLength={1} autoFocus={i === 0}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Backspace' && !c && i > 0) refs.current[i - 1]?.focus(); }}
                className="w-14 h-16 text-center text-2xl font-bold rounded-xl border-2 border-sandline focus:border-gem outline-none text-espresso" data-testid={`input-code-${i}`} />
            ))}
          </div>
          <button className="btn-gem w-full mt-6" disabled={code.some((c) => !c)} onClick={() => { set({ emailVerified: true }); setVerifyOpen(false); }} data-testid="button-confirm-code">Verify email</button>
        </div>
      </Modal>
    </div>
  );
}
