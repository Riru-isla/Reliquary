<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import { listCatalogItems, type CatalogItem } from '@/api/collection'
import { listSchemes, type SchemeSummary } from '@/api/workbench'

export interface KitInput {
  catalog_item_id: number
  name: string
  quantity: number
  mode: 'squad' | 'individual'
  scheme_id: number | null
}

// "Add models": a model from the collection, how many, and whether to paint them as
// a squad (one card) or one card each (03-workbench, "Squads vs individual miniatures").
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ submit: [KitInput] }>()

const { t } = useI18n()
const model = ref<CatalogItem | null>(null)
const suggestions = ref<CatalogItem[]>([])
const quantity = ref(1)
const mode = ref<'squad' | 'individual'>('squad')
const schemes = ref<SchemeSummary[]>([])
const schemeId = ref<number | null>(null)

const modes = computed(() => [
  { value: 'squad', label: t('workbench.addKit.squad') },
  { value: 'individual', label: t('workbench.addKit.individual') },
])

watch(visible, (open) => {
  if (!open) return
  model.value = null
  quantity.value = 1
  mode.value = 'squad'
  schemes.value = []
  schemeId.value = null
})

watch(model, async (picked) => {
  schemeId.value = null
  schemes.value = picked && typeof picked === 'object' ? await listSchemes(picked.id) : []
})

async function complete(event: { query: string }) {
  suggestions.value = (await listCatalogItems({ q: event.query.trim() })).data
}

function submit() {
  if (!model.value || typeof model.value !== 'object') return
  emit('submit', {
    catalog_item_id: model.value.id,
    name: model.value.name,
    quantity: quantity.value,
    mode: mode.value,
    scheme_id: schemeId.value,
  })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('workbench.addKit.title')"
    modal
    :style="{ width: '26rem' }"
  >
    <form class="form add-kit" data-test="add-kit-form" @submit.prevent="submit">
      <div class="form-field">
        <label for="kit-model">{{ t('workbench.addKit.model') }}</label>
        <AutoComplete
          v-model="model"
          input-id="kit-model"
          :suggestions="suggestions"
          option-label="name"
          force-selection
          fluid
          @complete="complete"
        />
      </div>
      <div class="form-field">
        <label for="kit-quantity">{{ t('workbench.addKit.quantity') }}</label>
        <InputNumber
          v-model="quantity"
          input-id="kit-quantity"
          :min="1"
          :max="100"
          show-buttons
          fluid
        />
      </div>
      <div class="form-field">
        <span id="kit-mode">{{ t('workbench.addKit.mode') }}</span>
        <SelectButton
          v-model="mode"
          :options="modes"
          option-label="label"
          option-value="value"
          :allow-empty="false"
          aria-labelledby="kit-mode"
          data-test="kit-mode"
        />
      </div>
      <div v-if="schemes.length" class="form-field">
        <label for="kit-scheme">{{ t('workbench.addKit.scheme') }}</label>
        <Select
          v-model="schemeId"
          input-id="kit-scheme"
          :options="schemes"
          option-label="name"
          option-value="id"
          :placeholder="t('workbench.addKit.noScheme')"
          show-clear
          fluid
        />
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="visible = false" />
        <Button
          type="submit"
          :label="t('workbench.addKit.add')"
          :loading="saving"
          :disabled="!model || !quantity"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.add-kit {
  padding: 0;
}
</style>
