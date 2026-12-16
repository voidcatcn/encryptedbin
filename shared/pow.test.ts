import { describe, expect, it } from 'vitest'
import { hasLeadingZeroBits, POW_DIFFICULTY_BITS, powInput } from './pow'

describe('proof of work helpers', () => {
  it('builds the documented challenge input', () => {
    expect(powInput('challenge-value', '42')).toBe('challenge-value:42')
  })

  it('checks leading zero bits most-significant-bit first', () => {
    expect(hasLeadingZeroBits(new Uint8Array([0x00, 0x00, 0x0f]), 20)).toBe(true)
    expect(hasLeadingZeroBits(new Uint8Array([0x00, 0x00, 0x0f]), 21)).toBe(false)
    expect(hasLeadingZeroBits(new Uint8Array([0x00, 0x00, 0x80]), 16)).toBe(true)
    expect(hasLeadingZeroBits(new Uint8Array([0x00, 0x00, 0x80]), 17)).toBe(false)
    expect(hasLeadingZeroBits(new Uint8Array([0x80]), 1)).toBe(false)
    expect(hasLeadingZeroBits(new Uint8Array([0x7f]), 1)).toBe(true)
    expect(hasLeadingZeroBits(new Uint8Array([0x00]), 9)).toBe(false)
  })

  it('keeps the configured difficulty at 18 bits', () => {
    expect(POW_DIFFICULTY_BITS).toBe(18)
  })
})
