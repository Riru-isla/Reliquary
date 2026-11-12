<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import type { SchemePart } from '@/api/workbench'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import PinEditor from './PinEditor.vue'
import RecipeSteps from './RecipeSteps.vue'

// The painting screen's parts tree (03-workbench, screen 3): each part shows its
// recipe name and swatches; tapping expands the steps. A part's photo shows numbered
// pins for its child parts; tapping a pin opens that part.
const props = defineProps<{
  parts: SchemePart[]
  parentId: number
  expanded: number[]
  depth?: number
}>()
const emit = defineEmits<{ toggle: [number] }>()

const { t } = useI18n()
const children = computed(() => props.parts.filter((part) => part.parent_id === props.parentId))
const childrenOf = (id: number) => props.parts.filter((part) => part.parent_id === id)
const swatches = (part: SchemePart) =>
  [
    ...new Map(
      (part.recipe?.steps ?? []).flatMap((s) => s.paints).map((p) => [p.paint.id, p.paint.hex]),
    ).values(),
  ].filter(Boolean) as string[]
const pinsFor = (part: SchemePart, photoIndex: number) =>
  (part.photos[photoIndex]?.pins ?? []).map((pin) => ({
    key: pin.scheme_part_id,
    label: String(childrenOf(part.id).findIndex((c) => c.id === pin.scheme_part_id) + 1),
    x: pin.x,
    y: pin.y,
  }))
</script>

<template>
  <ul class="list-reset parts-tree" :class="{ 'parts-tree--nested': (depth ?? 0) > 0 }">
    <li
      v-for="(part, index) in children"
      :key="part.id"
      class="parts-tree__item"
      :data-test="`part-${part.id}`"
    >
      <button
        type="button"
        class="parts-tree__row"
        :aria-expanded="expanded.includes(part.id)"
        @click="emit('toggle', part.id)"
      >
        <component
          :is="expanded.includes(part.id) ? ChevronDown : ChevronRight"
          :size="18"
          aria-hidden="true"
        />
        <span class="parts-tree__number">{{ index + 1 }}</span>
        <span class="parts-tree__name">{{ part.name }}</span>
        <span class="parts-tree__recipe">
          <PaintSwatch v-for="hex in swatches(part).slice(0, 4)" :key="hex" :hex="hex" :size="14" />
          <span :class="{ muted: !part.recipe }">{{
            part.recipe?.name ?? (childrenOf(part.id).length ? '' : t('workbench.kit.noRecipe'))
          }}</span>
        </span>
      </button>
      <div v-if="expanded.includes(part.id)" class="parts-tree__detail">
        <RecipeSteps v-if="part.recipe" :recipe="part.recipe" />
        <PinEditor
          v-for="(photo, photoIndex) in part.photos"
          :key="photo.id"
          :src="photo.urls.medium"
          :alt="part.name"
          :pins="pinsFor(part, photoIndex)"
          @select="(key) => emit('toggle', key)"
        />
        <PartsTree
          v-if="childrenOf(part.id).length"
          :parts="parts"
          :parent-id="part.id"
          :expanded="expanded"
          :depth="(depth ?? 0) + 1"
          @toggle="(id) => emit('toggle', id)"
        />
      </div>
    </li>
  </ul>
</template>

<style scoped>
.parts-tree {
  display: flex;
  flex-direction: column;
}

.parts-tree--nested {
  padding-left: 0.75rem;
  border-left: 1px solid var(--app-border);
}

.parts-tree__row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.5rem 0;
  color: var(--app-text);
  font: inherit;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid var(--app-border);
  cursor: pointer;
}

.parts-tree__number {
  color: var(--app-accent);
  font-weight: 700;
}

.parts-tree__name {
  font-size: 1.125rem;
  font-weight: 600;
}

.parts-tree__recipe {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
  margin-left: auto;
  font-size: 0.875rem;
  text-align: right;
}

.parts-tree__detail {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem 0 0.75rem 1.5rem;
}
</style>
