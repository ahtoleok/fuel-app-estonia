-- ===========================================================
-- Fuel Price App — admin price overrides (Milestone 2.5)
-- A separate table that admins write to. The frontend merges
-- admin overrides into current_prices with this precedence:
--
--   1. Crowd consensus (>=2 matching submissions in last 6h)
--   2. Admin override (this table)
--   3. Single first-fill submission
--
-- So admins set the baseline, but the crowd can collectively
-- overrule them with 2+ matching confirmations.
--
-- Paste this into Supabase → SQL Editor → Run.
-- ===========================================================

CREATE TABLE admin_prices (
  station_id uuid NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  fuel_type  fuel_type NOT NULL,
  price      numeric(5,3) NOT NULL CHECK (price > 0 AND price < 10),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (station_id, fuel_type)
);

ALTER TABLE admin_prices ENABLE ROW LEVEL SECURITY;

-- Server-only access via service role. The /admin routes use the
-- service-role client which bypasses RLS automatically.
GRANT SELECT, INSERT, UPDATE, DELETE ON admin_prices TO service_role;
