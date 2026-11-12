<script setup lang="ts">
// A paint's approximate color. Shown only when the paint has a hex value
// (02-paint-vault, decision 6: never guessed or fetched).
withDefaults(defineProps<{ hex: string | null; size?: number }>(), { size: 28 })
</script>

<template>
  <span
    v-if="hex"
    class="paint-swatch"
    :style="{ background: hex, width: `${size}px`, height: `${size}px` }"
    :title="hex"
    aria-hidden="true"
  />
</template>

<style scoped>
.paint-swatch {
  display: inline-block;
  flex-shrink: 0;
  border: 1px solid var(--app-border);
  border-radius: 999px;
}
</style>
