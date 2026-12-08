# Sunfox 🦊

A planner that keeps your tasks in check and protects time for your people.
PWA: works on iPhone (Add to Home Screen) and on the Mac in any browser. Data syncs through Supabase.

## What's in v1

- **Today**: week strip, timeline, one blunt line from the fox, quick-add bar with dictation.
- **Quick add** parses one line: `Athlio login bug 2h fri`, `Perron 16:00 3.5h tue`, `dinner with him sat 19:00`, `nap 1h today 13:30`.
  No time given → it goes in the next free slot. People time and me time are **locked**: tasks can never land on them,
  and adding locked time pushes clashing tasks out.
- **Check-in**: Done / Move / Drop per block. Move → next free slot, and the app counts how often something slips.
- **Week**: hours per area, people & me vs weekly targets, "no friend time in N days" with a one-tap Lock it, slipping tasks.
- **Settings**: targets, day start/end, check-in time.

- **Check-in reminder** (push): one ping at your check-in time, in your local time zone, only if blocks are still open.

Not yet: Canvas deadlines feed, Apple Calendar sync.

## Setup

1. **Database**: Supabase → SQL Editor → paste `supabase/schema.sql` → Run.
2. **Auth**: Supabase → Authentication → URL Configuration → set **Site URL** to the Netlify URL.
   (Or turn off "Confirm email" under Authentication → Sign In / Providers → Email, if you don't want the confirm step.)
3. **Run locally**:
   ```sh
   npm install
   npm run dev
   ```
   Supabase values are in `.env.production` (public publishable key only). For local dev, copy it to `.env.local`.
   Without them the app runs in local-only mode (data stays in the browser).
4. **Push reminders**: run `supabase/002_push.sql` in the SQL Editor, then in Netlify → Project configuration →
   Environment variables add (scope: Functions):
   - `SUPABASE_SECRET_KEY`: Supabase → Settings → API Keys → secret key (`sb_secret_…`)
   - `VAPID_PRIVATE_KEY`: the private half of the push key pair (public half is in `src/push.ts`)
   Redeploy. On iPhone, open Sunfox from the home screen → Settings → Turn on reminders.
5. **Deploy**: Netlify builds from this repo with `npm run build`, publishes `dist/`.

## Code map

| File | What it does |
| --- | --- |
| `src/parse.ts` | Quick-add parser (duration, time, day, area keywords) |
| `src/schedule.ts` | Free-slot finder, placement rules, locked-time rule |
| `src/insights.ts` | Fox lines, neglect warnings, check-in timing |
| `src/store.tsx` | State + optimistic saves + sync on focus |
| `src/db.ts` | Supabase repo and local fallback |
| `src/screens/*` | Today, CheckIn, Week, Settings, Auth |
| `supabase/schema.sql` | Tables + row-level security |
| `supabase/002_push.sql` | Push subscriptions + time zone |
| `netlify/functions/checkin-push.mjs` | Every 15 min: sends due check-in reminders |
| `netlify/functions/push-test.mjs` | `/api/push-test`: test push to your devices |
