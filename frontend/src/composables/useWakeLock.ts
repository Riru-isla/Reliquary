import { onBeforeUnmount, onMounted } from 'vue'

interface WakeLockSentinel {
  release: () => Promise<void>
}
interface WakeLockNavigator {
  wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinel> }
}

// Keeps the screen awake while a screen is open (03-workbench, painting screen:
// the phone shouldn't lock mid-painting). Browsers drop the lock when the page is
// hidden, so it's requested again when the page comes back. Silently does nothing
// where the Wake Lock API isn't available.
export function useWakeLock() {
  let sentinel: WakeLockSentinel | null = null

  async function request() {
    try {
      sentinel = (await (navigator as WakeLockNavigator).wakeLock?.request('screen')) ?? null
    } catch {
      sentinel = null
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'visible') void request()
  }

  onMounted(() => {
    void request()
    document.addEventListener('visibilitychange', onVisibility)
  })

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    void sentinel?.release().catch(() => {})
    sentinel = null
  })
}
