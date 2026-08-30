# Top 5 — Movie Draft App

Draft your all-time top 5 movies with up to 5 friends. Real-time, code-based sessions, bounce-back (snake) draft order, one pick per genre category.

## Stack
- Next.js 14 (App Router) + TypeScript + Tailwind
- Supabase (Postgres + Realtime) — database already set up with `schema.sql` and `seed_movies.sql` (in `/supabase`)

## Local setup
1. `npm install`
2. Copy `.env.local.example` to `.env.local` and fill in your Supabase URL + anon key (Settings → API in Supabase dashboard)
3. In the Supabase SQL editor, run `supabase/schema.sql` then `supabase/seed_movies.sql`
4. `npm run dev` — open http://localhost:3000

## Deploying to Vercel
1. Push this repo to GitHub
2. Import the repo in Vercel (set the project root to `movie-draft-app/` if deploying from this monorepo)
3. In Vercel project settings → Environment Variables, add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Deploy

## How it works
- **Create/Join**: host creates a session and gets a 6-character code; up to 4 more players join with that code (5 max).
- **Lobby**: host can reorder players (drag via up/down arrows), then starts the draft.
- **Draft**: bounce-back order — e.g. with players A,B,C: pick order is A,B,C,C,B,A,A,B,C... (last picker in a round picks again before the order reverses).
- **Top 5 slots**: one pick each from 🎭 Drama, 💥 Action & Adventure, 🕵️ Crime & Thriller, 🚀 Sci-Fi & Fantasy, 😂 Comedy (5 total).
- **Movie pool**: shared across the session — once picked, a movie is gone for everyone.
- Realtime sync is via Supabase's Postgres change subscriptions, so every player's screen updates live as picks happen.

## The movie database
`supabase/seed_movies.sql` seeds 150 movies (30 per category), curated from IMDb's top-rated films — spanning `The Shawshank Redemption` and `The Godfather` down through well-loved genre picks like `John Wick` and `Legally Blonde`. Each row carries:

| Field | What it is |
|---|---|
| `title`, `year`, `director` | Basics |
| `category` | Which of the 5 draft slots it fills (`DRAMA`, `ACTION`, `CRIME`, `SCIFI`, `COMEDY`) — assigned to a movie's dominant genre so every title has exactly one home |
| `genres` | Full genre list as IMDb tags it (e.g. `{Crime,Drama}`) |
| `imdb_rating` | IMDb rating out of 10 |
| `runtime_minutes` | Runtime |
| `votes_k` | Approximate IMDb vote count, in thousands — a rough popularity signal |
| `rank_in_category` | Rank by rating within its category (1 = highest-rated) |

Ratings and vote counts are a curated, first-draft snapshot (IMDb numbers drift over time) — good enough to draft with, but tweak directly in the `movies` table in Supabase anytime, or swap in a full IMDb Top 1000 export for a deeper pool.

## Known limitations / next steps
- The movie pool is a curated subset of the real IMDb Top 1000, not the full list — swap in a bigger CSV export any time.
- Genre categories are single-assignment (each movie fills one slot) — a film like *The Departed* is filed under Crime even though it's also a Drama.
- No pick timer or disconnect/auto-skip logic yet.
- Sessions don't currently expire/clean up automatically.
