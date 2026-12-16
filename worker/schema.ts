import { OWASP_CRYPTO_DEFAULTS } from '../shared/crypto'

const settingsSeed = JSON.stringify(OWASP_CRYPTO_DEFAULTS).replaceAll("'", "''")

export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS system_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    force_password_change INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at)`,
  `CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    registration_enabled INTEGER NOT NULL DEFAULT 0,
    guest_paste_enabled INTEGER NOT NULL DEFAULT 0,
    passwordless_paste_enabled INTEGER NOT NULL DEFAULT 1,
    turnstile_enabled INTEGER NOT NULL DEFAULT 1,
    turnstile_site_key TEXT NOT NULL DEFAULT '',
    turnstile_secret_key TEXT NOT NULL DEFAULT '',
    default_algorithm TEXT NOT NULL DEFAULT 'argon2id',
    crypto_defaults TEXT NOT NULL,
    max_paste_bytes INTEGER NOT NULL DEFAULT 262144,
    paste_ttl_hours INTEGER NOT NULL DEFAULT 168,
    updated_at INTEGER NOT NULL
  )`,
  `INSERT OR IGNORE INTO settings (
    id, registration_enabled, guest_paste_enabled, passwordless_paste_enabled,
    default_algorithm, crypto_defaults, max_paste_bytes, paste_ttl_hours, updated_at
  ) VALUES (1, 0, 0, 1, 'argon2id', '${settingsSeed}', 262144, 168, strftime('%s','now') * 1000)`,
  `CREATE TABLE IF NOT EXISTS pastes (
    id TEXT PRIMARY KEY,
    ciphertext TEXT NOT NULL,
    content_iv TEXT NOT NULL,
    has_password INTEGER NOT NULL DEFAULT 0,
    wrapped_key TEXT,
    wrap_iv TEXT,
    password_salt TEXT,
    password_algorithm TEXT,
    password_kdf_params TEXT,
    encrypted_size INTEGER NOT NULL,
    owner_id TEXT,
    delete_token_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE SET NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pastes_expiry ON pastes(expires_at)`,
  `CREATE INDEX IF NOT EXISTS idx_pastes_owner ON pastes(owner_id)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    bucket_key TEXT PRIMARY KEY,
    window_start INTEGER NOT NULL,
    attempts INTEGER NOT NULL,
    blocked_until INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(window_start)`,
  `CREATE TABLE IF NOT EXISTS pow_challenges (
    id TEXT PRIMARY KEY,
    challenge TEXT NOT NULL,
    difficulty INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pow_challenges_expiry ON pow_challenges(expires_at)`,
]

export async function ensureSchema(db: D1Database): Promise<void> {
  await db.batch(SCHEMA_STATEMENTS.map(statement => db.prepare(statement)))

  const columns = await db.prepare('PRAGMA table_info(settings)').all<{ name: string }>()
  const names = new Set((columns.results ?? []).map(column => column.name))
  if (!names.has('turnstile_enabled')) {
    await db.prepare('ALTER TABLE settings ADD COLUMN turnstile_enabled INTEGER NOT NULL DEFAULT 1').run()
  }
  if (!names.has('turnstile_site_key')) {
    await db.prepare(`ALTER TABLE settings ADD COLUMN turnstile_site_key TEXT NOT NULL DEFAULT ''`).run()
  }
  if (!names.has('turnstile_secret_key')) {
    await db.prepare(`ALTER TABLE settings ADD COLUMN turnstile_secret_key TEXT NOT NULL DEFAULT ''`).run()
  }
}
export function getSchemaSql(): string {
  return `${SCHEMA_STATEMENTS.join(';\n')};\n`
}
