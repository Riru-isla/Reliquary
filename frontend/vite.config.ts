import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import { VitePWA } from 'vite-plugin-pwa'

import { THEME_COLOR } from './src/theme/preset.ts'

// The browser only ever talks to one origin: /api and the photo files
// (/rails/active_storage) go to Rails, in dev and preview.
const railsTarget = { target: process.env.API_URL ?? 'http://127.0.0.1:3200', changeOrigin: false }
const apiProxy = { '/api': railsTarget, '/rails/active_storage': railsTarget }

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    // The DevTools button floats over the bottom tab bar on phones, so it's opt-in:
    // VITE_DEVTOOLS=1 bin/dev
    ...(process.env.VITE_DEVTOOLS ? [vueDevTools()] : []),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Reliquary',
        short_name: 'Reliquary',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the app shell only. API data is never cached (offline data is postponed).
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/rails\//, /^\/up$/],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // 127.0.0.1 so `tailscale serve` can reach it; *.ts.net so Vite accepts requests
  // that arrive through Tailscale (https://<mac>.<tailnet>.ts.net:8443, see README).
  // Scan every source file at startup, so libraries used only by lazy-loaded
  // screens are prepared up front. Otherwise Vite discovers them on first visit
  // and reloads the page, wiping whatever was being typed (dev only).
  // Playwright's own Vite (port 5300) keeps a separate cache from the dev server's.
  cacheDir: process.env.VITE_CACHE_DIR ?? 'node_modules/.vite',
  optimizeDeps: { entries: ['index.html', 'src/**/*.{vue,ts}', '!src/**/__tests__/**'] },
  server: {
    host: '127.0.0.1',
    port: 5200,
    strictPort: true,
    allowedHosts: ['.ts.net'],
    proxy: apiProxy,
  },
  preview: { host: '127.0.0.1', port: 4200, strictPort: true, proxy: apiProxy },
})
