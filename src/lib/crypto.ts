import { argon2idAsync } from '@noble/hashes/argon2.js'
import { scryptAsync } from '@noble/hashes/scrypt.js'
import { pbkdf2Async } from '@noble/hashes/pbkdf2.js'
import { sha256 } from '@noble/hashes/sha2.js'
import type {
  Argon2idParams,
  CryptoParams,
  EncryptionAlgorithm,
  Pbkdf2Params,
  ScryptParams,
} from '@shared/crypto'
import type { PasswordEnvelope, StoredPaste } from '@shared/types'
import { base64UrlToBytes, bytesToBase64Url, toArrayBuffer, utf8 } from './base64'

export interface EncryptedPaste {
  ciphertext: string
  contentIv: string
  hasPassword: boolean
  passwordEnvelope: PasswordEnvelope | null
  publicLinkKey: string
}

export class DecryptionError extends Error {
  constructor(message = '无法解密，请检查密码或完整链接') {
    super(message)
    this.name = 'DecryptionError'
  }
}

export async function encryptPaste(
  plaintext: string,
  password: string,
  algorithm: EncryptionAlgorithm,
  params: CryptoParams,
): Promise<EncryptedPaste> {
  const dek = crypto.getRandomValues(new Uint8Array(32))
  const contentIv = crypto.getRandomValues(new Uint8Array(12))
  const contentKey = await importAesKey(dek)
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(contentIv) },
    contentKey,
    toArrayBuffer(utf8(plaintext)),
  )

  let passwordEnvelope: PasswordEnvelope | null = null
  if (password) {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const wrapIv = crypto.getRandomValues(new Uint8Array(12))
    const kek = await derivePasswordKey(password, salt, algorithm, params)
    const wrappedKey = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(wrapIv) },
      kek,
      toArrayBuffer(dek),
    )

    passwordEnvelope = {
      wrappedKey: bytesToBase64Url(new Uint8Array(wrappedKey)),
      wrapIv: bytesToBase64Url(wrapIv),
      salt: bytesToBase64Url(salt),
      algorithm,
      kdfParams: params,
    }
  }

  return {
    ciphertext: bytesToBase64Url(new Uint8Array(ciphertext)),
    contentIv: bytesToBase64Url(contentIv),
    hasPassword: Boolean(password),
    passwordEnvelope,
    publicLinkKey: bytesToBase64Url(dek),
  }
}

export async function decryptPasteWithKey(paste: StoredPaste, linkKey: string): Promise<string> {
  try {
    const dek = base64UrlToBytes(linkKey)
    if (dek.byteLength !== 32) throw new Error('密钥长度无效')
    return await decryptContent(paste, dek)
  } catch {
    throw new DecryptionError('链接密钥无效或内容已损坏')
  }
}

export async function decryptPasteWithPassword(paste: StoredPaste, password: string): Promise<string> {
  const envelope = paste.passwordEnvelope
  if (!envelope) throw new DecryptionError('此剪贴板没有密码入口')

  try {
    const salt = base64UrlToBytes(envelope.salt)
    const wrapIv = base64UrlToBytes(envelope.wrapIv)
    const kek = await derivePasswordKey(password, salt, envelope.algorithm, envelope.kdfParams)
    const wrappedKey = base64UrlToBytes(envelope.wrappedKey)
    const dek = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(wrapIv) },
      kek,
      toArrayBuffer(wrappedKey),
    )
    return await decryptContent(paste, new Uint8Array(dek))
  } catch {
    throw new DecryptionError('密码不正确，或剪贴板已损坏')
  }
}

async function decryptContent(paste: StoredPaste, dek: Uint8Array): Promise<string> {
  const contentKey = await importAesKey(dek)
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(base64UrlToBytes(paste.contentIv)) },
    contentKey,
    toArrayBuffer(base64UrlToBytes(paste.ciphertext)),
  )
  return new TextDecoder().decode(plaintext)
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', toArrayBuffer(raw), { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
}

async function derivePasswordKey(
  password: string,
  salt: Uint8Array,
  algorithm: EncryptionAlgorithm,
  params: CryptoParams,
): Promise<CryptoKey> {
  if (algorithm === 'argon2id') {
    const options = params as Argon2idParams
    const raw = await argon2idAsync(password, salt, {
      t: options.iterations,
      p: options.parallelism,
      m: options.memoryKiB,
      dkLen: 32,
      maxmem: 128 * 1024 * 1024,
    })
    return importAesKey(raw)
  }

  if (algorithm === 'scrypt') {
    const options = params as ScryptParams
    const raw = await scryptAsync(password, salt, {
      N: options.costN,
      r: options.blockSize,
      p: options.parallelism,
      dkLen: 32,
      maxmem: 512 * 1024 * 1024,
    })
    return importAesKey(raw)
  }

  const options = params as Pbkdf2Params
  const raw = await pbkdf2Async(sha256, password, salt, {
    c: options.iterations,
    dkLen: 32,
  })
  return importAesKey(raw)
}
