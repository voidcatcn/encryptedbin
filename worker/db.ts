import { OWASP_CRYPTO_DEFAULTS, validateCryptoParams, type CryptoDefaults, type EncryptionAlgorithm } from '../shared/crypto'
import type { AdminSettings, PublicConfig, UpdateAdminSettingsRequest } from '../shared/types'
import { decodeBase64Url } from './http'

export interface WorkerEnv {
  DB: D1Database
  ASSETS: Fetcher
  BOOTSTRAP_ADMIN_PASSWORD?: string
}

export interface UserRow {
  id: string
  username: string
  role: 'admin' | 'user'
  force_password_change: number
  password_hash: string
  created_at: number
  updated_at: number
}

export interface SettingsRow {
  registration_enabled: number
  guest_paste_enabled: number
  passwordless_paste_enabled: number
  default_algorithm: string
  crypto_defaults: string
  max_paste_bytes: number
  paste_ttl_hours: number
  turnstile_enabled: number
  turnstile_site_key: string
  turnstile_secret_key: string
  updated_at: number
}

const DEFAULT_ADMIN_USERNAME = 'admin'
const DEFAULT_ADMIN_PASSWORD = 'rPHLX*71'
const SESSION_TTL_MS = 12 * 60 * 60 * 1000
const DEFAULT_MAX_PASTE_BYTES = 262_144
const DEFAULT_PASTE_TTL_HOURS = 168
const SCHEMA_VERSION = '5'

export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$Ze70EMeh4FCvv1-JL4lSyQ$YakMN7DmrvoIUCbIN5jF5V2J9EPze5MG71XBYqi9ZKc'

let bootstrapPromise: Promise<void> | null = null

export async function ensureBootstrapped(env: WorkerEnv): Promise<void> {
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrap(env).catch((error) => {
      bootstrapPromise = null
      throw error
    })
  }
  await bootstrapPromise
}

async function bootstrap(env: WorkerEnv): Promise<void> {
  const db = env.DB
  const meta = await db
    .prepare('SELECT value FROM system_meta WHERE key = ?')
    .bind('schema_version')
    .first<{ value: string }>()
    .catch(() => null)

  if (meta?.value === SCHEMA_VERSION) {
    return
  }

  const freshDatabase = !meta
  const { ensureSchema } = await import('./schema')
  await ensureSchema(db)

  const now = Date.now()
  const statements: D1PreparedStatement[] = []

  if (freshDatabase) {
    const bootstrapPassword = env.BOOTSTRAP_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD
    if (env.BOOTSTRAP_ADMIN_PASSWORD && validateAccountPassword(env.BOOTSTRAP_ADMIN_PASSWORD)) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD must contain 12–128 characters')
    }

    const passwordHash = await hashPassword(bootstrapPassword)
    const settingsJson = JSON.stringify(OWASP_CRYPTO_DEFAULTS)
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO users
            (id, username, password_hash, role, force_password_change, created_at, updated_at)
           VALUES (?, ?, ?, 'admin', 1, ?, ?)`,
        )
        .bind(crypto.randomUUID(), DEFAULT_ADMIN_USERNAME, passwordHash, now, now),
      db
        .prepare(
          `INSERT OR IGNORE INTO settings
            (id, registration_enabled, guest_paste_enabled, passwordless_paste_enabled,
             default_algorithm, crypto_defaults, max_paste_bytes, paste_ttl_hours, updated_at)
           VALUES (1, 0, 0, 1, 'argon2id', ?, ?, ?, ?)`,
        )
        .bind(settingsJson, DEFAULT_MAX_PASTE_BYTES, DEFAULT_PASTE_TTL_HOURS, now),
    )
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO system_meta (key, value, updated_at) VALUES ('schema_version', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .bind(SCHEMA_VERSION, now),
  )

  await db.batch(statements)
}

export async function hashPassword(password: string): Promise<string> {
  const { argon2idAsync } = await import('@noble/hashes/argon2.js')
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const derived = await argon2idAsync(password, salt, {
    t: 2,
    m: 19_456,
    p: 1,
    dkLen: 32,
    maxmem: 64 * 1024 * 1024,
  })
  return `$argon2id$v=19$m=19456,t=2,p=1$${toBase64Url(salt)}$${toBase64Url(derived)}`
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const match = /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/u.exec(hash)
  if (!match) return false

  const memorySize = Number(match[1])
  const iterations = Number(match[2])
  const parallelism = Number(match[3])
  const salt = decodeBase64Url(match[4])
  const expected = decodeBase64Url(match[5])

  try {
    const { argon2idAsync } = await import('@noble/hashes/argon2.js')
    const actual = await argon2idAsync(password, salt, {
      t: iterations,
      m: memorySize,
      p: parallelism,
      dkLen: expected.byteLength,
      maxmem: 64 * 1024 * 1024,
    })
    return constantTimeEqual(actual, expected)
  } catch {
    return false
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false
  return crypto.subtle.timingSafeEqual(a, b)
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

export function validateUsername(username: string): string | null {
  if (!/^[a-z0-9_]{3,32}$/.test(username)) {
    return 'username_invalid'
  }
  return null
}

export function validateAccountPassword(password: string): string | null {
  if (password.length < 12) return 'password_too_short'
  if (password.length > 128) return 'password_too_long'
  return null
}

export async function getUserByUsername(db: D1Database, username: string): Promise<UserRow | null> {
  return db.prepare('SELECT * FROM users WHERE username = ?').bind(username).first<UserRow>()
}

export async function createSession(db: D1Database, userId: string): Promise<string> {
  const token = randomToken(32)
  const tokenHash = await sha256Hex(token)
  const now = Date.now()
  await db
    .prepare('DELETE FROM sessions WHERE expires_at <= ?')
    .bind(now)
    .run()
  await db
    .prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, userId, now, now + SESSION_TTL_MS)
    .run()
  return token
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  const tokenHash = await sha256Hex(token)
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run()
}

export async function deleteUserSessions(db: D1Database, userId: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run()
}

export async function getSessionUser(request: Request, db: D1Database): Promise<UserRow | null> {
  const token = getCookie(request, 'eb_session')
  if (!token) return null

  const tokenHash = await sha256Hex(token)
  const user = await db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`,
    )
    .bind(tokenHash, Date.now())
    .first<UserRow>()

  return user ?? null
}

