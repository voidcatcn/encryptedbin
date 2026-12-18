import { isEncryptionAlgorithm, validateCryptoParams } from '../shared/crypto'
import {
  hasLeadingZeroBits,
  POW_ALGORITHM,
  POW_CHALLENGE_ID_PATTERN,
  POW_CHALLENGE_TTL_MS,
  POW_DIFFICULTY_BITS,
  POW_NONCE_PATTERN,
  powInput,
} from '../shared/pow'
import type {
  AdminOverview,
  AdminSettings,
  AdminUserRow,
  AuthUser,
  ChangePasswordRequest,
  CreateApiPasteRequest,
  CreatePasteRequest,
  CreatePasteResponse,
  EncryptedPastePayload,
  LoginRequest,
  PasswordEnvelope,
  PowChallengeResponse,
  PowSolution,
  StoredPaste,
  UpdateAdminSettingsRequest,
} from '../shared/types'
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  DUMMY_PASSWORD_HASH,
  ensureBootstrapped,
  getSessionUser,
  getUserByUsername,
  hashPassword,
  loadSettings,
  loadSettingsWithSecrets,
  normalizeUsername,
  randomToken,
  saveSettings,
  sha256Hex,
  toPublicConfig,
  validateAccountPassword,
  validateSettings,
  validateUsername,
  verifyPassword,
  type UserRow,
  type WorkerEnv,
} from './db'
import { enforceRateLimit } from './rate-limit'
import {
  assertMethod,
  clearSessionCookie,
  decodeBase64Url,
  HttpError,
  json,
  readJson,
  setSessionCookie,
} from './http'

interface PasteRow {
  id: string
  ciphertext: string
  content_iv: string
  has_password: number
  wrapped_key: string | null
  wrap_iv: string | null
  password_salt: string | null
  password_algorithm: string | null
  password_kdf_params: string | null
  encrypted_size: number
  owner_id: string | null
  delete_token_hash: string
  created_at: number
  expires_at: number
}

interface PowChallengeRow {
  challenge: string
  difficulty: number
  expires_at: number
}

const MAX_JSON_BODY = 4_500_000

export async function handleApi(request: Request, env: WorkerEnv): Promise<Response> {
  try {
    await ensureBootstrapped(env)

    const url = new URL(request.url)
    const path = url.pathname

    if (path === '/api/config' || path === '/api/v1/config') {
      assertMethod(request, 'GET')
      return await handleConfig(env)
    }

    assertSafeRequest(request)

    if (path === '/api/auth/login') {
      assertMethod(request, 'POST')
      return await handleLogin(request, env)
    }

    if (path === '/api/auth/register') {
      assertMethod(request, 'POST')
      return await handleRegister(request, env)
    }

    if (path === '/api/auth/me') {
      assertMethod(request, 'GET')
      return await handleMe(request, env)
    }

    if (path === '/api/auth/logout') {
      assertMethod(request, 'POST')
      return await handleLogout(request, env)
    }

    if (path === '/api/auth/change-password') {
      assertMethod(request, 'POST')
      return await handleChangePassword(request, env)
    }

    if (path === '/api/admin/overview') {
      assertMethod(request, 'GET')
      return await handleAdminOverview(request, env)
    }

    if (path === '/api/admin/users') {
      assertMethod(request, 'GET')
      return await handleAdminUsers(request, env)
    }

    if (path === '/api/admin/settings') {
      if (request.method === 'GET') return await handleGetSettings(request, env)
      if (request.method === 'PUT') return await handleUpdateSettings(request, env)
      throw new HttpError(405, 'method_not_allowed')
    }

    if (path === '/api/v1/pow/challenge') {
      assertMethod(request, 'POST')
      return await handlePowChallenge(request, env)
    }

    if (path === '/api/pastes') {
      assertMethod(request, 'POST')
      return await handleCreatePaste(request, env)
    }

    if (path === '/api/v1/pastes') {
      assertMethod(request, 'POST')
      return await handleCreateApiPaste(request, env)
    }

    const pasteMatch = path.match(/^\/api\/(?:v1\/)?pastes\/([A-Za-z0-9_-]{16,64})$/u)
    if (pasteMatch) {
      if (request.method === 'GET') return await handleGetPaste(pasteMatch[1], env)
      if (request.method === 'DELETE') return await handleDeletePaste(request, pasteMatch[1], env)
      throw new HttpError(405, 'method_not_allowed')
    }

    throw new HttpError(404, 'api_not_found')
  } catch (error) {
    if (error instanceof HttpError) {
      return json({ error: error.message, code: error.code }, { status: error.status, headers: error.headers })
    }
    console.error(JSON.stringify({ message: 'unhandled_api_error', path: new URL(request.url).pathname, error: error instanceof Error ? error.message : String(error) }))
    return json({ error: 'Service temporarily unavailable', code: 'internal_error' }, { status: 500 })
  }
}

