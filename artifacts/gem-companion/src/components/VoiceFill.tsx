import { useEffect, useRef, useState } from 'react';
import { Keyboard, Loader2, Mic, Square } from 'lucide-react';
import type { Booking } from '@/lib/booking';
import { askVoiceFill, toPatch } from '@/lib/voiceFill';

type State = 'idle' | 'recording' | 'thinking' | 'done' | 'error';

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
  return typeof MediaRecorder !== 'undefined' ? opts.find((m) => MediaRecorder.isTypeSupported(m)) ?? '' : '';
}

/** Say the whole booking in one go ("two adults tomorrow at 10, my name is …") and the form fills itself.
 *  Speech is transcribed by Groq Whisper and read by Gemini 2.5 Flash on the server; every field is checked before it is applied. */
export function VoiceFill({ b, set, compact = false }: { b: Booking; set: (p: Partial<Booking>) => void; compact?: boolean }) {
  const [state, setState] = useState<State>('idle');
  const [lang, setLang] = useState<'en' | 'ar'>('en');
  const [heard, setHeard] = useState('');
  const [msg, setMsg] = useState('');
  const [typing, setTyping] = useState(false);
  const [secs, setSecs] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const supported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

  const stopTimer = () => { if (timer.current) window.clearInterval(timer.current); timer.current = null; };
  useEffect(() => () => { stopTimer(); rec.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  const run = async (input: { audio?: Blob; text?: string }) => {
    setState('thinking'); setMsg('');
    try {
      const { transcript, fields } = await askVoiceFill({ ...input, lang });
      setHeard(transcript);
      const { patch, filled } = toPatch(fields, b);
      if (filled.length) set(patch);
      setMsg(filled.length ? `Filled ${filled.join(', ')}. Please check before continuing.` : 'Nothing to fill yet. Try saying the date, tickets or your name.');
      setState('done');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Voice filling failed.');
      setState('error');
    }
  };

  const start = async () => {
    if (!supported) { setTyping(true); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop()); stopTimer();
        const blob = new Blob(chunks, { type: r.mimeType || mime || 'audio/webm' });
        if (blob.size < 1500) { setState('error'); setMsg('That was too short. Hold on a little longer and speak.'); return; }
        run({ audio: blob });
      };
      rec.current = r;
      setHeard(''); setMsg(''); setSecs(0); setState('recording');
      r.start();
      timer.current = window.setInterval(() => setSecs((s) => { if (s + 1 >= 60) r.state === 'recording' && r.stop(); return s + 1; }), 1000);
    } catch {
      setState('error'); setMsg('Microphone permission was blocked. You can type it instead.'); setTyping(true);
    }
  };
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop(); };

  const hint = lang === 'ar'
    ? 'مثال: «تذكرتين للكبار بكرة الساعة ١٠، اسمي سارة علي، رقمي ٠١٠…»'
    : 'Say it all at once: “Two adults and one child, tomorrow at 10 am. My name is Sara Ali, email sara@gmail.com, phone 010…”';

  return (
    <div className="rounded-xl border border-dashed border-[#E0CBA8] bg-white p-3.5" data-testid="panel-voice-fill">
      <div className="flex flex-wrap items-center gap-2">
        {state === 'recording'
          ? <button className="btn-gem !py-2 !px-4 text-sm" onClick={stop} data-testid="button-voice-stop"><Square size={13} fill="currentColor" /> Done · {secs}s</button>
          : <button className="btn-nile !py-2 !px-4 text-sm" onClick={start} disabled={state === 'thinking'} data-testid="button-voice-start">
              {state === 'thinking' ? <Loader2 size={15} className="animate-spin" /> : <Mic size={15} />} {compact ? 'Fill by voice' : 'Book by voice'}
            </button>}
        <select value={lang} onChange={(e) => setLang(e.target.value as 'en' | 'ar')} className="text-sm rounded-full border border-sandline px-2 py-1.5 bg-white" aria-label="Voice language" data-testid="select-voice-lang">
          <option value="en">English</option><option value="ar">العربية</option>
        </select>
        <button className="text-xs font-semibold text-nile inline-flex items-center gap-1 ml-auto" onClick={() => setTyping(!typing)} data-testid="button-voice-type"><Keyboard size={13} /> Type it instead</button>
      </div>
      <p className="text-xs text-charcoal/60 mt-2" dir={lang === 'ar' && state !== 'recording' ? 'rtl' : undefined}>
        {state === 'recording' ? <span className="inline-flex items-center gap-1.5 text-[#9A4A00] font-semibold"><span className="w-2 h-2 rounded-full bg-[#C8372D] animate-pulse" /> Listening… tap Done when you finish</span>
          : state === 'thinking' ? 'Filling in your booking…'
          : !supported ? 'Voice input is not available in this browser. You can type the sentence instead.'
          : hint}
      </p>
      {typing && (
        <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = String(new FormData(e.currentTarget).get('t') ?? '').trim(); if (t) run({ text: t }); }}>
          <input name="t" className="field !py-2 text-sm" placeholder="Two adults tomorrow at 10, my name is …" dir="auto" data-testid="input-voice-text" />
          <button className="btn-ghost !py-2 text-sm shrink-0" disabled={state === 'thinking'} data-testid="button-voice-parse">Fill</button>
        </form>
      )}
      {heard && <p className="text-xs mt-2 text-espresso" dir="auto"><b>Heard:</b> “{heard}”</p>}
      {msg && <p className={`text-xs mt-1 font-semibold ${state === 'error' ? 'text-[#B83A2E]' : 'text-[#2E7D4F]'}`} data-testid="text-voice-result">{msg}</p>}
    </div>
  );
}