export interface LoadedSettings {
  settings: AdminSettings
  turnstileSecretKey: string | null
}

export async function loadSettingsWithSecrets(db: D1Database): Promise<LoadedSettings> {
  const row = await db.prepare('SELECT * FROM settings WHERE id = 1').first<SettingsRow>()
  if (!row) {
    return {
      settings: {
        registrationEnabled: false,
        guestPasteEnabled: false,
        passwordlessPasteEnabled: true,
        maxPasteBytes: DEFAULT_MAX_PASTE_BYTES,
        pasteTtlHours: DEFAULT_PASTE_TTL_HOURS,
        defaultAlgorithm: 'argon2id',
        cryptoDefaults: structuredClone(OWASP_CRYPTO_DEFAULTS),
        turnstileEnabled: true,
        turnstileSiteKey: null,
        turnstileConfigured: false,
        updatedAt: Date.now(),
      },
      turnstileSecretKey: null,
    }
  }

  let cryptoDefaults = structuredClone(OWASP_CRYPTO_DEFAULTS)
  try {
    const parsed = JSON.parse(row.crypto_defaults) as Partial<CryptoDefaults>
    cryptoDefaults = {
      argon2id: { ...OWASP_CRYPTO_DEFAULTS.argon2id, ...parsed.argon2id },
      scrypt: { ...OWASP_CRYPTO_DEFAULTS.scrypt, ...parsed.scrypt },
      aes256: { ...OWASP_CRYPTO_DEFAULTS.aes256, ...parsed.aes256 },
    }
  } catch {
    cryptoDefaults = structuredClone(OWASP_CRYPTO_DEFAULTS)
  }

  const defaultAlgorithm: EncryptionAlgorithm =
    row.default_algorithm === 'scrypt' || row.default_algorithm === 'aes256'
      ? row.default_algorithm
      : 'argon2id'
  const turnstileSiteKey = row.turnstile_site_key?.trim() || null
  const turnstileSecretKey = row.turnstile_secret_key?.trim() || null

  return {
    settings: {
      registrationEnabled: Boolean(row.registration_enabled),
      guestPasteEnabled: Boolean(row.guest_paste_enabled),
      passwordlessPasteEnabled: Boolean(row.passwordless_paste_enabled),
      maxPasteBytes: row.max_paste_bytes,
      pasteTtlHours: row.paste_ttl_hours,
      defaultAlgorithm,
      cryptoDefaults,
      turnstileEnabled: Boolean(row.turnstile_enabled),
      turnstileSiteKey,
      turnstileConfigured: Boolean(turnstileSiteKey && turnstileSecretKey),
      updatedAt: row.updated_at,
    },
    turnstileSecretKey,
  }
}

