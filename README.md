# Kütusehind.ee

Mobile-first, PWA-ready web app for comparing fuel prices (95 + Diesel) at
Tallinn gas stations. Crowd-confirmed prices with admin override and a Google
Maps view.

## Stack

- **Frontend + Backend**: Next.js 16 (App Router, TypeScript, Tailwind v4)
- **Database**: Supabase (Postgres)
- **Map**: Leaflet + OpenStreetMap tiles (free, no API key)
- **Email**: Resend (contact form)
- **Station enrichment**: Google Places API (one-time canonical name/address/place_id sync)

## Setup

### 1. Install dependencies

```bash
pnpm install
```

### 2. Environment

Copy `.env.example` → `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

RESEND_API_KEY=re_...
CONTACT_EMAIL_TO=you@example.com
CONTACT_EMAIL_FROM=Kütusehind.ee <onboarding@resend.dev>

ADMIN_USERNAME=admin
ADMIN_PASSWORD=<random-strong-string>
ADMIN_SESSION_SECRET=<openssl rand -hex 32>

GOOGLE_PLACES_API_KEY=AIza... # only needed for verify/refine scripts
```

### 3. Apply database migrations

In Supabase → SQL Editor, paste and run each file in order:

1. `supabase/migrations/001_schema.sql` — tables, enums, indexes, RLS
2. `supabase/migrations/002_price_logic.sql` — `current_prices` view
3. `supabase/migrations/003_grants_patch.sql` — service-role grants
4. `supabase/migrations/005_admin_prices.sql` — admin override table
5. `supabase/migrations/006_google_place_id.sql` — Google place_id column
6. `supabase/migrations/007_distinct_clients.sql` — DISTINCT-client counting

(`004_feedback.sql` was deprecated — contact form now goes through Resend.)

### 4. Seed + enrich stations

```bash
pnpm seed                  # OSM Overpass → ~130 Tallinn stations
pnpm verify-stations       # Google Places Nearby Search verification
pnpm apply-place-fixes     # Apply canonical Google name/address/place_id
pnpm refine-place-data     # Revert any over-aggressive matches
pnpm deep-verify           # Text Search fallback for stations without place_id
pnpm find-missing-stations # Sweep Tallinn for any stations OSM missed
```

(See each script for what it does — they're meant to run once during initial
setup, not on every deploy.)

### 5. Generate PWA icons

```bash
pnpm exec tsx scripts/generate-pwa-icons.ts
```

Reads `public/logo.png` and emits `icon-192.png`, `icon-512.png`,
`icon-maskable-512.png`, `apple-touch-icon.png`.

### 6. Run

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) (or 3001 if 3000 is busy).

## Routes

```
/                public — home with cheapest card + searchable list
/kaart           public — full Leaflet map of all stations
/kontakt         public — contact form (Resend)
/admin/login     admin login
/admin/stations  admin — list + edit stations / set price overrides
```

## Price logic

The public price for each `(station, fuel)` is computed by the
`current_prices` view with this precedence:

1. **Crowd consensus** — most frequent price submitted in the last 6 hours
   by ≥ 2 distinct browsers (`COUNT(DISTINCT client_id)`).
2. **Admin override** — if no consensus, fall back to the admin price set in
   `/admin/stations/[id]`.
3. **First-fill** — if no admin override, the first single submission in the
   6-hour window is shown so empty stations don't sit blank.

The crowd can always overrule an admin override — two distinct users
agreeing on a different price within 6h beats the admin.

## PWA

- `public/manifest.webmanifest` + icons let users add the app to home screen
- `public/sw.js` caches the app shell + map tiles for offline-light browsing
- Registered via `components/ServiceWorkerRegister.tsx`, only in production
  builds (avoids dev cache headaches)

## Map

Leaflet + raw OpenStreetMap tiles — no API key, no quota, just OSM
attribution in the corner. Markers cluster when zoomed out, brand-coloured
icons make stations identifiable at a glance, and a green ring highlights
the cheapest 95 within 5 km of the user when GPS is granted.

## GPS

`LocationProvider` wraps the public layout and exposes
`{ status, lat, lng, request() }` to descendants. The "Luba asukoht" button
on home/kaart triggers the browser permission. Decisions are cached in
localStorage so subsequent visits skip the prompt.

When location is granted:
- Cheapest card filters to a 5 km radius (falls back to city-wide if empty)
- Station list sorts by distance and shows a "X km" pill on each card
- Map centers on the user with a blue dot

## Deployment (Vercel)

1. Push to GitHub
2. Import the repo in Vercel
3. Add all `.env.local` keys to Vercel project settings (mark
   `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `ADMIN_PASSWORD`,
   `ADMIN_SESSION_SECRET`, and `GOOGLE_PLACES_API_KEY` as **secret**)
4. Deploy
