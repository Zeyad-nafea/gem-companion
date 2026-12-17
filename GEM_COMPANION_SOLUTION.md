# GEM Companion: Solution Overview

GEM Hackathon prototype for the Grand Egyptian Museum. It has two connected parts:

1. **Smart ticket booking** (`/`) that keeps the look of tickets.gem.eg and adds a personal guide quiz and a tour plan drawn on the museum map.
2. **On-site visit companion** (`/visit`). After booking, a 3D pharaoh guide walks the visitor through a live, crowd-aware route. Along the way the visitor collects points and the "Keys of Life".

Each paid ticket unlocks one companion session on the visit day. A group booked under one email and phone number moves together.

---

## 1. The problem we solve

- Visitors arrive without a plan. The GEM is huge, and the most famous rooms (Tutankhamun) get crowded at peak hours.
- Booking is only a transaction today. Nothing in it prepares the visit itself.
- Visitors mostly use their phones in the museum, so the companion has to work best on a phone.

## 2. User journey

### Booking (`/`)
| Step | What happens |
|---|---|
| **Ticket type** | Admission, Guided tour (admission + group tour in Arabic or English), or Experience only (Eternal Sun, Mixed Reality Hall). Shown as photo cards. |
| **Tickets & date** | Visitor category (Egyptian / Foreign incl. Arab nationals / Expat) with real GEM prices, ticket counts (adult, child, student, senior, under 6, disability), date and entry slot. Add-ons appear as photo cards with descriptions. Terms & Conditions must be accepted before booking. |
| **Your details** | Name, email (verified with a code), mobile, nationality and how long they will stay. The form can be **filled by voice**. |
| **Your guide** | 5 short questions, two answers each. The answers pick a sarcophagus (gold, limestone, black, green). A **3D standing sarcophagus** opens and the matching 3D guide (Tutankhamun or Nefertari) walks out and waves. |
| **Review & pay** | The tour plan is drawn **on the museum map**, floor by floor. The visitor picks Recommended, Shorter or Slower & Quieter, then pays. The confirmation screen shows the plan on the map again. |

### On-site companion (`/visit`)
- Reads the booking saved on the device. Without a booking it shows a demo family of three.
- Progress bar (rooms seen, current time, estimated finish) and the points earned with the guide.
- **Interactive map** with three floors (GEM Complex, Main Building, Galleries): numbered route pins, crowd colour per room, a route line that respects walls, and the Keys of Life.
- **Next stop card** with the walking time, any queue and the time to spend there. The visitor taps "I'm done here, what's next".
- **Live re-planning buttons:** I'm tired, 30 min left, Crowd surge (demo), Step-free route, In time order, Restart.
- **3D guide companion** in the corner. It talks and gives turn-by-turn directions to the next room, and it celebrates when points are earned.

---

## 3. Key features

### 3.1 Personal guide quiz → plan weights
The team's 5 questions:
1. Expensive art **or** everyday people?
2. Quickly through everything **or** stop at one place?
3. In timeline order **or** by what interests me?
4. Treasures **or** stories?
5. Rise and fall of a royal family **or** their beliefs?

Each answer votes for a sarcophagus. The sarcophagus picks the guide, and the answers also become interest weights (luxury, treasure, daily life, story, dynasty, belief) that the planner uses to rank rooms.

