<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Check, Circle, CircleDot } from 'lucide-vue-next'
import type { Miniature } from '@/api/workbench'

// The kit's miniatures with their status; tap to select one or several, then change
// the status in bulk (03-workbench, screen 3). Always shown, even for one miniature.
defineProps<{ miniatures: Miniature[] }>()
const selected = defineModel<number[]>('selected', { required: true })

const { t } = useI18n()
const icon = (status: Miniature['status']) =>
  status === 'done' ? Check : status === 'in_box' ? Circle : CircleDot

function toggle(id: number) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((s) => s !== id)
    : [...selected.value, id]
}
</script>

<template>
  <ul class="list-reset miniature-strip" :aria-label="t('workbench.kit.miniatures')">
    <li v-for="miniature in miniatures" :key="miniature.id">
      <button
        type="button"
        class="miniature-strip__chip"
        :class="[
          `miniature-strip__chip--${miniature.status}`,
          { 'miniature-strip__chip--selected': selected.includes(miniature.id) },
        ]"
        :aria-pressed="selected.includes(miniature.id)"
        :title="t(`statuses.${miniature.status}`)"
        :data-test="`miniature-${miniature.id}`"
        @click="toggle(miniature.id)"
      >
        <component :is="icon(miniature.status)" :size="16" aria-hidden="true" />
        <span>{{ miniature.name }}</span>
        <span class="miniature-strip__status">{{ t(`statuses.${miniature.status}`) }}</span>
      </button>
    </li>
  </ul>
</template>

<style scoped>
.miniature-strip {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
  padding-bottom: 0.25rem;
}

.miniature-strip__chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 4.5rem;
  min-height: 3.5rem;
  padding: 0.375rem 0.5rem;
  color: var(--app-text);
  font: inherit;
  font-size: 0.875rem;
  background: var(--app-nav-background);
  border: 2px solid var(--app-border);
  border-radius: 0.75rem;
  cursor: pointer;
}

.miniature-strip__chip--done {
  color: var(--p-green-500);
}

.miniature-strip__chip--selected {
  border-color: var(--app-accent);
}

.miniature-strip__status {
  color: var(--app-text-muted);
  font-size: 0.6875rem;
  white-space: nowrap;
}
</style>
