-- ===========================================================
-- Fuel Price App — schema (Milestone 1)
-- Paste this entire file into Supabase → SQL Editor → Run.
-- ===========================================================

-- Enums --------------------------------------------------------
CREATE TYPE fuel_type AS ENUM ('petrol_95', 'diesel');
CREATE TYPE submission_kind AS ENUM ('confirm', 'update');

-- Stations -----------------------------------------------------
CREATE TABLE stations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  osm_id      bigint UNIQUE,
  name        text NOT NULL,
  brand       text,
  address     text,
  lat         double precision NOT NULL,
  lng         double precision NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX stations_lat_lng_idx ON stations (lat, lng);

-- Submissions --------------------------------------------------
-- Every confirm or update is one row. The current_prices view
-- (see 002_price_logic.sql) derives the "official" price from
-- the recent submissions.
CREATE TABLE submissions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id  uuid NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  fuel_type   fuel_type NOT NULL,
  price       numeric(5,3) NOT NULL CHECK (price > 0 AND price < 10),
  kind        submission_kind NOT NULL,
  client_id   text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX submissions_station_fuel_created_idx
  ON submissions (station_id, fuel_type, created_at DESC);

-- RLS ----------------------------------------------------------
-- Stations are public-read. Submissions are written/read only
-- through the API (service-role key bypasses RLS automatically).
ALTER TABLE stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY stations_public_read ON stations
  FOR SELECT TO anon, authenticated USING (true);

-- Anon can read stations directly (no submissions ever).
GRANT SELECT ON stations TO anon, authenticated;

-- Service role (used by our Next.js API routes) needs full access.
-- Required because "Automatically expose new tables and functions" is OFF.
GRANT SELECT, INSERT, UPDATE, DELETE ON stations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON submissions TO service_role;
