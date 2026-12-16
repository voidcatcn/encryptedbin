export const POW_ALGORITHM = 'sha256' as const
export const POW_DIFFICULTY_BITS = 18
export const POW_CHALLENGE_TTL_MS = 5 * 60 * 1000
export const POW_NONCE_PATTERN = /^[0-9]{1,20}$/u
export const POW_CHALLENGE_ID_PATTERN = /^[A-Za-z0-9_-]{16,64}$/u

export function powInput(challenge: string, nonce: string): string {
  return `${challenge}:${nonce}`
}

export function hasLeadingZeroBits(bytes: Uint8Array, bits: number): boolean {
  if (!Number.isInteger(bits) || bits < 0 || bits > bytes.byteLength * 8) return false

  const fullBytes = Math.floor(bits / 8)
  for (let index = 0; index < fullBytes; index += 1) {
    if (bytes[index] !== 0) return false
  }

  const remainingBits = bits % 8
  if (remainingBits === 0) return true
  const mask = (0xff << (8 - remainingBits)) & 0xff
  return (bytes[fullBytes] & mask) === 0
}
