import { VoiceFill } from '@/components/VoiceFill';
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Info, Languages, Minus, Moon, Plus, Sparkles, Ticket } from 'lucide-react';
import { ADDONS, CATEGORIES, IMMERSIVE, TICKETS, egp, headCount, isEvening, kindLabel, lineItems, paidCount, slotsFor, ticketPrice, todayISO, total, type Booking } from '@/lib/booking';
import { Drawer } from '@/components/Overlay';

const BASE = import.meta.env.BASE_URL;
type Props = { b: Booking; set: (p: Partial<Booking>) => void; onNext: () => void; onBack: () => void };

function Calendar({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(value + 'T12:00:00'); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = todayISO(0);
  const days = useMemo(() => {
    const first = cursor.getDay();
    const n = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)] as (number | null)[];
  }, [cursor]);
  const iso = (d: number) => `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <button className="w-8 h-8 grid place-items-center rounded-full hover:bg-white" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} aria-label="Previous month" data-testid="button-prev-month"><ChevronLeft size={17} /></button>
        <div className="font-display text-base text-espresso">{cursor.toLocaleString('en-US', { month: 'long', year: 'numeric' })}</div>
        <button className="w-8 h-8 grid place-items-center rounded-full hover:bg-white" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} aria-label="Next month" data-testid="button-next-month"><ChevronRight size={17} /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[10px] font-bold uppercase tracking-wider text-charcoal/50 mb-1">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <div key={d} className="py-1">{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d, i) => {
          if (!d) return <div key={i} />;
          const v = iso(d);
          const past = v < today;
          const sel = v === value;
          return (
            <button key={i} disabled={past} onClick={() => onChange(v)} data-testid={`button-date-${v}`}
              className={`relative h-9 rounded-lg text-sm font-semibold transition ${sel ? 'bg-gem text-white' : past ? 'text-charcoal/25' : 'hover:bg-white text-espresso'}`}>
              {d}
              {isEvening(v) && !past && <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${sel ? 'bg-white' : 'bg-nile'}`} />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-charcoal/60 flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-nile" /> Late opening until 9:00 PM and Eternal Sun</p>
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange, id }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void; id: string }) {
  return (
    <div className="flex flex-wrap rounded-full bg-white border border-sandline p-1 gap-1" role="tablist">
      {options.map((o) => (
        <button key={o.id} role="tab" aria-selected={value === o.id} onClick={() => onChange(o.id)} data-testid={`button-${id}-${o.id}`}
          className={`flex-1 min-w-fit px-4 py-2 rounded-full text-sm font-semibold transition ${value === o.id ? 'bg-espresso text-white' : 'text-espresso hover:bg-sand2'}`}>{o.label}</button>
      ))}
    </div>
  );
}

