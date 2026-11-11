// Per-device settings (theme, language). Storage can be unavailable (private
// mode, blocked site data), so every access is guarded and falls back quietly.
export function readSetting(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeSetting(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Not saved; the setting still applies for this visit.
  }
}
