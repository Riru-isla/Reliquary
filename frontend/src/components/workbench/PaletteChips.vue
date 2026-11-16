<script setup lang="ts">
import type { PaletteEntry } from '@/api/armies'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'

// An army's palette: each colour with its swatch (paints) or name ("cream"), and role.
defineProps<{ palette: PaletteEntry[] }>()
</script>

<template>
  <ul class="list-reset palette" data-test="palette">
    <li v-for="entry in palette" :key="entry.id" class="palette__entry">
      <PaintSwatch :hex="entry.paint?.hex ?? null" :size="20" />
      <span class="palette__name">{{ entry.paint?.name ?? entry.label }}</span>
      <span v-if="entry.role" class="muted palette__role">{{ entry.role }}</span>
    </li>
  </ul>
</template>

<style scoped>
.palette {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.palette__entry {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.75rem 0.25rem 0.375rem;
  border: 1px solid var(--app-border);
  border-radius: 999px;
}

.palette__name {
  font-weight: 600;
}

.palette__role {
  font-size: 0.8125rem;
}
</style>
