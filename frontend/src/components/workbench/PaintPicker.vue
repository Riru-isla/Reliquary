<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import { listPaints, type Paint } from '@/api/paints'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'

// Search Paint Vault for a recipe step, owned and not-owned paints alike, with the
// owned ones marked (03-workbench, scheme editor).
defineProps<{ inputId: string }>()
const emit = defineEmits<{ select: [Paint] }>()

const { t } = useI18n()
const query = ref<Paint | string>('')
const suggestions = ref<Paint[]>([])

async function complete(event: { query: string }) {
  suggestions.value = (await listPaints({ q: event.query.trim() })).data
}

function pick(paint: Paint) {
  emit('select', paint)
  query.value = ''
}
</script>

<template>
  <AutoComplete
    v-model="query"
    :input-id="inputId"
    :suggestions="suggestions"
    option-label="name"
    :placeholder="t('workbench.recipe.searchPaint')"
    fluid
    @complete="complete"
    @option-select="(event: { value: Paint }) => pick(event.value)"
  >
    <template #option="{ option }">
      <span class="paint-picker__option">
        <PaintSwatch :hex="option.hex" :size="16" />
        <span>{{ option.name }}</span>
        <span class="muted">{{
          [option.brand.name, option.range?.name].filter(Boolean).join(' › ')
        }}</span>
        <span class="paint-picker__owned" :class="{ muted: !option.owned?.quantity }">
          {{
            option.owned?.quantity
              ? t('workbench.recipe.owned', { count: option.owned.quantity })
              : t('workbench.recipe.notOwned')
          }}
        </span>
      </span>
    </template>
  </AutoComplete>
</template>

<style scoped>
.paint-picker__option {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.paint-picker__owned {
  margin-left: auto;
  font-size: 0.8125rem;
}
</style>
