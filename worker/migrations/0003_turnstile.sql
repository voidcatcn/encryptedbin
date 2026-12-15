-- The Worker adds settings.turnstile_enabled lazily in ensureSchema().
-- SQLite has no ADD COLUMN IF NOT EXISTS, so this migration stays a no-op
-- to avoid duplicate-column failures after a lazy schema upgrade.
SELECT 1;
