import { afterEach, describe, expect, it } from 'vitest'
import { defaultOptions } from 'primevue/config'
import type { PrimeVueConfiguration } from 'primevue/config'
import { detectLocale, i18n, nativeLanguageName, saveLocale } from '@/i18n'
import { formatDate, formatNumber } from '@/i18n/format'
import { applyLocale, primeVueLocale } from '@/i18n/locale'

afterEach(() => {
  localStorage.clear()
  i18n.global.locale.value = 'en'
})

describe('detectLocale', () => {
  it('uses the saved choice first', () => {
    expect(detectLocale(['en-US'], 'es')).toBe('es')
  })

  it('uses the first supported browser language', () => {
    expect(detectLocale(['fr-FR', 'es-ES', 'en'], null)).toBe('es')
  })

  it('falls back to English', () => {
    expect(detectLocale(['fr', 'de'], 'xx')).toBe('en')
  })

  it('reads the saved choice from storage', () => {
    saveLocale('es')
    expect(detectLocale(['en'])).toBe('es')
  })
})

describe('nativeLanguageName', () => {
  it('names each language in itself, capitalized', () => {
    expect(nativeLanguageName('en')).toBe('English')
    expect(nativeLanguageName('es')).toBe('Español')
  })
})

describe('formatting', () => {
  it('formats dates for the locale', () => {
    expect(formatDate('2026-11-11T12:00:00Z', 'es', { dateStyle: 'long', timeZone: 'UTC' })).toBe(
      '11 de noviembre de 2026',
    )
    expect(
      formatDate(new Date('2026-11-11T12:00:00Z'), 'en', { dateStyle: 'medium', timeZone: 'UTC' }),
    ).toBe('Nov 11, 2026')
  })

  it('formats numbers for the locale', () => {
    expect(formatNumber(1234.5, 'es')).toBe('1234,5')
    expect(formatNumber(12345.5, 'es')).toBe('12.345,5')
    expect(formatNumber(1234.5, 'en')).toBe('1,234.5')
  })
})

describe('PrimeVue locale', () => {
  it('uses the locale file over PrimeVue defaults', () => {
    const locale = primeVueLocale('es')
    expect(locale.emptyMessage).toBe('No hay opciones disponibles')
    expect(locale.aria?.close).toBe('Cerrar')
    // keys we don't translate keep PrimeVue's English default
    expect(locale.aria?.zoomIn).toBe(defaultOptions.locale?.aria?.zoomIn)
  })

  it('applies a locale to vue-i18n, <html lang> and PrimeVue', () => {
    const config: PrimeVueConfiguration = {}
    applyLocale('es', config)
    expect(i18n.global.locale.value).toBe('es')
    expect(document.documentElement.lang).toBe('es')
    expect(config.locale?.today).toBe('Hoy')
  })
})
