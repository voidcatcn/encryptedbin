import { describe, expect, it } from 'vitest'
import enUS from './en-US'
import esES from './es-ES'
import frFR from './fr-FR'
import jaJP from './ja-JP'
import koKR from './ko-KR'
import zhCN from './zh-CN'
import zhTW from './zh-TW'

function flattenKeys(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return child && typeof child === 'object' && !Array.isArray(child)
      ? flattenKeys(child as Record<string, unknown>, path)
      : [path]
  })
}

describe('locale resources', () => {
  it('keeps every locale message key in sync', () => {
    const zhKeys = flattenKeys(zhCN).sort()
    const locales = {
      'zh-TW': zhTW,
      'en-US': enUS,
      'ja-JP': jaJP,
      'ko-KR': koKR,
      'es-ES': esES,
      'fr-FR': frFR,
    }

    for (const [locale, messages] of Object.entries(locales)) {
      expect(flattenKeys(messages).sort(), locale).toEqual(zhKeys)
    }
  })
})
