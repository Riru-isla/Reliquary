<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { visibleTabs } from '@/navigation/tabs'

// Bottom tab bar on phones, side rail on wider screens (same links, CSS decides).
const { t } = useI18n()
const tabs = visibleTabs()
</script>

<template>
  <nav class="app-nav" :aria-label="t('nav.main')">
    <RouterLink
      v-for="tab in tabs"
      :key="tab.name"
      :to="{ name: tab.name }"
      class="app-nav__link"
      active-class="app-nav__link--active"
    >
      <component :is="tab.icon" :size="24" aria-hidden="true" />
      <span class="app-nav__label">{{ t(tab.labelKey) }}</span>
    </RouterLink>
  </nav>
</template>

<style scoped>
.app-nav {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 10;
  display: flex;
  height: calc(var(--app-nav-height) + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--app-nav-background);
  border-top: 1px solid var(--app-border);
}

.app-nav__link {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  color: var(--app-text-muted);
  font-size: 0.75rem;
  text-decoration: none;
}

.app-nav__link--active {
  color: var(--app-accent);
}

@media (min-width: 768px) {
  .app-nav {
    top: 0;
    right: auto;
    flex-direction: column;
    justify-content: flex-start;
    gap: 0.5rem;
    width: var(--app-rail-width);
    height: auto;
    padding: 1rem 0;
    border-top: none;
    border-right: 1px solid var(--app-border);
  }

  .app-nav__link {
    flex: none;
    height: 4.5rem;
  }
}
</style>
