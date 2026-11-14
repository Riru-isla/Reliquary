<script setup lang="ts">
// The small yellow dot next to a field that still needs filling in (01-collection,
// "attention bell"). The hint explains why, on hover or keyboard focus.
defineProps<{ hint: string }>()
</script>

<template>
  <span
    v-tooltip.top="hint"
    class="attention-dot"
    role="img"
    :aria-label="hint"
    tabindex="0"
    data-test="attention-dot"
  />
</template>

<style scoped>
.attention-dot {
  display: inline-block;
  flex: none;
  width: 0.5rem;
  height: 0.5rem;
  margin-inline: 0.375rem;
  vertical-align: middle;
  background: var(--app-attention);
  border-radius: 50%;
  cursor: help;
}

.attention-dot:focus-visible {
  outline: 2px solid var(--app-attention);
  outline-offset: 2px;
}
</style>