export async function loadSettings(db: D1Database): Promise<AdminSettings> {
  return (await loadSettingsWithSecrets(db)).settings
}

export function toPublicConfig(settings: AdminSettings): PublicConfig {
  return {
    registrationEnabled: settings.registrationEnabled,
    guestPasteEnabled: settings.guestPasteEnabled,
    passwordlessPasteEnabled: settings.passwordlessPasteEnabled,
    maxPasteBytes: settings.maxPasteBytes,
    pasteTtlHours: settings.pasteTtlHours,
    defaultAlgorithm: settings.defaultAlgorithm,
    cryptoDefaults: settings.cryptoDefaults,
    turnstileEnabled: settings.turnstileEnabled,
    turnstileSiteKey: settings.turnstileSiteKey,
    turnstileConfigured: settings.turnstileConfigured,
  }
}

export function validateSettings(input: Partial<UpdateAdminSettingsRequest>): string | null {
  if (typeof input.registrationEnabled !== 'boolean') return 'settings_registration_invalid'
  if (typeof input.guestPasteEnabled !== 'boolean') return 'settings_guest_invalid'
  if (typeof input.passwordlessPasteEnabled !== 'boolean') return 'settings_passwordless_invalid'
  if (typeof input.turnstileEnabled !== 'boolean') return 'settings_turnstile_invalid'
  if (input.turnstileSiteKey !== null && typeof input.turnstileSiteKey !== 'string') return 'settings_turnstile_invalid'
  if (input.turnstileSiteKey && input.turnstileSiteKey.length > 256) return 'settings_turnstile_invalid'
  if (
    input.turnstileSecretKey !== undefined &&
    (typeof input.turnstileSecretKey !== 'string' || input.turnstileSecretKey.length > 512)
  ) {
    return 'settings_turnstile_invalid'
  }
  if (!Number.isInteger(input.maxPasteBytes) || input.maxPasteBytes! < 16_384 || input.maxPasteBytes! > 2_097_152) {
    return 'settings_max_paste_range'
  }
  if (!Number.isInteger(input.pasteTtlHours) || input.pasteTtlHours! < 0 || input.pasteTtlHours! > 8_760) {
    return 'settings_ttl_range'
  }
  if (input.defaultAlgorithm !== 'argon2id' && input.defaultAlgorithm !== 'scrypt' && input.defaultAlgorithm !== 'aes256') {
    return 'settings_algorithm_invalid'
  }
  if (!input.cryptoDefaults) return 'settings_crypto_missing'

  for (const algorithm of ['argon2id', 'scrypt', 'aes256'] as const) {
    const error = validateCryptoParams(algorithm, input.cryptoDefaults[algorithm])
    if (error) return error
  }
  return null
}

export async function saveSettings(
  db: D1Database,
  settings: AdminSettings,
  turnstileSecretKey: string | null,
): Promise<void> {
  await db
    .prepare(
      `UPDATE settings SET
        registration_enabled = ?, guest_paste_enabled = ?, passwordless_paste_enabled = ?,
        turnstile_enabled = ?, turnstile_site_key = ?, turnstile_secret_key = ?,
        default_algorithm = ?, crypto_defaults = ?, max_paste_bytes = ?, paste_ttl_hours = ?, updated_at = ?
       WHERE id = 1`,
    )
    .bind(
      settings.registrationEnabled ? 1 : 0,
      settings.guestPasteEnabled ? 1 : 0,
      settings.passwordlessPasteEnabled ? 1 : 0,
      settings.turnstileEnabled ? 1 : 0,
      settings.turnstileSiteKey ?? '',
      turnstileSecretKey ?? '',
      settings.defaultAlgorithm,
      JSON.stringify(settings.cryptoDefaults),
      settings.maxPasteBytes,
      settings.pasteTtlHours,
      Date.now(),
    )
    .run()
}

export function randomToken(bytes: number): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)))
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '')
}

export function getCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie')
  if (!header) return null
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=') || null
  }
  return null
}
