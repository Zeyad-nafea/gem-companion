# GEM Companion

**Your GEM, Your Way.** A GEM Hackathon prototype for the Grand Egyptian Museum.

**Live demo:** https://gem-ticket-mysteries.replit.app

GEM Companion turns ticket booking into the first chapter of the visit. While booking, the visitor answers five quick questions. A 3D sarcophagus opens, and a pharaoh guide (Tutankhamun or Nefertari) walks out. The guide then plans a personal, crowd-aware route on the museum map. On the visit day, the same guide walks the route with the visitor and re-plans it live.

> Hackathon prototype. This is not the official GEM ticketing site, and payment is a test demo.

---

## The problem

GEM is immense: 12 main galleries, the Tutankhamun galleries, gardens, immersive shows, cafés and shops. Visitors arrive without a plan, the must-see rooms get crowded at peak hours, and today's booking ends at payment without preparing the visit.

The challenge asks: *"Given who I am, what I am interested in, and the time I have, what is the best journey for me at GEM?"* (full brief in [`docs/hackathon-problem-statement.md`](docs/hackathon-problem-statement.md)).

## What it does

### 1. Booking (`/`)
| Step | What happens |
|---|---|
| Ticket type | Admission, Guided tour, or Immersive experience only |
| Tickets & date | Real GEM prices by nationality, ticket counts, calendar and entry windows, add-ons (Eternal Sun, Mixed Reality Hall, audio guide, Discovery Challenge, Children's Museum) and a live total |
| Your details | Contact details, stay length (2 h / half day / full day), accessibility (wheelchair, seating breaks, stroller) and group. **Can be filled by voice** in English or Arabic |
| Your guide | Five would-you-rather questions open a 3D sarcophagus; the matching 3D guide walks out and waves |
| Review & pay | The personal plan is drawn on the museum map, floor by floor, in three versions: Recommended, Shorter, Slower & Quieter |

### 2. On-site companion (`/visit`)
- Interactive museum map traced from the GEM brochures, with three floors, pinch and double-tap zoom, and wall-aware routes.
- A **guiding light** draws the visitor's route, and each stop pops in as the light reaches it.
- Next-stop card with walking time, queue and time to spend there.
- Live re-planning: *I'm tired*, *30 min left*, *Crowd surge*, *Step-free route*, *In time order*.
- A 3D guide in the corner gives turn-by-turn directions and celebrates points.
- **Keys of Life**: four ankh keys, each with a reflection question about the visitor. Two open per visit, and the other two wait for the next visit.

### 3. Booking by AI agents
[`/llms.txt`](artifacts/gem-companion/public/llms.txt) explains how an AI assistant can prefill a booking link. Terms are never pre-accepted.

The full solution write-up is in [`GEM_COMPANION_SOLUTION.md`](GEM_COMPANION_SOLUTION.md).

---

## Tech stack

| Layer | Technology |
|---|---|
| Web app | React, Vite, TypeScript, Tailwind CSS, Framer Motion, wouter |
| 3D | three.js and React Three Fiber; GLB models made in Meshy (`artifacts/gem-companion/public/models`) |
| Planner | Crowd-aware journey planner in TypeScript, ported from the team's notebook; zone data in `gem_zones_info.csv` |
| Map routes | A* pathfinding on a walkable grid per floor, so routes never cross walls |
| Storage | Browser localStorage (no accounts in the prototype) |
| API server | Express 5, one endpoint: `POST /api/voice-fill` |
| AI | Groq Whisper (speech to text) and Gemini 2.5 Flash (fills the booking fields) |
| Monorepo | pnpm workspaces, Node.js 24 |

## Project structure

```
artifacts/
  gem-companion/        The web app (booking + on-site companion)
    src/pages/          Home (booking steps) and Visit (companion)
    src/components/     Booking UI, 3D scenes, map, guiding light, companion
    src/data/           Zone CSV, map geometry, quiz, guides, Keys of Life
    src/lib/            Booking rules and prices, planner, map routes, directions
    public/             3D models, brand images, key images, llms.txt
  api-server/           Express server for voice booking
  mockup-sandbox/       Design preview sandbox (not needed to run the app)
lib/                    Shared workspace packages
docs/                   Hackathon problem statement
GEM_COMPANION_SOLUTION.md   Full solution overview
```

---

## Run it locally

Requirements: **Node.js 24** and **pnpm 10** (`npm install -g pnpm`).

```bash
pnpm install

# Terminal 1: API server (only needed for voice booking)
PORT=8080 pnpm --filter @workspace/api-server run dev

# Terminal 2: web app
PORT=5173 BASE_PATH=/ API_PORT=8080 pnpm --filter @workspace/gem-companion run dev
```

Open http://localhost:5173 for booking and http://localhost:5173/visit for the companion.

Everything except voice booking runs without any keys. For voice booking, copy `.env.example` and set the keys in the terminal that runs the API server. Voice booking is set up for Replit's AI Integrations proxy for Gemini. Outside Replit it needs your own Gemini key, and you may need to adjust the Gemini client in `artifacts/api-server/src/routes/voiceFill.ts`.

Production build of the web app:

```bash
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/gem-companion run build
# output: artifacts/gem-companion/dist/public (static files)
```

## Assumptions in the prototype

- The crowd forecast is simulated (arrivals peak around 11:30, lunch peaks at the cafés). It stands in for live GEM camera or sensor counts.
- Walking times, Tutankhamun room capacities and some zone areas are team estimates.
- Payment and email verification are demo flows.

## Next steps

- Connect live crowd counts and the official ticketing system.
- Add the full room stories behind the Keys of Life.
- Add an Arabic companion and more guides.
- Add accounts so Keys of Life carry over between visits.

---

## What we built during the hackathon

1. **Booking flow in the tickets.gem.eg style:** ticket types, real prices by nationality, calendar and time slots, add-ons as photo cards, and Terms & Conditions.
2. **Personal guide quiz:** five would-you-rather questions that choose the guide and set interest weights for the planner.
3. **3D reveal:** a standing sarcophagus opens and the Tutankhamun or Nefertari model walks out and waves (Meshy models with idle, wave, walk and cheer animations).
4. **Crowd-aware planner:** the team's notebook ported to TypeScript. It handles time budget, pace, timeline order, food breaks, step-free routes, and must-sees moved to calmer times instead of dropped.
5. **Museum map:** three floors traced from the GEM brochures, with wall-aware A* routes, crowd colours, map symbols and the plan drawn floor by floor.
6. **On-site companion:** next-stop card, live re-planning buttons, points, and a 3D guide giving directions.
7. **Keys of Life:** four reflection keys, two per visit, as a reason to come back.
8. **Voice booking:** speak once in English or Arabic, and Groq Whisper and Gemini fill the form.
9. **AI-agent booking** through `llms.txt` and URL prefill.
10. **Phone-first polish:** pinch, double-tap and button zoom on the map, collapsed map key, and swipeable floor tabs.
11. **Guiding light:** a glowing light draws the route and reveals each stop.
12. **Published** on Replit and checked on phone screens.

## Team

GEM Hackathon 2026, Fourth Edition: *Your GEM, Your Way*.
