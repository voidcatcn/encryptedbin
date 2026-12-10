import { describe, expect, it } from 'vitest'
import { formatHours } from './format'

describe('formatHours', () => {
  it('labels zero as unlimited', () => {
    expect(formatHours(0)).toBe('永不过期')
  })

  it('formats hours and days', () => {
    expect(formatHours(12)).toBe('12 小时')
    expect(formatHours(48)).toBe('2 天')
  })
})
