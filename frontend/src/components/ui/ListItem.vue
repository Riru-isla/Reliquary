<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

// One row in a list: optional thumbnail, title, subtitle and trailing content.
// With `to`, the whole row is a link with a large tap target.
const props = defineProps<{
  title: string
  subtitle?: string
  to?: RouteLocationRaw
}>()

const tag = computed(() => (props.to ? RouterLink : 'div'))
</script>

<template>
  <component :is="tag" :to="props.to" class="list-item" :class="{ 'list-item--link': props.to }">
    <div v-if="$slots.leading" class="list-item__leading">
      <slot name="leading" />
    </div>
    <div class="list-item__body">
      <span class="list-item__title">{{ props.title }}</span>
      <span v-if="props.subtitle" class="list-item__subtitle">{{ props.subtitle }}</span>
    </div>
    <div v-if="$slots.trailing" class="list-item__trailing">
      <slot name="trailing" />
    </div>
  </component>
</template>

<style scoped>
.list-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.5rem;
  padding: 0.625rem 1rem;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--app-border);
}

.list-item--link:active {
  background: var(--p-content-hover-background);
}

.list-item__leading {
  flex-shrink: 0;
}

.list-item__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.list-item__title,
.list-item__subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-item__subtitle {
  font-size: 0.875rem;
  color: var(--app-text-muted);
}

.list-item__trailing {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
}
</style>
