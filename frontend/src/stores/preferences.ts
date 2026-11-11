import { defineStore } from 'pinia'
import { ref } from 'vue'
import { readSetting, writeSetting } from '@/utils/storage'
import { DARK_MODE_CLASS } from '@/theme/preset'

export type Theme = 'dark' | 'light'

const THEME_KEY = 'reliquary.theme'

// Dark is the default; the choice is remembered per device.
export function savedTheme(): Theme {
  return readSetting(THEME_KEY) === 'light' ? 'light' : 'dark'
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement) {
  root.classList.toggle(DARK_MODE_CLASS, theme === 'dark')
}

export const usePreferencesStore = defineStore('preferences', () => {
  const theme = ref<Theme>(savedTheme())

  function setTheme(value: Theme) {
    theme.value = value
    writeSetting(THEME_KEY, value)
    applyTheme(value)
  }

  return { theme, setTheme }
})