function assertSafeRequest(request: Request): void {
  if (request.headers.get('Sec-Fetch-Site') === 'cross-site') {
    throw new HttpError(403, 'cross_site_forbidden')
  }

  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') {
    return
  }

  const origin = request.headers.get('Origin')
  if (!origin) return

  let originUrl: URL
  try {
    originUrl = new URL(origin)
  } catch {
    throw new HttpError(403, 'cross_site_forbidden')
  }

  const requestUrl = new URL(request.url)
  const sameOrigin = originUrl.origin === requestUrl.origin
  const localDevelopment = isLoopbackHost(originUrl.hostname) && isLoopbackHost(requestUrl.hostname)
  if (!sameOrigin && !localDevelopment) {
    throw new HttpError(403, 'cross_site_forbidden')
  }
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
}

function getClientIp(request: Request): string {
  return request.headers.get('CF-Connecting-IP')?.trim() || 'unknown'
}

async function checkRateLimit(
  request: Request,
  env: WorkerEnv,
  scope: string,
  limits: { maxAttempts: number; windowSeconds: number; blockSeconds: number },
  subject = '',
): Promise<void> {
  const bucketKey = await sha256Hex(`${scope}:${getClientIp(request)}:${subject}`)
  const decision = await enforceRateLimit(env.DB, bucketKey, limits)
  if (!decision.allowed) {
    throw new HttpError(429, 'rate_limited', 'Too many requests', {
      'Retry-After': String(decision.retryAfterSeconds),
    })
  }
}

async function handleConfig(env: WorkerEnv): Promise<Response> {
  const settings = await loadSettings(env.DB)
  return json(toPublicConfig(settings), {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
    },
  })
}

async function handleLogin(request: Request, env: WorkerEnv): Promise<Response> {
  const body = await readJson<LoginRequest>(request, 32_768)
  if (
    typeof body.username !== 'string' ||
    typeof body.password !== 'string' ||
    body.username.length > 64 ||
    body.password.length > 128
  ) {
    throw new HttpError(400, 'invalid_credentials_payload')
  }

  const username = normalizeUsername(body.username)
  await checkRateLimit(request, env, 'login-ip', { maxAttempts: 30, windowSeconds: 600, blockSeconds: 900 })
  await checkRateLimit(request, env, 'login-pair', { maxAttempts: 10, windowSeconds: 600, blockSeconds: 900 }, username)
  const user = await getUserByUsername(env.DB, username)
  const passwordHash = user?.password_hash ?? DUMMY_PASSWORD_HASH
  const valid = await verifyPassword(body.password, passwordHash)

  if (!user || !valid) {
    throw new HttpError(401, 'invalid_credentials')
  }

  const token = await createSession(env.DB, user.id)
  return json(
    { user: toAuthUser(user) },
    { headers: { 'Set-Cookie': setSessionCookie(request, token) } },
  )
}

