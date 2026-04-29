-- ===========================================================
-- Patch: grant table privileges to service_role.
-- Needed because "Automatically expose new tables and functions"
-- was disabled at project creation.
-- Paste this into the SQL Editor and Run.
-- (Already merged into 001/002 for fresh installs.)
-- ===========================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON stations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON submissions TO service_role;
GRANT SELECT ON current_prices TO service_role;
