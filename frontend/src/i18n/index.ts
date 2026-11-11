import { createI18n } from 'vue-i18n'
import en from '@/locales/en.json'
import es from '@/locales/es.json'
import { readSetting, writeSetting } from '@/utils/storage'

// Adding a language: add src/locales/<code>.json (the locales test checks it has
// every key en.json has) and its code here.
export const SUPPORTED_LOCALES = ['en', 'es'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: SupportedLocale = 'en'
const STORAGE_KEY = 'reliquary.locale'

export type MessageSchema = typeof en

export function isSupportedLocale(value: unknown): value is SupportedLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

// The saved choice wins; otherwise the first browser language we support; otherwise English.
export function detectLocale(
  browserLanguages: readonly string[] = navigator.languages,
  saved: string | null = readSetting(STORAGE_KEY),
): SupportedLocale {
  if (isSupportedLocale(saved)) return saved
  for (const language of browserLanguages) {
    const base = language.toLowerCase().split('-')[0]
    if (isSupportedLocale(base)) return base
  }
  return DEFAULT_LOCALE
}

export function saveLocale(locale: SupportedLocale) {
  writeSetting(STORAGE_KEY, locale)
}

// A language's own name, in that language ("English", "Español").
export function nativeLanguageName(locale: SupportedLocale): string {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
}

export const i18n = createI18n<[MessageSchema], SupportedLocale, false>({
  legacy: false,
  locale: detectLocale(),
  fallbackLocale: DEFAULT_LOCALE,
  messages: { en, es },
})
