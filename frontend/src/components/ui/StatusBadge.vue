<script setup lang="ts">
import Tag from 'primevue/tag'

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warn' | 'danger'

// A small colored label for a status ("Stub", "Owned", "Done"…). The label is
// already translated by the caller; the tone maps to PrimeVue's theme colors.
const props = withDefaults(defineProps<{ label: string; tone?: BadgeTone }>(), { tone: 'neutral' })

const SEVERITY: Record<BadgeTone, string> = {
  neutral: 'secondary',
  info: 'info',
  success: 'success',
  warn: 'warn',
  danger: 'danger',
}
</script>

<template>
  <Tag :value="props.label" :severity="SEVERITY[props.tone]" rounded class="status-badge" />
</template>

<style scoped>
.status-badge {
  font-size: 0.75rem;
}
</style>
