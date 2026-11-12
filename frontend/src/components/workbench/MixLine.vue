<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SelectButton from 'primevue/selectbutton'
import type { MixUnit, StepPaint } from '@/api/workbench'
import { exactRatio, formatMix, isAwkward, simpleRatio } from '@/utils/mix'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'

// One recipe step's paints. A single paint is a plain step; several are a mix, shown
// in the unit it was entered in, convertible to the others (03-workbench, "Mixes").
const props = defineProps<{ paints: StepPaint[]; unit: MixUnit | null }>()

const { t } = useI18n()
const isMix = computed(() => props.paints.length > 1 && props.paints.every((p) => p.amount))
const shownUnit = ref<MixUnit>(props.unit ?? 'parts')
const amounts = computed(() => props.paints.map((p) => p.amount ?? 0))
const formatted = computed(() => formatMix(amounts.value, shownUnit.value))
const awkward = computed(
  () => isMix.value && shownUnit.value === 'parts' && isAwkward(amounts.value),
)
const units = computed(() =>
  (['drops', 'parts', 'percent'] as const).map((value) => ({
    value,
    label: t(`workbench.recipe.units.${value}`),
  })),
)

function label(index: number) {
  const value = formatted.value[index]
  // "1 drop", "2 drops" (pluralized on the amount).
  return shownUnit.value === 'drops'
    ? t('workbench.mix.drops', { amount: value }, Number(value) === 1 ? 1 : 2)
    : value
}
</script>

<template>
  <div class="mix-line">
    <ul class="list-reset mix-line__paints">
      <li v-for="(entry, index) in paints" :key="index" class="mix-line__paint">
        <PaintSwatch :hex="entry.paint.hex" :size="20" />
        <span v-if="isMix" class="mix-line__amount" data-test="mix-amount">{{ label(index) }}</span>
        <span>{{ entry.paint.name }}</span>
        <span class="muted mix-line__brand">{{ entry.paint.brand }}</span>
      </li>
    </ul>
    <div v-if="isMix" class="mix-line__convert">
      <span v-if="awkward" class="muted" data-test="mix-simple">
        {{ t('workbench.mix.exactly', { ratio: exactRatio(amounts).join(' : ') }) }},
        {{ t('workbench.mix.about', { ratio: simpleRatio(amounts).join(' : ') }) }}
      </span>
      <SelectButton
        v-model="shownUnit"
        :options="units"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        :aria-label="t('workbench.mix.showAs')"
        size="small"
        data-test="mix-unit"
      />
    </div>
  </div>
</template>

<style scoped>
.mix-line {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.mix-line__paints {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.mix-line__paint {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.0625rem;
}

.mix-line__amount {
  min-width: 3.5rem;
  color: var(--app-accent);
  font-weight: 700;
}

.mix-line__brand {
  font-size: 0.8125rem;
}

.mix-line__convert {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
}
</style>
