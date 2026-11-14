<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import AttentionBell from '@/components/AttentionBell.vue'
import { visibleTabs } from '@/navigation/tabs'

// Bottom tab bar on phones, side rail on wider screens (same links, CSS decides).
// On the rail, More sits at the bottom with the attention bell to its right; on phones the
// bar is unchanged for now and has no bell (01-collection, "attention bell").
const { t } = useI18n()
const tabs = visibleTabs()
const mainTabs = computed(() => tabs.filter((tab) => tab.name !== 'more'))
const moreTab = computed(() => tabs.find((tab) => tab.name === 'more'))
</script>

<template>
  <nav class="app-nav" :aria-label="t('nav.main')">
    <div class="app-nav__group">
      <RouterLink
        v-for="tab in mainTabs"
        :key="tab.name"
        :to="{ name: tab.name }"
        class="app-nav__link"
        active-class="app-nav__link--active"
      >
        <component :is="tab.icon" :size="24" aria-hidden="true" />
        <span class="app-nav__label">{{ t(tab.labelKey) }}</span>
      </RouterLink>
    </div>
    <div class="app-nav__group app-nav__footer">
      <RouterLink
        v-if="moreTab"
        :to="{ name: moreTab.name }"
        class="app-nav__link"
        active-class="app-nav__link--active"
      >
        <component :is="moreTab.icon" :size="24" aria-hidden="true" />
        <span class="app-nav__label">{{ t(moreTab.labelKey) }}</span>
      </RouterLink>
      <AttentionBell class="app-nav__bell" />
    </div>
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

/* Phones: the groups don't exist for layout, every link is one tab. */
.app-nav__group {
  display: contents;
}

.app-nav__bell {
  display: none;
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
    justify-content: space-between;
    width: var(--app-rail-width);
    height: auto;
    padding: 1rem 0;
    border-top: none;
    border-right: 1px solid var(--app-border);
  }

  .app-nav__group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .app-nav__link {
    flex: none;
    height: 4.5rem;
  }

  /* More (left) and the bell (right) share the bottom row. */
  .app-nav__footer {
    flex-direction: row;
    justify-content: space-evenly;
    gap: 0;
  }

  .app-nav__footer .app-nav__link,
  .app-nav__bell {
    display: flex;
    flex: 1;
    height: 3.5rem;
  }
}
</style>