async function handleRegister(request: Request, env: WorkerEnv): Promise<Response> {
  const settings = await loadSettings(env.DB)
  if (!settings.registrationEnabled) {
    throw new HttpError(403, 'registration_closed')
  }

  const body = await readJson<LoginRequest>(request, 32_768)
  if (typeof body.username !== 'string' || typeof body.password !== 'string') {
    throw new HttpError(400, 'invalid_credentials_payload')
  }

  await checkRateLimit(request, env, 'register-ip', { maxAttempts: 5, windowSeconds: 3600, blockSeconds: 3600 })

  const username = normalizeUsername(body.username)
  const usernameError = validateUsername(username)
  if (usernameError) throw new HttpError(400, usernameError)

  const passwordError = validateAccountPassword(body.password)
  if (passwordError) throw new HttpError(400, passwordError)

  const passwordHash = await hashPassword(body.password)
  const userId = crypto.randomUUID()
  const now = Date.now()

  try {
    await env.DB
      .prepare(
        `INSERT INTO users
          (id, username, password_hash, role, force_password_change, created_at, updated_at)
         VALUES (?, ?, ?, 'user', 0, ?, ?)`,
      )
      .bind(userId, username, passwordHash, now, now)
      .run()
  } catch (error) {
    if (String(error).includes('UNIQUE')) {
      throw new HttpError(409, 'username_taken')
    }
    throw error
  }

  const user: UserRow = {
    id: userId,
    username,
    role: 'user',
    force_password_change: 0,
    password_hash: passwordHash,
    created_at: now,
    updated_at: now,
  }
  const token = await createSession(env.DB, userId)
  return json(
    { user: toAuthUser(user) },
    { status: 201, headers: { 'Set-Cookie': setSessionCookie(request, token) } },
  )
}

async function handleMe(request: Request, env: WorkerEnv): Promise<Response> {
  const user = await getSessionUser(request, env.DB)
  return json({ user: user ? toAuthUser(user) : null })
}

async function handleLogout(request: Request, env: WorkerEnv): Promise<Response> {
  const token = getSessionToken(request)
  if (token) await deleteSession(env.DB, token)
  return json(
    { ok: true },
    { headers: { 'Set-Cookie': clearSessionCookie(request) } },
  )
}

async function handleChangePassword(request: Request, env: WorkerEnv): Promise<Response> {
  const user = await requireUser(request, env)
  const body = await readJson<ChangePasswordRequest>(request, 32_768)

  if (
    typeof body.currentPassword !== 'string' ||
    typeof body.newPassword !== 'string' ||
    body.currentPassword.length > 128 ||
    body.newPassword.length > 128
  ) {
    throw new HttpError(400, 'invalid_password_payload')
  }

  await checkRateLimit(request, env, 'change-password', { maxAttempts: 10, windowSeconds: 3600, blockSeconds: 3600 }, user.id)
  const currentValid = await verifyPassword(body.currentPassword, user.password_hash)
  if (!currentValid) throw new HttpError(400, 'current_password_wrong')
  if (body.currentPassword === body.newPassword) throw new HttpError(400, 'password_unchanged')

  const passwordError = validateAccountPassword(body.newPassword)
  if (passwordError) throw new HttpError(400, passwordError)

  const passwordHash = await hashPassword(body.newPassword)
  await env.DB
    .prepare('UPDATE users SET password_hash = ?, force_password_change = 0, updated_at = ? WHERE id = ?')
    .bind(passwordHash, Date.now(), user.id)
    .run()

  await deleteUserSessions(env.DB, user.id)
  const token = await createSession(env.DB, user.id)
  const updatedUser: UserRow = {
    ...user,
    password_hash: passwordHash,
    force_password_change: 0,
    updated_at: Date.now(),
  }

  return json(
    { user: toAuthUser(updatedUser) },
    { headers: { 'Set-Cookie': setSessionCookie(request, token) } },
  )
}

async function handleAdminOverview(request: Request, env: WorkerEnv): Promise<Response> {
  await requireAdmin(request, env)
  const now = Date.now()
  const soon = now + 24 * 60 * 60 * 1000
  const results = await env.DB.batch([
    env.DB.prepare('SELECT COUNT(*) AS value FROM users'),
    env.DB.prepare('SELECT COUNT(*) AS value FROM pastes'),
    env.DB.prepare('SELECT COUNT(*) AS value FROM pastes WHERE expires_at = 0 OR expires_at > ?').bind(now),
    env.DB.prepare('SELECT COALESCE(SUM(encrypted_size), 0) AS value FROM pastes WHERE expires_at = 0 OR expires_at > ?').bind(now),
    env.DB.prepare('SELECT COUNT(*) AS value FROM pastes WHERE expires_at > ? AND expires_at <= ?').bind(now, soon),
  ])

  const value = (index: number): number => {
    const row = results[index]?.results?.[0] as { value?: number } | undefined
    return Number(row?.value ?? 0)
  }

  const overview: AdminOverview = {
    users: value(0),
    pastes: value(1),
    activePastes: value(2),
    encryptedBytes: value(3),
    expiringSoon: value(4),
  }
  return json(overview)
}

