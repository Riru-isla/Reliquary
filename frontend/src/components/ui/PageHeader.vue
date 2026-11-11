<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ChevronLeft } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'

// Top of every screen: optional back link, title, and actions on the right.
defineProps<{
  title: string
  backTo?: RouteLocationRaw
}>()

const { t } = useI18n()
</script>

<template>
  <header class="page-header">
    <RouterLink v-if="backTo" :to="backTo" class="page-header__back" :aria-label="t('common.back')">
      <ChevronLeft :size="24" aria-hidden="true" />
    </RouterLink>
    <h1 class="page-header__title">{{ title }}</h1>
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

.page-header__actions {
  display: flex;
  gap: 0.5rem;
}
</style>