### 3.2 Visit planner (crowd-aware)
A TypeScript port of the team's journey-planner notebook, plus the scheduler rule.
- **Data source:** the team's `gem_zones_info.csv` gives the 22 zones with capacity, typical dwell time, popularity, content and story keys. The walking graph and timeline order come from the notebook.
- **Slow pace:** greedy by interest per minute (walk + queue + dwell) within the time budget.
- **Fast pace:** the building in physical order with short looks, and full stops at the two best rooms.
- **Timeline order:** re-sorts the chosen rooms chronologically.
- **Food break** after 90 minutes (75 with children) on long visits.
- **Step-free:** walking time ×1.6 and dwell time ×1.2, with routes via ramps and lifts.
- **Crowd-aware:** load is forecast for the minute the visitor would arrive. Busy rooms drop in rank, and crowded rooms (85% or more) get a queue of up to 20 minutes.
- **Must-see rule:** a must-see (Tutankhamun's golden mask) is **moved to a quieter time, never dropped**.
- Crowd levels: Calm < 60%, Busy 60–85%, Crowded ≥ 85%.

> The crowd forecast is currently simulated: arrivals peak around 11:30 and lunch peaks at the cafés. It stands in for live camera or sensor counts from GEM.

### 3.3 The museum map
- Every floor is redrawn from the official GEM brochures:
  - **GEM Complex:** gardens, boats and the entrance.
  - **Main Building:** atrium, Grand Staircase, Children's Museum, shops and cafés numbered as in the brochure.
  - **Galleries:** the 12 main galleries, plus the Tutankhamun galleries to the left, entered from gallery 07 and exiting back toward 08–09.
- **Wall-aware routes:** each floor is a walkable grid made of rooms, doorways and corridors. Waypoints are joined with A* pathfinding and then straightened, so the line never passes through a wall.
- **Guiding light:** a glowing golden light slowly draws the visitor's own route (5–10 seconds), scattering sparks as it goes. Each numbered stop pops in when the light reaches it. It plays once and fades out at the end, and it fades out and back in where the route leaves the map.
- Symbols for toilets, lifts, ramps, seating, tactile points, cafés, shops and more, with a map key.
- Tap a room to see its description, its crowd level and when it appears in the plan.

### 3.4 Phone-first map
- **Zoom:** pinch, double-tap, or the + / − buttons, up to 5×. Drag with one finger to pan once zoomed. A drag never opens a room by accident.
- Before zooming, one finger scrolls the page normally.
- On phones the action buttons sit **directly under the map**, and the map key moves to a collapsed "Map key" section at the bottom. Desktop keeps the key beside the map.
- Floor tabs are one row you swipe sideways.

### 3.5 Keys of Life (gamification and reflection)
Four ankh keys, each in a story room on the galleries map:

| Room | King | Key | Reflection question |
|---|---|---|---|
| G07 | Hatshepsut | Malachite | Do you ever feel you have not really earned your place? (imposter syndrome) |
| G08 | Akhenaten | Lapis & white | Black and white thinker, or the grey area? |
| G09 | Ramesses II | Carnelian | Do you fear being forgotten? |
| T02 | Tutankhamun | Lapis & turquoise | Do you work hard to be seen a certain way? (overcompensating) |

- Each visit unlocks **2 keys** on the visitor's path. They glow softly "like a level not yet unlocked". The other 2 are greyed out and open on a later visit, which gives visitors a reason to come back.
- Tapping a key shows its question and invites the visitor to explore the answer in the room. No answer is given.

### 3.6 Points
| Event | Points |
|---|---|
| Room seen | 10 |
| Key of Life found | 20 |
| Must-see found | 30 |
| Lunch or rest taken | 5 |

### 3.7 Booking for AI agents and by voice
- **AI-agent booking:** `/llms.txt` explains how an AI assistant can prefill a booking link (`/?agent=…&kind=…&category=…&date=…&adult=…`). Terms are never pre-accepted, and tickets always go to the visitor's own email and phone.
- **Voice fill:** the visitor speaks their details. Speech is transcribed by **Groq Whisper**, then **Gemini 2.5 Flash** extracts the booking fields into the form.

### 3.8 3D guides
- Two 3D guides only: **Tutankhamun** and **Nefertari**. They are Meshy models with idle, wave, walk, run and victory-cheer animations.
- A standing sarcophagus reveal: the lid swings open, then the guide walks out and waves. The animation starts only after every model has loaded, and all animation changes crossfade smoothly.
- Devices without 3D support show the guide's initial instead.

---

## 4. Ticket rules and prices (from tickets.gem.eg, Nov 2026)
| Category | Adult | Reduced (child / student) |
|---|---|---|
| Foreign (incl. Arab nationals) | 1,830 EGP | 920 EGP |
| Expat (residency proof) | 920 EGP | 460 EGP |
| Egyptian | 220 EGP | 110 EGP (senior 110) |

The guided-tour supplement is illustrative. Tickets are non-refundable, non-transferable and valid for one date and entry window.
Opening hours: Sun, Mon, Tue, Thu, Fri 9:00–18:00; Wed and Sat 9:00–21:00. Last entry is one hour before closing.

---

## 5. Technical architecture

| Layer | Technology |
|---|---|
| Web app | React + Vite + TypeScript, Tailwind CSS, Framer Motion, wouter routing |
| 3D | three.js / React Three Fiber, GLB models in `public/models` |
| Storage | Browser localStorage (booking and visit state; no account needed for the prototype) |
| API server | Express 5 (`/api/voice-fill`) |
| AI | Groq Whisper (speech-to-text), Gemini 2.5 Flash via Replit AI Integrations (field extraction) |

### Code map (`artifacts/gem-companion/src`)
| Area | Files |
|---|---|
| Booking steps | `pages/Home.tsx`, `pages/steps/StepType.tsx`, `Step1–4.tsx` |
| Ticket data & prices | `lib/booking.ts`, `data/terms.ts` |
| Quiz & guides | `data/quiz.ts`, `data/guides.ts`, `components/three/*`, `components/MysteryTombStage.tsx` |
| Planner | `lib/journey.ts` (on-site route), `data/planner.ts` (booking plan variants) |
| Zone data | `data/gem_zones_info.csv` (source of truth), `data/gemMap.ts` (geometry, walking graph, doors) |
| Map | `components/visit/GemMap.tsx`, `ZoomPan.tsx`, `mapSymbols.tsx`, `PlanOnMap.tsx`, `lib/mapRoute.ts` (A* wall-aware routes) |
| Companion | `pages/Visit.tsx`, `components/visit/Companion.tsx`, `lib/directions.ts` (directions and points) |
| Keys of Life | `data/keys.ts`, `components/visit/KeyQuestion.tsx`, `public/keys/*.webp` |
| Voice fill | `components/VoiceFill.tsx`, `lib/voiceFill.ts`, `artifacts/api-server/src/routes/voiceFill.ts` |
| Agent booking | `public/llms.txt` (URL prefill) |

---

## 6. Demo media (in `generated-artifacts/`)
- `gem-companion-demo.mp4`: full walkthrough of the app (about 3 minutes, 2× speed).
- `gem-route-animation.mp4`: the route drawing across the galleries map, with the Keys of Life rising.
- `tut-victory-cheer.gif` / `.webm` / `.mov`: Tutankhamun's victory cheer on a transparent background.

---

## 7. Assumptions and what's next
**Current assumptions (labelled in the app):**
- The crowd forecast is simulated. Walking times, Tutankhamun room capacities and some zone areas are team estimates.
- Payment and email verification are prototype flows.

**Next steps:**
- Connect live GEM sensor or camera counts to the crowd model.
- Add the full room story texts behind the Keys of Life (waiting on the team).
- Add an Arabic version of the companion, plus more guides beyond the two current ones.
- Add real accounts so the Keys of Life carry over between visits.
