<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { Check, Circle, CircleDot } from 'lucide-vue-next'
import type { Miniature, MiniatureCard } from '@/api/workbench'

type Item = Pick<Miniature, 'id' | 'name' | 'status'> &
  Partial<Pick<Miniature, 'photos'> & Pick<MiniatureCard, 'thumbnail_url'>>

// The kit's miniatures with their status (and photo, when they have one).
// On the painting screen: tap to select one or several, then change the status in
// bulk (03-workbench, screen 3). With `linkTo` (the project screen) each one is a
// link instead, opening it on the painting screen.
const props = defineProps<{ miniatures: Item[]; linkTo?: (miniature: Item) => RouteLocationRaw }>()
const selected = defineModel<number[]>('selected', { default: () => [] })

const { t } = useI18n()
const icon = (status: Miniature['status']) =>
  status === 'done' ? Check : status === 'in_box' ? Circle : CircleDot
const thumb = (miniature: Item) =>
  miniature.thumbnail_url ?? miniature.photos?.[0]?.urls.thumb ?? null

function toggle(id: number) {
  selected.value = selected.value.includes(id)
    ? selected.value.filter((s) => s !== id)
    : [...selected.value, id]
}
</script>

<template>
  <ul class="list-reset miniature-strip" :aria-label="t('workbench.kit.miniatures')">
    <li v-for="miniature in miniatures" :key="miniature.id">
      <component
        :is="props.linkTo ? RouterLink : 'button'"
        v-bind="
          props.linkTo
            ? { to: props.linkTo(miniature) }
            : { type: 'button', 'aria-pressed': selected.includes(miniature.id) }
        "
        class="miniature-strip__chip"
        :class="[
          `miniature-strip__chip--${miniature.status}`,
          { 'miniature-strip__chip--selected': selected.includes(miniature.id) },
        ]"
        :title="t(`statuses.${miniature.status}`)"
        :data-test="`miniature-${miniature.id}`"
        @click="props.linkTo || toggle(miniature.id)"
      >
        <img
          v-if="thumb(miniature)"
          :src="thumb(miniature)!"
          alt=""
          loading="lazy"
          class="miniature-strip__photo"
        />
        <component :is="icon(miniature.status)" v-else :size="16" aria-hidden="true" />
        <span>{{ miniature.name }}</span>
        <span class="miniature-strip__status">{{ t(`statuses.${miniature.status}`) }}</span>
      </component>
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
  text-decoration: none;
  background: var(--app-nav-background);
  border: 2px solid var(--app-border);
  border-radius: 0.75rem;
  cursor: pointer;
}

a.miniature-strip__chip:hover,
a.miniature-strip__chip:focus-visible {
  border-color: var(--app-text-muted);
}

.miniature-strip__chip--done {
  color: var(--p-green-500);
}

.miniature-strip__chip--selected {
  border-color: var(--app-accent);
}

.miniature-strip__photo {
  width: 2.5rem;
  height: 2.5rem;
  object-fit: cover;
  border-radius: 0.375rem;
}

.miniature-strip__status {
  color: var(--app-text-muted);
  font-size: 0.6875rem;
  white-space: nowrap;
}
</style>
