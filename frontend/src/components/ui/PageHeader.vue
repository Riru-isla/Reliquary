<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'

export interface Crumb {
  label: string
  to: RouteLocationRaw
}

// Top of every screen: optional back link, title, and actions on the right. With
// `crumbs`, the levels above the screen come first as links ("Exodite box ›
// Eldar dragon riders ›") and the title is the current, not clickable, level.
defineProps<{
  title: string
  backTo?: RouteLocationRaw
  crumbs?: Crumb[]
}>()

const { t } = useI18n()
</script>

<template>
  <header class="page-header">
    <RouterLink v-if="backTo" :to="backTo" class="page-header__back" :aria-label="t('common.back')">
      <ChevronLeft :size="24" aria-hidden="true" />
    </RouterLink>
    <div v-if="crumbs?.length" class="page-header__heading">
      <nav :aria-label="t('common.breadcrumb')" class="page-header__crumbs">
        <template v-for="crumb in crumbs" :key="crumb.label">
          <RouterLink :to="crumb.to" class="page-header__crumb">{{ crumb.label }}</RouterLink>
          <ChevronRight :size="14" class="page-header__separator" aria-hidden="true" />
        </template>
      </nav>
      <h1 class="page-header__title">{{ title }}</h1>
    </div>
    <h1 v-else class="page-header__title">{{ title }}</h1>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.page-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3.5rem;
  padding: 0.5rem 1rem;
}

.page-header__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-left: -0.75rem;
  color: var(--app-text);
  border-radius: 999px;
}

.page-header__title {
  flex: 1;
  margin: 0;
  font-size: 1.375rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.page-header__heading {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.5rem;
  min-width: 0;
}

.page-header__heading .page-header__title {
  flex: 0 1 auto;
}

.page-header__crumbs {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 0.5rem;
  min-width: 0;
  font-size: 1rem;
}

.page-header__crumb {
  color: var(--app-text-muted);
  text-decoration: none;
}

.page-header__crumb:hover,
.page-header__crumb:focus-visible {
  color: var(--app-text);
  text-decoration: underline;
}

.page-header__separator {
  align-self: center;
  flex-shrink: 0;
  color: var(--app-text-muted);
}

.page-header__actions {
  display: flex;
  gap: 0.5rem;
}
</style>
