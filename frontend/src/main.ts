import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import Tooltip from 'primevue/tooltip'

import App from './App.vue'
import { setUnauthorizedHandler } from './api/client'
import { i18n } from './i18n'
import { applyLocale } from './i18n/locale'
import { createAppRouter } from './router'
import { useAuthStore } from './stores/auth'
import { applyTheme, savedTheme } from './stores/preferences'
import { DARK_MODE_CLASS, ReliquaryPreset } from './theme/preset'

applyTheme(savedTheme())

const app = createApp(App)
const router = createAppRouter()

app.use(createPinia())
app.use(i18n)
app.use(PrimeVue, {
  theme: { preset: ReliquaryPreset, options: { darkModeSelector: `.${DARK_MODE_CLASS}` } },
})
app.use(ToastService)
app.use(ConfirmationService)
app.directive('tooltip', Tooltip)
app.use(router)

applyLocale(i18n.global.locale.value, app.config.globalProperties.$primevue.config)

// Any 401 (an expired session): forget the user and go to the login screen.
setUnauthorizedHandler(() => {
  useAuthStore().clear()
  const current = router.currentRoute.value
  if (!current.meta.public) {
    void router.push({ name: 'login', query: { redirect: current.fullPath } })
  }
})

app.mount('#app')
