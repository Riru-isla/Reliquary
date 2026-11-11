import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { applyTheme, savedTheme, usePreferencesStore } from '@/stores/preferences'

beforeEach(() => setActivePinia(createPinia()))
afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
  document.documentElement.className = ''
})

describe('theme', () => {
  it('is dark by default', () => {
    expect(savedTheme()).toBe('dark')
    expect(usePreferencesStore().theme).toBe('dark')
  })

  it('remembers the choice per device and applies it to <html>', () => {
    usePreferencesStore().setTheme('light')

    expect(savedTheme()).toBe('light')
    expect(document.documentElement.classList.contains('app-dark')).toBe(false)

    applyTheme('dark')
    expect(document.documentElement.classList.contains('app-dark')).toBe(true)
  })

  it('still works when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const preferences = usePreferencesStore()

    preferences.setTheme('light')

    expect(preferences.theme).toBe('light')
    expect(savedTheme()).toBe('dark')
  })
})
