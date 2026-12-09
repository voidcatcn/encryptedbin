export type EncryptionAlgorithm = 'argon2id' | 'scrypt' | 'aes256'

export interface Argon2idParams {
  memoryKiB: number
  iterations: number
  parallelism: number
}

export interface ScryptParams {
  costN: number
  blockSize: number
  parallelism: number
}

export interface Pbkdf2Params {
  iterations: number
}

export interface CryptoDefaults {
  argon2id: Argon2idParams
  scrypt: ScryptParams
  aes256: Pbkdf2Params
}

export type CryptoParams = Argon2idParams | ScryptParams | Pbkdf2Params

export const OWASP_CRYPTO_DEFAULTS: CryptoDefaults = {
  argon2id: {
    memoryKiB: 19_456,
    iterations: 2,
    parallelism: 1,
  },
  scrypt: {
    costN: 131_072,
    blockSize: 8,
    parallelism: 1,
  },
  aes256: {
    iterations: 600_000,
  },
}

export const CRYPTO_LIMITS = {
  argon2id: {
    memoryKiB: { min: 8_192, max: 65_536 },
    iterations: { min: 1, max: 10 },
    parallelism: { min: 1, max: 4 },
  },
  scrypt: {
    costN: { min: 16_384, max: 262_144 },
    blockSize: { min: 1, max: 16 },
    parallelism: { min: 1, max: 4 },
  },
  aes256: {
    iterations: { min: 100_000, max: 2_000_000 },
  },
} as const

export const ALGORITHM_META: Record<
  EncryptionAlgorithm,
  { name: string; kdf: string; cipher: string; note: string }
> = {
  argon2id: {
    name: 'Argon2id',
    kdf: 'Argon2id',
    cipher: 'AES-256-GCM',
    note: 'OWASP 推荐：19 MiB / 2 次迭代 / 并行度 1',
  },
  scrypt: {
    name: 'scrypt',
    kdf: 'scrypt',
    cipher: 'AES-256-GCM',
    note: 'OWASP 推荐：N=2^17 / r=8 / p=1',
  },
  aes256: {
    name: 'AES-256',
    kdf: 'PBKDF2-SHA-256',
    cipher: 'AES-256-GCM',
    note: 'OWASP 推荐：PBKDF2-SHA-256 600,000 次迭代',
  },
}

export function isEncryptionAlgorithm(value: unknown): value is EncryptionAlgorithm {
  return value === 'argon2id' || value === 'scrypt' || value === 'aes256'
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0
}

export function validateCryptoParams(
  algorithm: EncryptionAlgorithm,
  params: unknown,
): string | null {
  if (!params || typeof params !== 'object') {
    return '加密参数格式无效'
  }

  const input = params as Record<string, unknown>

  if (algorithm === 'argon2id') {
    const limits = CRYPTO_LIMITS.argon2id
    if (!isIntegerInRange(input.memoryKiB, limits.memoryKiB.min, limits.memoryKiB.max)) {
      return `Argon2id 内存必须在 ${limits.memoryKiB.min}–${limits.memoryKiB.max} KiB 之间`
    }
    if (!isIntegerInRange(input.iterations, limits.iterations.min, limits.iterations.max)) {
      return `Argon2id 迭代次数必须在 ${limits.iterations.min}–${limits.iterations.max} 之间`
    }
    if (!isIntegerInRange(input.parallelism, limits.parallelism.min, limits.parallelism.max)) {
      return `Argon2id 并行度必须在 ${limits.parallelism.min}–${limits.parallelism.max} 之间`
    }
    return null
  }

  if (algorithm === 'scrypt') {
    const limits = CRYPTO_LIMITS.scrypt
    if (!isIntegerInRange(input.costN, limits.costN.min, limits.costN.max) || !isPowerOfTwo(input.costN)) {
      return `scrypt N 必须是 ${limits.costN.min}–${limits.costN.max} 之间的 2 的幂`
    }
    if (!isIntegerInRange(input.blockSize, limits.blockSize.min, limits.blockSize.max)) {
      return `scrypt r 必须在 ${limits.blockSize.min}–${limits.blockSize.max} 之间`
    }
    if (!isIntegerInRange(input.parallelism, limits.parallelism.min, limits.parallelism.max)) {
      return `scrypt p 必须在 ${limits.parallelism.min}–${limits.parallelism.max} 之间`
    }
    const memoryBytes = 128 * input.costN * input.blockSize
    if (memoryBytes > 256 * 1024 * 1024) {
      return 'scrypt 内存开销不能超过 256 MiB'
    }
    return null
  }

  const limits = CRYPTO_LIMITS.aes256
  if (!isIntegerInRange(input.iterations, limits.iterations.min, limits.iterations.max)) {
    return `PBKDF2 迭代次数必须在 ${limits.iterations.min}–${limits.iterations.max} 之间`
  }
  return null
}

export function cloneCryptoDefaults(): CryptoDefaults {
  return structuredClone(OWASP_CRYPTO_DEFAULTS)
}
