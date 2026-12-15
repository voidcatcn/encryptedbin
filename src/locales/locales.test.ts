import { describe, expect, it } from 'vitest'
import enUS from './en-US'
import esES from './es-ES'
import frFR from './fr-FR'
import jaJP from './ja-JP'
import koKR from './ko-KR'
import zhCN from './zh-CN'
import zhTW from './zh-TW'

function flattenMessages(value: Record<string, unknown>, prefix = ''): Record<string, string> {
  return Object.entries(value).reduce<Record<string, string>>((messages, [key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key
    if (child && typeof child === 'object' && !Array.isArray(child)) {
      Object.assign(messages, flattenMessages(child as Record<string, unknown>, path))
    } else if (typeof child === 'string') {
      messages[path] = child
    }
    return messages
  }, {})
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{([a-zA-Z0-9_]+)\}/gu)].map(match => match[1]).sort()
}

describe('locale resources', () => {
  const base = flattenMessages(zhCN)
  const locales = {
    'zh-TW': zhTW,
    'en-US': enUS,
    'ja-JP': jaJP,
    'ko-KR': koKR,
    'es-ES': esES,
    'fr-FR': frFR,
  }

  it('keeps every locale message key in sync', () => {
    const zhKeys = Object.keys(base).sort()
    for (const [locale, messages] of Object.entries(locales)) {
      expect(Object.keys(flattenMessages(messages)).sort(), locale).toEqual(zhKeys)
    }
  })

  it('keeps interpolation placeholders in sync', () => {
    for (const [locale, messages] of Object.entries(locales)) {
      const translated = flattenMessages(messages)
      for (const [key, source] of Object.entries(base)) {
        expect(placeholders(translated[key] ?? ''), `${locale}:${key}`).toEqual(placeholders(source))
      }
    }
  })
})
