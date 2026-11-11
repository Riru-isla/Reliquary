<script setup lang="ts">
import type { Component } from 'vue'

// Shown when a list has nothing to show yet, with an optional call to action.
defineProps<{
  title: string
  description?: string
  icon?: Component
}>()
</script>

<template>
  <section class="empty-state">
    <component :is="icon" v-if="icon" class="empty-state__icon" :size="48" aria-hidden="true" />
    <h2 class="empty-state__title">{{ title }}</h2>
    <p v-if="description" class="empty-state__description">{{ description }}</p>
    <div v-if="$slots.default" class="empty-state__action">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 3rem 1.5rem;
  text-align: center;
}

.empty-state__icon {
  color: var(--app-text-muted);
  margin-bottom: 0.5rem;
}

.empty-state__title {
  margin: 0;
  font-size: 1.125rem;
  font-weight: 600;
}

.empty-state__description {
  margin: 0;
  max-width: 22rem;
  color: var(--app-text-muted);
}

.empty-state__action {
  margin-top: 1rem;
}
</style>
