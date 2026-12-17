import { Router, type IRouter } from "express";
import { GoogleGenAI, Type } from "@google/genai";

/**
 * Voice booking: the visitor speaks once, we fill the whole booking form.
 * 1. Groq Whisper turns the recording into text (Arabic or English).
 * 2. Gemini 2.5 Flash reads the text and returns only the booking fields the visitor mentioned.
 * The browser validates the fields again before applying them.
 */
const router: IRouter = Router();

const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY ?? "",
  httpOptions: { apiVersion: "", baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL },
});

const EXT: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "mp4", "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-m4a": "m4a" };

async function transcribe(audioB64: string, mime: string, lang?: string): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set");
  const base = mime.split(";")[0];
  const form = new FormData();
  form.append("file", new Blob([Buffer.from(audioB64, "base64")], { type: base }), `speech.${EXT[base] ?? "webm"}`);
  form.append("model", "whisper-large-v3-turbo");
  form.append("response_format", "json");
  form.append("temperature", "0");
  if (lang === "ar" || lang === "en") form.append("language", lang);
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  if (!r.ok) throw new Error(`Groq transcription failed (${r.status}): ${(await r.text()).slice(0, 300)}`);
  return ((await r.json()) as { text?: string }).text?.trim() ?? "";
}

const n = { type: Type.INTEGER };
const SCHEMA = {
  type: Type.OBJECT,
  properties: {
    kind: { type: Type.STRING, enum: ["admission", "guided", "experience"] },
    category: { type: Type.STRING, enum: ["egyptian", "foreign", "expat"] },
    tourLang: { type: Type.STRING, enum: ["en", "ar"] },
    date: { type: Type.STRING, description: "YYYY-MM-DD" },
    slot: { type: Type.STRING, description: "HH:MM, 24h" },
    stay: { type: Type.STRING, enum: ["2h", "half", "full"] },
    tickets: { type: Type.OBJECT, properties: { adult: n, student: n, child: n, senior: n, under6: n, disability: n } },
    addons: { type: Type.ARRAY, items: { type: Type.STRING, enum: ["audio", "discovery", "childmuseum"] } },
    immersive: { type: Type.ARRAY, items: { type: Type.STRING, enum: ["sun", "mr"] } },
    name: { type: Type.STRING },
    email: { type: Type.STRING },
    mobile: { type: Type.STRING },
    nationality: { type: Type.STRING, enum: ["Egyptian", "Arab national", "British", "American", "German", "French", "Italian", "Japanese", "Chinese", "Other"] },
    wheelchair: { type: Type.BOOLEAN },
    wheelchairCount: n,
    breaks: { type: Type.BOOLEAN },
    stroller: { type: Type.BOOLEAN },
    firstVisit: { type: Type.BOOLEAN },
    visitingWith: { type: Type.STRING, enum: ["solo", "family", "friends", "school"] },
    childAge: { type: Type.STRING, enum: ["Under 6", "6 to 10", "11 to 15", "Mixed ages"] },
  },
};
(SCHEMA as { propertyOrdering?: string[] }).propertyOrdering = Object.keys(SCHEMA.properties);

const RULES = `You fill a ticket booking form for the Grand Egyptian Museum (GEM) from what a visitor said (Arabic, Egyptian Arabic or English).
Go through EVERY field below and fill each one the visitor stated (a long sentence usually covers many fields: dates, times, ticket counts, contact details). Include only fields the visitor clearly stated or that follow directly from what they said. Never guess or invent values; omit anything not mentioned.
Field meanings:
- kind: admission = museum ticket; guided = guided tour with an Egyptologist; experience = only an immersive experience (no museum entry).
- category: egyptian = Egyptian citizen; expat = foreigner living in Egypt; foreign = tourist / Arab or other nationality.
- tourLang: language of the guided tour.
- date: resolve relative days ("tomorrow", "next Saturday", "بكرة") using today's date below. Format YYYY-MM-DD.
- slot: entry time. Allowed: 10:00, 12:00, 14:00, 16:00, and 21:15 (Eternal Sun only). Map "10 am" to 10:00, "2 pm" to 14:00, etc.
- stay: 2h = about two hours; half = half a day (3-4 hours); full = full day.
- tickets: counts per type. adult = 25+, student = 13-24 with ID, child = 6-12, senior = 60+ (Egyptians only), under6 = under 6 years (free), disability = visitor with disability (free). "Me and my wife" = 2 adults.
- addons: audio = GEM audio guide; discovery = Discovery Challenge treasure hunt; childmuseum = Children's Museum.
- immersive: sun = Eternal Sun show; mr = Mixed Reality Hall / HoloLens.
- name, email, mobile: contact details. Turn spoken emails into real addresses ("sara dot ali at gmail dot com" -> sara.ali@gmail.com). Mobile as digits with an optional leading +.
- nationality: choose from the list; Arab countries -> "Arab national"; any other country -> "Other".
- wheelchair: someone needs wheelchair access; wheelchairCount: how many. breaks: wants extra rest breaks. stroller: bringing a stroller.
- firstVisit: first time at GEM. visitingWith: solo, family, friends, school. childAge: ages of the children.`;

router.post("/voice-fill", async (req, res) => {
  const { audio, mime, text, lang, today } = (req.body ?? {}) as { audio?: string; mime?: string; text?: string; lang?: string; today?: string };
  try {
    const transcript = text?.trim() || (audio ? await transcribe(audio, mime ?? "audio/webm", lang) : "");
    if (!transcript) { res.status(400).json({ error: "We could not hear anything. Please try again." }); return; }
    const day = /^\d{4}-\d{2}-\d{2}$/.test(today ?? "") ? today! : new Date().toISOString().slice(0, 10);
    const weekday = new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const out = await gemini.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [{ role: "user", parts: [{ text: `Today is ${weekday}, ${day}.\nVisitor said: """${transcript}"""` }] }],
      config: { systemInstruction: RULES, responseMimeType: "application/json", responseSchema: SCHEMA, temperature: 0, maxOutputTokens: 8192 },
    });
    let fields: Record<string, unknown> = {};
    try { fields = JSON.parse(out.text ?? "{}"); } catch { req.log.warn({ raw: out.text }, "voice-fill: unparsable model output"); }
    res.json({ transcript, fields });
  } catch (err) {
    req.log.error({ err }, "voice-fill failed");
    res.status(502).json({ error: "Voice filling is unavailable right now. Please type your details." });
  }
});

export default router;
