import { computed } from 'vue'
import { defaultOptions, usePrimeVue } from 'primevue/config'
import type { PrimeVueConfiguration, PrimeVueLocaleOptions } from 'primevue/config'
import { i18n, saveLocale, SUPPORTED_LOCALES, type SupportedLocale } from './index'

// PrimeVue's built-in text ("No results", day names…) comes from the
// `primevue` section of the active locale file, over PrimeVue's English defaults.
export function primeVueLocale(locale: SupportedLocale): PrimeVueLocaleOptions {
  const defaults = defaultOptions.locale as PrimeVueLocaleOptions
  const messages = i18n.global.getLocaleMessage(locale).primevue as Partial<PrimeVueLocaleOptions>
  return { ...defaults, ...messages, aria: { ...defaults.aria, ...messages.aria } }
}

export function applyLocale(locale: SupportedLocale, primevueConfig: PrimeVueConfiguration) {
  i18n.global.locale.value = locale
  document.documentElement.lang = locale
  primevueConfig.locale = primeVueLocale(locale)
}

// For the language selector.
export function useLocale() {
  const primevue = usePrimeVue()
  const locale = computed(() => i18n.global.locale.value)

  function setLocale(value: SupportedLocale) {
    applyLocale(value, primevue.config)
    saveLocale(value)
  }

  return { locale, locales: SUPPORTED_LOCALES, setLocale }
}
