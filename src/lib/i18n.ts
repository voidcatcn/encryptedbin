import { createI18n } from 'vue-i18n'

export type AppLocale = 'zh-CN' | 'zh-TW' | 'en-US' | 'ja-JP' | 'ko-KR' | 'es-ES' | 'fr-FR'

const STORAGE_KEY = 'encryptedbin:locale'
const FALLBACK_LOCALE: AppLocale = 'en-US'

const localeLoaders: Record<AppLocale, () => Promise<{ default: Record<string, unknown> }>> = {
  'zh-CN': () => import('@/locales/zh-CN'),
  'zh-TW': () => import('@/locales/zh-TW'),
  'en-US': () => import('@/locales/en-US'),
  'ja-JP': () => import('@/locales/ja-JP'),
  'ko-KR': () => import('@/locales/ko-KR'),
  'es-ES': () => import('@/locales/es-ES'),
  'fr-FR': () => import('@/locales/fr-FR'),
}

function isAppLocale(value: string | null): value is AppLocale {
  return value === 'zh-CN' || value === 'zh-TW' || value === 'en-US' || value === 'ja-JP' || value === 'ko-KR' || value === 'es-ES' || value === 'fr-FR'
}

function detectLocale(): AppLocale {
  if (typeof window === 'undefined') return 'zh-CN'
  const saved = window.localStorage.getItem(STORAGE_KEY)
  if (isAppLocale(saved)) return saved
  const language = (navigator.languages?.[0] ?? navigator.language ?? 'en-US').toLowerCase()
  if (language.startsWith('zh')) {
    return /(?:tw|hk|mo|hant)/u.test(language) ? 'zh-TW' : 'zh-CN'
  }
  if (language.startsWith('ja')) return 'ja-JP'
  if (language.startsWith('ko')) return 'ko-KR'
  if (language.startsWith('es')) return 'es-ES'
  if (language.startsWith('fr')) return 'fr-FR'
  return 'en-US'
}

async function loadMessages(locale: AppLocale): Promise<Record<string, unknown>> {
  return (await localeLoaders[locale]()).default
}

const initialLocale = detectLocale()
const initialMessages: Record<string, Record<string, unknown>> = {
  [initialLocale]: await loadMessages(initialLocale),
}
if (initialLocale !== FALLBACK_LOCALE) {
  initialMessages[FALLBACK_LOCALE] = await loadMessages(FALLBACK_LOCALE)
}

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: FALLBACK_LOCALE,
  messages: initialMessages as never,
})

const composer = i18n.global as unknown as {
  locale: { value: AppLocale }
  availableLocales: readonly string[]
  setLocaleMessage: (locale: string, messages: Record<string, unknown>) => void
}

export async function setLocale(locale: AppLocale): Promise<void> {
  if (!composer.availableLocales.includes(locale)) {
    composer.setLocaleMessage(locale, await loadMessages(locale))
  }
  composer.locale.value = locale
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, locale)
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale
  }
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = composer.locale.value
}
