# Mindrop Web — Next.js rebuild of `second-mind`

Web port of the React Native (Expo) app, built per `NEXTJS_MIGRATION.md` in the
original repo. Next.js 16 (App Router) · Tailwind v4 · Framer Motion · Supabase
(`@supabase/ssr`) · Groq + Gemini server-side.

Mindrop accepts free-form drops for expenses, ideas, reading, travel, health,
media, shopping, and daily journal reflections. AI classifies and tags each
drop, while `occurred_at` keeps when something happened separate from when it
was saved.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
```

Env (`.env.local`, keys migrated from the RN app):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
GROQ_API_KEY=...      # server-only now (was client-exposed in RN)
GEMINI_API_KEY=...    # server-only, embeddings
TAVILY_API_KEY=...    # server-only, travel research
```

## Database

Run the SQL files in `supabase/migrations/` in numeric order. Migration `0004`
adds the India-aware occurrence date used by journals, feeds, insights, and
time-filtered search. Existing entries are backfilled from their original log
timestamp.

## Map to the RN app

| RN | Web |
|---|---|
| `app/(tabs)/index` | `app/(app)/home` |
| `app/(tabs)/search` | `app/(app)/search` |
| `app/(tabs)/insights` | `app/(app)/insights` |
| `CustomTabBar` | `components/tab-dock.tsx` (Framer Motion) |
| EntryPopup / CategoryPopup sheets | Vaul drawers (`entry-sheet`, `category-picker`) |
| DeviceEventEmitter | route-based state + server actions + router.refresh() |
| lib/classifier, queryParser, hybridSearch, ai, useDigest | `lib/ai/*` (server-only) — prompts kept byte-identical |

Auth gate lives in `proxy.ts` (Next 16 renamed middleware→proxy): onboarding →
login → setup → app, mirroring the RN `_layout.tsx` state machine. Onboarding
completion is stored in an `onboarding_complete` cookie; session via Supabase
cookies.

## Notes

- All AI calls (Groq/Gemini) run on the server via server actions
  (`actions/`) — no API keys ship to the browser.
- Optimistic "Categorising your thought..." placeholder from the RN capture is
  replaced by a toast + `router.refresh()` for simplicity.
- Categories and entities are fully browsable, and entries can be edited or
  deleted.

## AI trip planner

Apply `0009_trip_planner.sql` after the trip and contacts migrations. Trips can
then store an itinerary and planning preferences atomically. On Trips, choose
**Plan with AI**, review/edit the researched itinerary, then **Save as trip**.
Existing trips have a separate **Plan this trip / Edit itinerary** action;
saving an itinerary there does not change recorded expenses, trip dates or budget.

Research uses Tavily Search; itinerary generation and revisions use the existing
Groq `openai/gpt-oss-20b` model. Add `TAVILY_API_KEY` to `.env.local` and your
hosting environment. The planner no longer uses Gemini or Google grounding;
Gemini remains used elsewhere for embeddings.

Each uncached research request makes one `basic` search (`auto_parameters: false`,
six results, `include_usage: true`). Research is cached for 24 hours per user
and query before model generation, so failed model attempts can reuse it.
Identical searches in flight are coalesced within a running server instance.
Tavily-reported credit usage is logged on actual search calls. Search snippets and AI output are bounded to reduce token usage.
Revisions reuse stored Tavily research for up to 24 hours when the destination,
origin, dates, duration and transport are unchanged. Users can explicitly refresh
research when a revision introduces new places or travel facts. Original research
timestamps are preserved on reuse. Manual edits do not call either provider.

Tavily and Groq have separate free quotas, shared across your application users.
Stay on their free plans and leave paid overage disabled to avoid usage charges;
this code does not change provider billing settings or activate paid fallbacks.
Missing credentials or exhausted search quotas return a retryable error; source
URLs are stored with the plan. No bookings are made and costs remain estimates.
