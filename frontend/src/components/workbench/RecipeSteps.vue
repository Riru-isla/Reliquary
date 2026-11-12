<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { Recipe } from '@/api/workbench'
import MixLine from './MixLine.vue'

// A recipe's steps in large, readable text ("Step 1, Step 2…"), for reading at the
// desk at a glance (03-workbench, painting screen principles).
defineProps<{ recipe: Recipe }>()
const { t } = useI18n()
</script>

<template>
  <ol class="list-reset recipe-steps">
    <li v-for="(step, index) in recipe.steps" :key="step.id" class="recipe-steps__step">
      <span class="recipe-steps__number">{{ index + 1 }}</span>
      <div class="recipe-steps__body">
        <span v-if="step.description" class="recipe-steps__description">{{
          step.description
        }}</span>
        <MixLine :paints="step.paints" :unit="step.mix_unit" />
        <span v-if="step.notes" class="muted recipe-steps__notes">{{ step.notes }}</span>
      </div>
    </li>
    <li v-if="!recipe.steps.length" class="muted">{{ t('workbench.recipe.noSteps') }}</li>
  </ol>
</template>

<style scoped>
.recipe-steps {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.recipe-steps__step {
  display: flex;
  gap: 0.75rem;
}

.recipe-steps__number {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 1.75rem;
  height: 1.75rem;
  color: var(--app-text-muted);
  font-weight: 700;
  border: 1px solid var(--app-border);
  border-radius: 999px;
}

.recipe-steps__body {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.recipe-steps__description {
  color: var(--app-text-muted);
  font-size: 0.8125rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.recipe-steps__notes {
  font-size: 0.875rem;
}
</style>
