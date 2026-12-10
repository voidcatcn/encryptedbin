import { describe, expect, it } from 'vitest'
import enUS from './en-US'
import zhCN from './zh-CN'

function flattenKeys(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return child && typeof child === 'object' && !Array.isArray(child)
      ? flattenKeys(child as Record<string, unknown>, path)
      : [path]
  })
}

describe('locale resources', () => {
  it('keeps English and Chinese message keys in sync', () => {
    const zhKeys = flattenKeys(zhCN).sort()
    const enKeys = flattenKeys(enUS).sort()
    expect(enKeys).toEqual(zhKeys)
  })
})
