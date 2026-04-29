-- ===========================================================
-- Fuel Price App — price logic (Milestone 1)
-- Paste this entire file into Supabase → SQL Editor → Run AFTER
-- 001_schema.sql.
-- ===========================================================

-- current_prices: the "official" price per station + fuel.
-- Selection priority (lowest tier wins) per (station, fuel):
--   1. Fresh crowd consensus  — >=2 distinct users in last 6 hours
--   2. Historical consensus   — >=2 distinct users at any time (any age)
--   3. Single first-fill      — only one user has ever submitted
--
-- Stale prices stay visible (with their original timestamp) so low-traffic
-- stations don't blank out between consensus refreshes. The is_recent_consensus
-- flag lets the merge layer (lib/priceMerge.ts) prefer recent crowd data over
-- admin overrides while letting admin overrides correct stale crowd data.
CREATE OR REPLACE VIEW current_prices AS
WITH grouped AS (
  SELECT
    station_id,
    fuel_type,
    price,
    COUNT(DISTINCT COALESCE(client_id, id::text))                AS total_confirmations,
    COUNT(DISTINCT COALESCE(client_id, id::text)) FILTER (
      WHERE created_at >= now() - interval '6 hours'
    )                                                            AS recent_confirmations,
    MIN(created_at)                                              AS first_seen,
    MAX(created_at)                                              AS last_updated
  FROM submissions
  GROUP BY station_id, fuel_type, price
),
ranked AS (
  SELECT
    station_id,
    fuel_type,
    price,
    total_confirmations               AS confirmation_count,
    last_updated,
    (recent_confirmations >= 2)       AS is_recent_consensus,
    ROW_NUMBER() OVER (
      PARTITION BY station_id, fuel_type
      ORDER BY
        CASE
          WHEN recent_confirmations >= 2 THEN 1
          WHEN total_confirmations  >= 2 THEN 2
          ELSE 3
        END ASC,
        CASE
          WHEN total_confirmations >= 2
               THEN -EXTRACT(EPOCH FROM last_updated)
          ELSE  EXTRACT(EPOCH FROM first_seen)
        END ASC,
        total_confirmations DESC
    ) AS rn
  FROM grouped
)
SELECT
  station_id,
  fuel_type,
  price,
  confirmation_count,
  last_updated,
  is_recent_consensus
FROM ranked
WHERE rn = 1;

GRANT SELECT ON current_prices TO anon, authenticated;
GRANT SELECT ON current_prices TO service_role;
