-- Turnstile settings columns are applied lazily by the Worker in ensureSchema().
-- SQLite has no ADD COLUMN IF NOT EXISTS, so this migration stays a no-op
-- to avoid duplicate-column failures after a lazy schema upgrade.
SELECT 1;