async function handleAdminUsers(request: Request, env: WorkerEnv): Promise<Response> {
  await requireAdmin(request, env)
  const result = await env.DB
    .prepare(
      `SELECT id, username, role, force_password_change, created_at, updated_at
       FROM users ORDER BY created_at ASC LIMIT 200`,
    )
    .all<{
      id: string
      username: string
      role: 'admin' | 'user'
      force_password_change: number
      created_at: number
      updated_at: number
    }>()

  const users: AdminUserRow[] = (result.results ?? []).map(row => ({
    id: row.id,
    username: row.username,
    role: row.role,
    forcePasswordChange: Boolean(row.force_password_change),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))
  return json({ users })
}

async function handleGetSettings(request: Request, env: WorkerEnv): Promise<Response> {
  await requireAdmin(request, env)
  return json(await loadSettings(env.DB))
}

async function handleUpdateSettings(request: Request, env: WorkerEnv): Promise<Response> {
  await requireAdmin(request, env)
  const body = await readJson<UpdateAdminSettingsRequest>(request, 65_536)
  const error = validateSettings(body)
  if (error) throw new HttpError(400, error)

  const current = await loadSettingsWithSecrets(env.DB)
  const nextSiteKey = body.turnstileSiteKey?.trim() || null
  const providedSecretKey = body.turnstileSecretKey?.trim() || ''
  const siteKeyChanged = nextSiteKey !== current.settings.turnstileSiteKey
  let nextSecretKey: string | null
  if (!nextSiteKey) {
    nextSecretKey = null
  } else if (providedSecretKey) {
    nextSecretKey = providedSecretKey
  } else if (!siteKeyChanged) {
    nextSecretKey = current.turnstileSecretKey
  } else {
    nextSecretKey = null
  }

  const settings: AdminSettings = {
    registrationEnabled: body.registrationEnabled,
    guestPasteEnabled: body.guestPasteEnabled,
    passwordlessPasteEnabled: body.passwordlessPasteEnabled,
    maxPasteBytes: body.maxPasteBytes,
    pasteTtlHours: body.pasteTtlHours,
    defaultAlgorithm: body.defaultAlgorithm,
    cryptoDefaults: body.cryptoDefaults,
    turnstileEnabled: body.turnstileEnabled,
    turnstileSiteKey: nextSiteKey,
    turnstileConfigured: Boolean(nextSiteKey && nextSecretKey),
    updatedAt: Date.now(),
  }
  await saveSettings(env.DB, settings, nextSecretKey)
  return json(await loadSettings(env.DB))
}

interface PasteRequestContext {
  settings: AdminSettings
  turnstileSecretKey: string | null
  user: UserRow | null
}

async function loadPasteRequestContext(request: Request, env: WorkerEnv): Promise<PasteRequestContext> {
  const { settings, turnstileSecretKey } = await loadSettingsWithSecrets(env.DB)
  const user = await getSessionUser(request, env.DB)

  if (!user && !settings.guestPasteEnabled) {
    throw new HttpError(403, 'guest_paste_disabled')
  }

  await checkRateLimit(request, env, 'paste-create', { maxAttempts: 60, windowSeconds: 3600, blockSeconds: 3600 }, user?.id ?? 'guest')
  return { settings, turnstileSecretKey, user }
}

async function handleCreatePaste(request: Request, env: WorkerEnv): Promise<Response> {
  const { settings, turnstileSecretKey, user } = await loadPasteRequestContext(request, env)
  const body = await readJson<CreatePasteRequest>(request, MAX_JSON_BODY)
  const encryptedSize = validatePastePayload(body, settings.maxPasteBytes, settings.passwordlessPasteEnabled)

  if (settings.turnstileEnabled) {
    await verifyTurnstile(request, settings.turnstileSiteKey, turnstileSecretKey, body.turnstileToken)
  }

  return storePaste(env, user, settings, body, encryptedSize)
}

async function handleCreateApiPaste(request: Request, env: WorkerEnv): Promise<Response> {
  const { settings, turnstileSecretKey, user } = await loadPasteRequestContext(request, env)
  const body = await readJson<CreateApiPasteRequest>(request, MAX_JSON_BODY)
  const encryptedSize = validatePastePayload(body, settings.maxPasteBytes, settings.passwordlessPasteEnabled)

  await verifyApiCreation(request, env, settings, turnstileSecretKey, body)
  return storePaste(env, user, settings, body, encryptedSize)
}

async function verifyApiCreation(
  request: Request,
  env: WorkerEnv,
  settings: AdminSettings,
  turnstileSecretKey: string | null,
  body: CreateApiPasteRequest,
): Promise<void> {
  const turnstileSupplied =
    typeof body.turnstileToken === 'string'
      ? body.turnstileToken.trim().length > 0
      : body.turnstileToken !== undefined && body.turnstileToken !== null

  if (turnstileSupplied && settings.turnstileEnabled) {
    await verifyTurnstile(request, settings.turnstileSiteKey, turnstileSecretKey, body.turnstileToken, false)
    return
  }

  if (body.pow !== undefined) {
    await verifyPow(env, body.pow)
    return
  }

  if (turnstileSupplied) {
    throw new HttpError(403, 'turnstile_disabled')
  }
  throw new HttpError(400, 'verification_required')
}

async function storePaste(
  env: WorkerEnv,
  user: UserRow | null,
  settings: AdminSettings,
  body: EncryptedPastePayload,
  encryptedSize: number,
): Promise<Response> {
  const deleteToken = randomToken(32)
  const deleteTokenHash = await sha256Hex(deleteToken)
  const now = Date.now()
  const expiresAt = settings.pasteTtlHours > 0
    ? now + settings.pasteTtlHours * 60 * 60 * 1000
    : 0
  const passwordEnvelope = body.passwordEnvelope

  let pasteId = ''
  for (let attempt = 0; attempt < 3; attempt += 1) {
    pasteId = randomToken(16)
    try {
      await env.DB
        .prepare(
          `INSERT INTO pastes (
            id, ciphertext, content_iv, has_password, wrapped_key, wrap_iv, password_salt,
            password_algorithm, password_kdf_params, encrypted_size, owner_id, delete_token_hash,
            created_at, expires_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          pasteId,
          body.ciphertext,
          body.contentIv,
          body.hasPassword ? 1 : 0,
          passwordEnvelope?.wrappedKey ?? null,
          passwordEnvelope?.wrapIv ?? null,
          passwordEnvelope?.salt ?? null,
          passwordEnvelope?.algorithm ?? null,
          passwordEnvelope ? JSON.stringify(passwordEnvelope.kdfParams) : null,
          encryptedSize,
          user?.id ?? null,
          deleteTokenHash,
          now,
          expiresAt,
        )
        .run()
      break
    } catch (error) {
      if (attempt === 2 || !String(error).includes('UNIQUE')) throw error
    }
  }

  const response: CreatePasteResponse = { id: pasteId, deleteToken, expiresAt }
  return json(response, { status: 201 })
}

async function handleGetPaste(id: string, env: WorkerEnv): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM pastes WHERE id = ?').bind(id).first<PasteRow>()
  if (!row) throw new HttpError(404, 'paste_not_found')

  if (row.expires_at > 0 && row.expires_at <= Date.now()) {
    await env.DB.prepare('DELETE FROM pastes WHERE id = ?').bind(id).run()
    throw new HttpError(410, 'paste_expired')
  }

  let passwordEnvelope: PasswordEnvelope | null = null
  if (row.has_password) {
    if (
      !row.wrapped_key ||
      !row.wrap_iv ||
      !row.password_salt ||
      !row.password_algorithm ||
      !row.password_kdf_params ||
      !isEncryptionAlgorithm(row.password_algorithm)
    ) {
      throw new HttpError(500, 'paste_corrupt')
    }
    passwordEnvelope = {
      wrappedKey: row.wrapped_key,
      wrapIv: row.wrap_iv,
      salt: row.password_salt,
      algorithm: row.password_algorithm,
      kdfParams: JSON.parse(row.password_kdf_params) as PasswordEnvelope['kdfParams'],
    }
  }

  const paste: StoredPaste = {
    id: row.id,
    ciphertext: row.ciphertext,
    contentIv: row.content_iv,
    hasPassword: Boolean(row.has_password),
    passwordEnvelope,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  }
  return json(paste)
}

async function handleDeletePaste(request: Request, id: string, env: WorkerEnv): Promise<Response> {
  const row = await env.DB
    .prepare('SELECT owner_id, delete_token_hash FROM pastes WHERE id = ?')
    .bind(id)
    .first<{ owner_id: string | null; delete_token_hash: string }>()
  if (!row) throw new HttpError(404, 'paste_not_found')

  const user = await getSessionUser(request, env.DB)
  const providedToken = request.headers.get('X-Delete-Token')?.trim()
  const providedHash = providedToken ? await sha256Hex(providedToken) : null
  const canDelete =
    user?.role === 'admin' ||
    Boolean(user && row.owner_id === user.id) ||
    Boolean(providedHash && await timingSafeEqualText(providedHash, row.delete_token_hash))

  if (!canDelete) throw new HttpError(403, 'delete_forbidden')

  await env.DB.prepare('DELETE FROM pastes WHERE id = ?').bind(id).run()
  return json({ ok: true })
}

function validatePastePayload(
  body: EncryptedPastePayload,
  maxEncryptedBytes: number,
  passwordlessEnabled: boolean,
): number {
  if (
    !body ||
    typeof body.ciphertext !== 'string' ||
    typeof body.contentIv !== 'string' ||
    typeof body.hasPassword !== 'boolean'
  ) {
    throw new HttpError(400, 'invalid_paste_payload')
  }

  const ciphertext = decodeBase64Url(body.ciphertext)
  const contentIv = decodeBase64Url(body.contentIv)
  if (ciphertext.byteLength > maxEncryptedBytes + 64) {
    throw new HttpError(413, 'paste_too_large')
  }
  if (contentIv.byteLength !== 12) {
    throw new HttpError(400, 'invalid_content_iv')
  }

  if (!body.hasPassword) {
    if (!passwordlessEnabled) throw new HttpError(403, 'passwordless_disabled')
    if (body.passwordEnvelope !== null) throw new HttpError(400, 'invalid_password_envelope')
    return ciphertext.byteLength
  }

  const envelope = body.passwordEnvelope
  if (!envelope || typeof envelope !== 'object') {
    throw new HttpError(400, 'password_envelope_missing')
  }
  if (!isEncryptionAlgorithm(envelope.algorithm)) {
    throw new HttpError(400, 'invalid_password_algorithm')
  }
  const paramsError = validateCryptoParams(envelope.algorithm, envelope.kdfParams)
  if (paramsError) throw new HttpError(400, paramsError)

  if (
    typeof envelope.wrappedKey !== 'string' ||
    typeof envelope.wrapIv !== 'string' ||
    typeof envelope.salt !== 'string'
  ) {
    throw new HttpError(400, 'invalid_password_envelope')
  }

  const wrappedKey = decodeBase64Url(envelope.wrappedKey)
  const wrapIv = decodeBase64Url(envelope.wrapIv)
  const salt = decodeBase64Url(envelope.salt)
  if (wrappedKey.byteLength !== 48) throw new HttpError(400, 'invalid_wrapped_key_length')
  if (wrapIv.byteLength !== 12) throw new HttpError(400, 'invalid_wrap_iv_length')
  if (salt.byteLength !== 16) throw new HttpError(400, 'invalid_kdf_salt_length')

  return ciphertext.byteLength
}

async function requireUser(request: Request, env: WorkerEnv): Promise<UserRow> {
  const user = await getSessionUser(request, env.DB)
  if (!user) throw new HttpError(401, 'auth_required')
  return user
}

async function requireAdmin(request: Request, env: WorkerEnv): Promise<UserRow> {
  const user = await requireUser(request, env)
  if (user.role !== 'admin') throw new HttpError(403, 'admin_required')
  if (user.force_password_change) throw new HttpError(403, 'password_change_required')
  return user
}

function toAuthUser(user: UserRow): AuthUser {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
    forcePasswordChange: Boolean(user.force_password_change),
    createdAt: user.created_at,
  }
}

async function handlePowChallenge(request: Request, env: WorkerEnv): Promise<Response> {
  const settings = await loadSettings(env.DB)
  const user = await getSessionUser(request, env.DB)
  if (!user && !settings.guestPasteEnabled) {
    throw new HttpError(403, 'guest_paste_disabled')
  }

  await checkRateLimit(request, env, 'pow-challenge', { maxAttempts: 60, windowSeconds: 3600, blockSeconds: 3600 })

  const now = Date.now()
  const expiresAt = now + POW_CHALLENGE_TTL_MS
  const challengeId = randomToken(18)
  const challenge = randomToken(24)

  await env.DB.batch([
    env.DB.prepare('DELETE FROM pow_challenges WHERE expires_at <= ?').bind(now),
    env.DB
      .prepare(
        `INSERT INTO pow_challenges (id, challenge, difficulty, expires_at, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(challengeId, challenge, POW_DIFFICULTY_BITS, expiresAt, now),
  ])

  const response: PowChallengeResponse = {
    challengeId,
    challenge,
    algorithm: POW_ALGORITHM,
    difficultyBits: POW_DIFFICULTY_BITS,
    expiresAt,
  }
  return json(response, { status: 201 })
}

async function verifyPow(env: WorkerEnv, solution: unknown): Promise<void> {
  if (!solution || typeof solution !== 'object') {
    throw new HttpError(400, 'invalid_pow_solution')
  }

  const { challengeId, nonce } = solution as Partial<PowSolution>
  if (
    typeof challengeId !== 'string' ||
    !POW_CHALLENGE_ID_PATTERN.test(challengeId) ||
    typeof nonce !== 'string' ||
    !POW_NONCE_PATTERN.test(nonce)
  ) {
    throw new HttpError(400, 'invalid_pow_solution')
  }

  const now = Date.now()
  const row = await env.DB
    .prepare('SELECT challenge, difficulty, expires_at FROM pow_challenges WHERE id = ?')
    .bind(challengeId)
    .first<PowChallengeRow>()
  if (!row || row.expires_at <= now) {
    throw new HttpError(403, 'pow_challenge_invalid')
  }

  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(powInput(row.challenge, nonce))),
  )
  if (!hasLeadingZeroBits(digest, row.difficulty)) {
    throw new HttpError(403, 'pow_failed')
  }

  const consumed = await env.DB
    .prepare('DELETE FROM pow_challenges WHERE id = ? AND expires_at > ?')
    .bind(challengeId, now)
    .run()
  if (consumed.meta.changes !== 1) {
    throw new HttpError(403, 'pow_challenge_invalid')
  }
}

async function verifyTurnstile(
  request: Request,
  siteKey: string | null,
  secretKey: string | null,
  token: string | undefined,
  includeRemoteIp = true,
): Promise<void> {
  if (!siteKey || !secretKey) {
    throw new HttpError(503, 'turnstile_not_configured')
  }
  if (typeof token !== 'string' || !token || token.length > 2048) {
    throw new HttpError(403, 'turnstile_failed')
  }

  const form = new URLSearchParams({ secret: secretKey, response: token })
  if (includeRemoteIp) {
    const remoteIp = getClientIp(request)
    if (remoteIp !== 'unknown') form.set('remoteip', remoteIp)
  }

  let response: Response
  try {
    response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new HttpError(503, 'turnstile_unavailable')
  }

  const result = await response.json().catch(() => null) as {
    success?: boolean
    action?: string
  } | null

  if (!response.ok || !result?.success || (result.action && result.action !== 'create_paste')) {
    throw new HttpError(403, 'turnstile_failed')
  }
}

async function timingSafeEqualText(a: string, b: string): Promise<boolean> {
  const encoder = new TextEncoder()
  const [aHash, bHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ])
  return crypto.subtle.timingSafeEqual(aHash, bHash)
}

function getSessionToken(request: Request): string | null {
  const cookie = request.headers.get('Cookie')
  if (!cookie) return null
  for (const part of cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === 'eb_session') return rest.join('=') || null
  }
  return null
}