export function Step1({ b, set, onNext, onBack }: Props) {
  const [sheet, setSheet] = useState<string | null>(null);
  const kind = b.kind || 'admission';
  const exp = kind === 'experience';
  const evening = isEvening(b.date);
  // Eternal Sun runs once, at 21:15; the Mixed Reality Hall runs through the day
  const slots = exp ? (b.immersive.includes('mr') ? slotsFor(b.date, 'experience').filter((x) => x !== '21:15') : b.immersive.includes('sun') ? ['21:15'] : []) : slotsFor(b.date, kind);
  const people = exp ? headCount(b) - b.tickets.under6 : paidCount(b) + b.tickets.disability;
  const ok = !!b.slot && people > 0 && (!exp || b.immersive.length > 0);
  const missing = exp && !b.immersive.length ? 'Choose an experience' : people === 0 ? 'Add at least one ticket' : !b.slot ? 'Choose a time' : '';
  const toggle = (key: 'addons' | 'immersive', id: string) => set({ [key]: b[key].includes(id) ? b[key].filter((x) => x !== id) : [...b[key], id], ...(exp ? { slot: '' } : {}) });
  const active = IMMERSIVE.find((i) => i.id === sheet);
  const dateLabel = new Date(b.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
  const cat = CATEGORIES.find((c) => c.id === b.category)!;
  const expTotal = IMMERSIVE.filter((i) => b.immersive.includes(i.id)).reduce((a, i) => a + i.price, 0);
  const visibleTickets = TICKETS.filter((t) => !(exp && t.key === 'disability') && !(t.key === 'senior' && !exp && b.category !== 'egyptian'));
  const sunBlocked = b.tickets.under6 > 0;

  return (
    <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
      <div className="space-y-5">
        <VoiceFill b={b} set={set} />
        {/* 1. what */}
        <section className="card-sand p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="font-display text-xl flex items-center gap-2"><Ticket size={19} className="text-gem" /> {kindLabel(kind)}</h3>
            <button onClick={onBack} className="text-sm font-semibold text-nile hover:underline" data-testid="button-change-kind">Change type</button>
          </div>

          {exp ? (
            <div className="grid sm:grid-cols-2 gap-3 mb-5">
              {IMMERSIVE.map((i) => {
                const unavailable = i.eveningOnly && !evening;
                const on = b.immersive.includes(i.id);
                const blocked = i.id === 'sun' && sunBlocked;
                return (
                  <div key={i.id} className={`rounded-xl border bg-white overflow-hidden ${on ? 'border-gem ring-2 ring-gem/20' : 'border-sandline'}`} data-testid={`card-experience-${i.id}`}>
                    <button disabled={unavailable || blocked} onClick={() => toggle('immersive', i.id)} className="w-full text-left disabled:opacity-55" data-testid={`button-experience-${i.id}`}>
                      <div className="h-24 relative"><img src={BASE + i.photo} alt="" className="w-full h-full object-cover" />
                        {on && <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-gem text-white grid place-items-center"><Check size={14} /></span>}</div>
                      <div className="p-3">
                        <div className="font-bold text-espresso">{i.label}</div>
                        <div className="text-xs text-charcoal/65">{i.when} · {egp(i.price)} pp</div>
                        {unavailable && <div className="text-xs mt-1 text-[#9A4A00]">Pick a Wednesday or Saturday for this one.</div>}
                        {blocked && <div className="text-xs mt-1 text-[#9A4A00]">Not available with a child under 6.</div>}
                      </div>
                    </button>
                    <button className="text-xs font-semibold text-nile px-3 pb-3 inline-flex items-center gap-1" onClick={() => setSheet(i.id)} data-testid={`button-learn-${i.id}`}><Info size={12} /> Details</button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3 mb-4">
              <Seg id="category" value={b.category} options={CATEGORIES.map((c) => ({ id: c.id, label: c.label }))} onChange={(v) => set({ category: v, ...(v !== 'egyptian' ? { tickets: { ...b.tickets, senior: 0 } } : {}), nationality: v === 'egyptian' ? 'Egyptian' : b.nationality === 'Egyptian' ? '' : b.nationality })} />
              <p className="text-xs text-charcoal/70 flex gap-1.5 bg-white rounded-lg border border-sandline px-3 py-2" data-testid="text-category-note"><Info size={14} className="text-nile shrink-0 mt-px" /> {cat.note}</p>
              {kind === 'guided' && (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-semibold text-espresso flex items-center gap-1.5"><Languages size={16} className="text-gem" /> Tour language</span>
                  <Seg id="tour-lang" value={b.tourLang} options={[{ id: 'en', label: 'English' }, { id: 'ar', label: 'العربية' }]} onChange={(v) => set({ tourLang: v })} />
                </div>
              )}
              {kind === 'guided' && <p className="text-xs text-charcoal/60">Includes museum admission and a group guided tour with other visitors. It is not a private tour. A valid ID is held as a deposit for the audio device.</p>}
            </div>
          )}

          <div className="divide-y divide-sandline border-t border-sandline">
            {visibleTickets.map((t) => {
              const price = exp ? (t.key === 'under6' ? 0 : expTotal) : ticketPrice(b, t.key);
              return (
                <div key={t.key} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold text-espresso text-[15px]">{t.label} <span className="font-normal text-sm text-charcoal/55">{t.sub}</span></div>
                    <div className="text-sm font-bold text-nile">{price ? egp(price) : exp && t.key !== 'under6' ? 'Choose an experience' : 'Free'}</div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button aria-label={`Remove ${t.label}`} data-testid={`button-minus-${t.key}`} disabled={!b.tickets[t.key]}
                      onClick={() => set({ tickets: { ...b.tickets, [t.key]: b.tickets[t.key] - 1 } })}
                      className="w-8 h-8 rounded-full border border-sandline bg-white grid place-items-center disabled:opacity-30"><Minus size={14} /></button>
                    <span className="w-5 text-center font-bold text-espresso" data-testid={`text-count-${t.key}`}>{b.tickets[t.key]}</span>
                    <button aria-label={`Add ${t.label}`} data-testid={`button-plus-${t.key}`} disabled={b.tickets[t.key] >= 10}
                      onClick={() => set({ tickets: { ...b.tickets, [t.key]: b.tickets[t.key] + 1 } })}
                      className="w-8 h-8 rounded-full bg-gem text-white grid place-items-center disabled:opacity-30"><Plus size={14} /></button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. when */}
        <section className="card-sand p-5 md:p-6">
          <h3 className="font-display text-xl mb-4 flex items-center gap-2"><CalendarDays size={19} className="text-gem" /> Date & time</h3>
          <div className="grid md:grid-cols-[1fr_1fr] gap-6">
            <Calendar value={b.date} onChange={(v) => set({ date: v })} />
            <div>
              <p className="text-sm text-charcoal/70 mb-3" data-testid="text-selected-date">{kind === 'guided' ? 'Tour starts' : exp ? 'Session' : 'Entry window'} · {dateLabel}{evening && !exp ? ' · late opening' : ''}</p>
              <div className="grid grid-cols-3 gap-2">
                {slots.map((s) => (
                  <button key={s} onClick={() => set({ slot: s })} data-testid={`button-slot-${s}`}
                    className={`rounded-full py-2 text-sm font-semibold border transition ${b.slot === s ? 'bg-gem text-white border-gem' : 'bg-white border-sandline text-espresso hover:border-gem'}`}>
                    {s}{Number(s.slice(0, 2)) >= 17 && <Moon size={11} className="inline ml-1 -mt-0.5" />}
                  </button>
                ))}
              </div>
              {exp && !slots.length && <p className="text-sm text-charcoal/55">Choose an experience to see its sessions.</p>}
              {exp && b.immersive.includes('mr') && b.immersive.includes('sun') && <p className="text-xs text-charcoal/55 mt-3">This is your Mixed Reality session. Eternal Sun starts at 21:15.</p>}
              {!exp && <p className="text-xs text-charcoal/55 mt-3">Last entry one hour before the galleries close.</p>}
            </div>
          </div>
        </section>

        {/* 3. optional extras, shown as photo cards like the official add-ons step */}
        {!exp && (
          <section className="card-sand p-5 md:p-6" data-testid="section-extras">
            <h3 className="font-display text-xl flex items-center gap-2"><Sparkles size={19} className="text-gem" /> Enhance your visit <span className="text-sm font-sans text-charcoal/50">optional</span></h3>
            <p className="text-sm text-charcoal/60 mt-0.5 mb-4">Add an immersive experience or an add-on to your admission.</p>
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {[...IMMERSIVE.map((i) => ({ id: i.id, key: 'immersive' as const, label: i.label, tagline: i.tagline, desc: i.desc, points: [i.when, i.note], photo: i.photo,
                  price: `${egp(i.price)} per person`, why: i.eveningOnly && !evening ? 'Pick a Wednesday or Saturday for this one.' : i.id === 'sun' && sunBlocked ? 'Not available with a child under 6.' : '' })),
                ...ADDONS.map((a) => ({ id: a.id, key: 'addons' as const, label: a.label, tagline: a.tagline, desc: a.desc, points: a.points, photo: a.photo,
                  price: `${egp(a.price)} ${a.per === 'child' ? 'per child' : 'per person'}`, why: a.per === 'child' && !b.tickets.child ? 'Add a Child ticket (ages 6 to 12) first.' : '' }))].map((x) => {
                const on = b[x.key].includes(x.id);
                return (
                  <article key={x.id} className={`flex flex-col rounded-2xl border bg-white overflow-hidden transition ${on ? 'border-gem ring-2 ring-gem/20' : 'border-sandline'}`} data-testid={`card-extra-${x.id}`}>
                    <div className="relative h-40">
                      <img src={BASE + x.photo} alt="" className="w-full h-full object-cover" loading="lazy" />
                      <span className="absolute left-3 bottom-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-nile">{x.price}</span>
                      {on && <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-gem text-white grid place-items-center"><Check size={15} /></span>}
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <h4 className="font-bold text-espresso leading-snug">{x.label}</h4>
                      <p className="text-xs font-semibold text-gem mt-0.5">{x.tagline}</p>
                      <p className="text-sm text-charcoal/75 mt-2">{x.desc}</p>
                      <ul className="mt-2.5 space-y-1 text-xs text-charcoal/70">
                        {x.points.map((pt) => <li key={pt} className="flex gap-1.5"><span className="mt-1.5 w-1 h-1 rounded-full bg-gem shrink-0" />{pt}</li>)}
                      </ul>
                      <div className="mt-auto pt-4">
                        {x.why && !on && <p className="text-xs text-[#9A4A00] mb-2">{x.why}</p>}
                        <button disabled={!!x.why && !on} onClick={() => toggle(x.key, x.id)} data-testid={`button-extra-${x.id}`}
                          className={`w-full rounded-full py-2 text-sm font-semibold border transition disabled:opacity-45 ${on ? 'bg-espresso text-white border-espresso' : 'bg-white text-espresso border-sandline hover:border-gem'}`}>
                          {on ? 'Added · Remove' : 'Add to my visit'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <aside className="card-sand p-5 lg:sticky lg:top-24" data-testid="card-summary">
        <h3 className="font-display text-lg">Your selection</h3>
        <p className="text-sm text-charcoal/65">{kindLabel(kind)}{exp ? '' : ` · ${cat.label}`}</p>
        <p className="text-sm text-charcoal/65">{dateLabel}{b.slot ? ` · ${b.slot}` : ''}</p>
        <div className="mt-3 divide-y divide-sandline border-y border-sandline">
          {lineItems(b).map((i) => <div key={i.label} className="flex justify-between gap-3 py-2 text-sm"><span>{i.label}</span><span className="font-semibold whitespace-nowrap">{i.amount ? egp(i.amount) : 'Free'}</span></div>)}
          {!lineItems(b).length && <p className="py-3 text-sm text-charcoal/50">Nothing selected yet</p>}
        </div>
        <div className="flex items-baseline justify-between mt-3">
          <span className="text-sm text-charcoal/70">{headCount(b)} visitor{headCount(b) === 1 ? '' : 's'}</span>
          <span className="font-display text-2xl text-espresso" data-testid="text-total">{egp(total(b))}</span>
        </div>
        {missing && <p className="text-xs text-[#9A4A00] mt-2">{missing}</p>}
        <button className="btn-gem w-full mt-4" disabled={!ok} onClick={onNext} data-testid="button-step1-next">Continue to details <ArrowRight size={17} /></button>
        <button className="btn-ghost w-full mt-2" onClick={onBack} data-testid="button-step1-back"><ArrowLeft size={15} /> Ticket type</button>
      </aside>

      <Drawer open={!!active} onClose={() => setSheet(null)} title={active?.label ?? ''}>
        {active && (
          <div className="space-y-4">
            <img src={BASE + active.photo} alt="" className="w-full h-48 object-cover rounded-2xl" />
            <p className="text-charcoal">{active.desc}</p>
            <div className="card-sand p-4 text-sm space-y-1">
              <div><b className="text-espresso">When:</b> {active.when}</div>
              <div><b className="text-espresso">Price:</b> {egp(active.price)} per person</div>
              <div><b className="text-espresso">Good to know:</b> {active.note}</div>
              <div><b className="text-espresso">Admission:</b> Can be booked alone, or added to an admission ticket.</div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
