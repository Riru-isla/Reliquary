<script setup lang="ts">
import { Image as ImageIcon } from 'lucide-vue-next'

// A model's photo thumbnail, or a placeholder when it has none.
withDefaults(defineProps<{ src: string | null; size?: number }>(), { size: 48 })
</script>

<template>
  <img
    v-if="src"
    :src="src"
    alt=""
    class="model-thumb"
    :style="{ width: `${size}px`, height: `${size}px` }"
    loading="lazy"
  />
  <span
    v-else
    class="model-thumb model-thumb--empty"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <ImageIcon :size="Math.round(size / 2.5)" aria-hidden="true" />
  </span>
</template>

<style scoped>
.model-thumb {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  object-fit: cover;
  border-radius: 0.5rem;
}

.model-thumb--empty {
  color: var(--app-text-muted);
  background: var(--p-content-hover-background);
}
</style>
