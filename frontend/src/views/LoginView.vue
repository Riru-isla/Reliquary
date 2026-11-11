<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Password from 'primevue/password'
import { errorMessageKey } from '@/api/client'
import { useAuthStore } from '@/stores/auth'

const LOGIN_ERRORS = [
  'invalid_credentials',
  'rate_limited',
  'network_error',
  'server_error',
] as const

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const submitting = ref(false)
const errorKey = ref<string | null>(null)

// Only follow in-app redirects ("/collection"), never full URLs.
function redirectTarget(): string {
  const redirect = route.query.redirect
  return typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')
    ? redirect
    : '/'
}

async function submit() {
  submitting.value = true
  errorKey.value = null
  try {
    await auth.login(email.value.trim(), password.value)
    await router.replace(redirectTarget())
  } catch (error) {
    errorKey.value = errorMessageKey(error, LOGIN_ERRORS)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="login">
    <form class="login__card" novalidate @submit.prevent="submit">
      <p class="login__brand">{{ t('common.appName') }}</p>
      <h1 class="login__title">{{ t('auth.login.title') }}</h1>
      <p class="login__subtitle">{{ t('auth.login.subtitle') }}</p>

      <Message v-if="errorKey" severity="error" role="alert">{{ t(errorKey) }}</Message>

      <label class="login__field">
        <span>{{ t('auth.login.email') }}</span>
        <InputText
          v-model="email"
          name="email"
          type="email"
          autocomplete="username"
          inputmode="email"
          required
          fluid
        />
      </label>

      <label class="login__field">
        <span>{{ t('auth.login.password') }}</span>
        <Password
          v-model="password"
          name="password"
          :feedback="false"
          toggle-mask
          autocomplete="current-password"
          required
          fluid
        />
      </label>

      <Button
        type="submit"
        :label="t('auth.login.submit')"
        :loading="submitting"
        :disabled="!email || !password"
        fluid
      />
    </form>
  </main>
</template>

<style scoped>
.login {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100dvh;
  padding: 1.5rem;
}

.login__card {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
  max-width: 24rem;
}

.login__brand {
  margin: 0;
  color: var(--app-accent);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.login__title {
  margin: 0;
  font-size: 1.75rem;
}

.login__subtitle {
  margin: -0.5rem 0 0.5rem;
  color: var(--app-text-muted);
}

.login__field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  font-size: 0.875rem;
}
</style>
