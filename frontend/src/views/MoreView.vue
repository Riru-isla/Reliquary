<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import PageHeader from '@/components/ui/PageHeader.vue'
import { nativeLanguageName } from '@/i18n'
import { useLocale } from '@/i18n/locale'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore, type Theme } from '@/stores/preferences'

// Temporary home for settings until module 07 (Data & Settings) exists.
const { t } = useI18n()
const auth = useAuthStore()
const preferences = usePreferencesStore()
const router = useRouter()
const { locale, locales, setLocale } = useLocale()

const themeOptions = computed(() => [
  { value: 'dark' as Theme, label: t('more.themeDark') },
  { value: 'light' as Theme, label: t('more.themeLight') },
])
const languageOptions = locales.map((code) => ({ value: code, label: nativeLanguageName(code) }))

async function signOut() {
  await auth.logout()
  await router.replace({ name: 'login' })
}
</script>

<template>
  <PageHeader :title="t('more.title')" />

  <section class="more__section">
    <h2 class="more__heading">{{ t('more.appearance') }}</h2>
    <div class="more__row">
      <span id="theme-label">{{ t('more.theme') }}</span>
      <SelectButton
        :model-value="preferences.theme"
        :options="themeOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        aria-labelledby="theme-label"
        data-test="theme"
        @update:model-value="preferences.setTheme"
      />
    </div>
    <div class="more__row">
      <span id="language-label">{{ t('more.language') }}</span>
      <Select
        :model-value="locale"
        :options="languageOptions"
        option-label="label"
        option-value="value"
        aria-labelledby="language-label"
        data-test="language"
        @update:model-value="setLocale"
      />
    </div>
  </section>

  <section class="more__section">
    <h2 class="more__heading">{{ t('more.collectionSection') }}</h2>
    <RouterLink :to="{ name: 'games-factions' }" class="more__link" data-test="games-link">
      {{ t('collection.hierarchy.title') }}
    </RouterLink>
  </section>

  <section class="more__section">
    <h2 class="more__heading">{{ t('more.paintsSection') }}</h2>
    <RouterLink :to="{ name: 'paint-catalog' }" class="more__link" data-test="paint-catalog-link">
      {{ t('paints.catalog.title') }}
    </RouterLink>
  </section>

  <section class="more__section">
    <h2 class="more__heading">{{ t('more.account') }}</h2>
    <p v-if="auth.user" class="more__muted">
      {{ t('more.signedInAs', { email: auth.user.email_address }) }}
    </p>
    <Button
      :label="t('auth.logout')"
      severity="secondary"
      outlined
      data-test="logout"
      @click="signOut"
    />
  </section>
</template>

<style scoped>
.more__section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  border-bottom: 1px solid var(--app-border);
}

.more__heading {
  margin: 0;
  color: var(--app-text-muted);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.more__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.more__link {
  color: var(--app-text);
  text-decoration: none;
}

.more__muted {
  margin: 0;
  color: var(--app-text-muted);
}
</style>
