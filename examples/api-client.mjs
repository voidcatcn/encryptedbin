import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from 'node:crypto'
import process from 'node:process'

const baseUrl = (process.env.ENCRYPTEDBIN_URL || 'http://127.0.0.1:8787').replace(/\/$/u, '')
const content = process.env.ENCRYPTEDBIN_CONTENT
const clipboardPassword = process.env.ENCRYPTEDBIN_PASSWORD || ''
const sessionCookie = process.env.ENCRYPTEDBIN_COOKIE?.trim() || ''

if (!content) {
  console.error('Set ENCRYPTEDBIN_CONTENT to the text you want to encrypt.')
  process.exit(1)
}

function base64Url(buffer) {
  return Buffer.from(buffer).toString('base64url')
}

function encryptPayload(plaintext, password) {
  const dek = randomBytes(32)
  const contentIv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', dek, contentIv)
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
    cipher.getAuthTag(),
  ])

  let passwordEnvelope = null
  if (password) {
    const salt = randomBytes(16)
    const wrapIv = randomBytes(12)
    const kek = pbkdf2Sync(password, salt, 600_000, 32, 'sha256')
    const wrapCipher = createCipheriv('aes-256-gcm', kek, wrapIv)
    const wrappedKey = Buffer.concat([
      wrapCipher.update(dek),
      wrapCipher.final(),
      wrapCipher.getAuthTag(),
    ])
    passwordEnvelope = {
      wrappedKey: base64Url(wrappedKey),
      wrapIv: base64Url(wrapIv),
      salt: base64Url(salt),
      algorithm: 'aes256',
      kdfParams: { iterations: 600_000 },
    }
  }

  return {
    payload: {
      ciphertext: base64Url(ciphertext),
      contentIv: base64Url(contentIv),
      hasPassword: Boolean(password),
      passwordEnvelope,
    },
    publicKey: base64Url(dek),
  }
}

function hasLeadingZeroBits(bytes, bits) {
  const fullBytes = Math.floor(bits / 8)
  for (let index = 0; index < fullBytes; index += 1) {
    if (bytes[index] !== 0) return false
  }
  const remainingBits = bits % 8
  if (remainingBits === 0) return true
  const mask = (0xff << (8 - remainingBits)) & 0xff
  return (bytes[fullBytes] & mask) === 0
}

function solvePow(challenge) {
  let nonce = 0
  while (nonce <= Number.MAX_SAFE_INTEGER) {
    const digest = createHash('sha256')
      .update(`${challenge.challenge}:${nonce}`)
      .digest()
    if (hasLeadingZeroBits(digest, challenge.difficultyBits)) {
      return String(nonce)
    }
    nonce += 1
  }
  throw new Error('Unable to solve proof-of-work challenge')
}

async function readJson(response) {
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${data.code || 'request_failed'} — ${data.error || 'Request failed'}`)
  }
  return data
}

async function main() {
  const { payload, publicKey } = encryptPayload(content, clipboardPassword)

  const authHeaders = sessionCookie ? { Cookie: sessionCookie } : {}
  const challengeResponse = await fetch(`${baseUrl}/api/v1/pow/challenge`, {
    method: 'POST',
    headers: authHeaders,
  })
  const challenge = await readJson(challengeResponse)
  console.error(`Solving proof-of-work (${challenge.difficultyBits} bits)…`)
  const nonce = solvePow(challenge)

  const createResponse = await fetch(`${baseUrl}/api/v1/pastes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({
      ...payload,
      pow: { challengeId: challenge.challengeId, nonce },
    }),
  })
  const created = await readJson(createResponse)

  const entryUrl = new URL(baseUrl)
  entryUrl.pathname = '/'
  entryUrl.search = ''
  entryUrl.hash = ''
  entryUrl.searchParams.set('id', created.id)
  const directDekUrl = new URL(entryUrl)
  directDekUrl.hash = `k=${publicKey}`

  console.log(`Paste ID: ${created.id}`)
  if (clipboardPassword) console.log(`Password entry: ${entryUrl.href}`)
  console.log(`Direct DEK share: ${directDekUrl.href}`)
  console.log(`Delete token (keep secret): ${created.deleteToken}`)
  console.log(`Expires at: ${created.expiresAt > 0 ? new Date(created.expiresAt).toISOString() : 'never'}`)
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
