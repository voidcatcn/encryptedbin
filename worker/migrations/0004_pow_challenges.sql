-- Proof-of-work challenges for the versioned HTTP API.
-- Uses idempotent DDL so the migration is safe after lazy Worker schema upgrade.
CREATE TABLE IF NOT EXISTS pow_challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL,
  difficulty INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pow_challenges_expiry ON pow_challenges(expires_at);
