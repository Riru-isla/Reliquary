import { describe, expect, it } from 'vitest'
import en from '@/locales/en.json'
import es from '@/locales/es.json'

// Safety net for forgotten translations: every locale has every key en.json has.
const LOCALES: Record<string, unknown> = { es }

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [prefix]
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('locale files', () => {
  const english = keysOf(en)

  it.each(Object.keys(LOCALES))('%s has every key from en.json', (code) => {
    const missing = english.filter((key) => !keysOf(LOCALES[code]).includes(key))
    expect(missing).toEqual([])
  })

  it.each(Object.keys(LOCALES))('%s has no keys that en.json lacks', (code) => {
    const extra = keysOf(LOCALES[code]).filter((key) => !english.includes(key))
    expect(extra).toEqual([])
  })

  it('has no empty strings', () => {
    for (const [code, messages] of Object.entries({ en, ...LOCALES })) {
      const empty = keysOf(messages).filter((key) => {
        const value = key
          .split('.')
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages)
        return value === ''
      })
      expect({ code, empty }).toEqual({ code, empty: [] })
    }
  })
})
