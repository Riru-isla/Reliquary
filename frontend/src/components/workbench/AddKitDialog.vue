<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import { createCatalogItem, listCatalogItems, type CatalogItem } from '@/api/collection'
import { listSchemes, type SchemeSummary } from '@/api/workbench'
import HierarchyFields, { type HierarchyValue } from '@/components/collection/HierarchyFields.vue'
import { useNotify } from '@/composables/useNotify'

export interface KitInput {
  catalog_item_id: number
  name: string
  quantity: number
  mode: 'squad' | 'individual'
  scheme_id: number | null
}

// A model that isn't in the collection yet: created as a stub when the kit is added.
interface NewModel {
  id: null
  name: string
}
type Option = Pick<CatalogItem, 'id' | 'name'> | NewModel

// "Add models": a model from the collection, how many, and whether to paint them as
// a squad (one card) or one card each (03-workbench, "Squads vs individual miniatures").
// A name that isn't in the collection can be created here, optionally with its game,
// faction and subfaction (03-workbench, "03a review changes").
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ submit: [KitInput] }>()

const { t } = useI18n()
const notify = useNotify()
const model = ref<Option | string | null>(null)
const suggestions = ref<Option[]>([])
const quantity = ref(1)
const mode = ref<'squad' | 'individual'>('squad')
const schemes = ref<SchemeSummary[]>([])
const schemeId = ref<number | null>(null)
const showDetails = ref(false)
const hierarchy = ref<HierarchyValue>({ game_id: null, faction_id: null, subfaction_id: null })
const creating = ref(false)

const picked = computed(() => (model.value && typeof model.value === 'object' ? model.value : null))
const isNew = computed(() => picked.value?.id === null)
// Also the option's accessible name, so screen readers hear "New model …" too.
const optionLabel = (option: Option) =>
  option.id === null ? t('workbench.addKit.newModel', { name: option.name }) : option.name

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
  showDetails.value = false
  hierarchy.value = { game_id: null, faction_id: null, subfaction_id: null }
})

watch(picked, async (option) => {
  schemeId.value = null
  schemes.value = option && option.id !== null ? await listSchemes(option.id) : []
})

async function complete(event: { query: string }) {
  const text = event.query.trim()
  const found = (await listCatalogItems({ q: text })).data
  const exact = found.some((item) => item.name.toLowerCase() === text.toLowerCase())
  suggestions.value = text && !exact ? [...found, { id: null, name: text }] : found
}

// Creates the stub only now, so cancelling the dialog leaves nothing behind.
async function modelId(option: Option): Promise<number | null> {
  if (option.id !== null) return option.id
  creating.value = true
  try {
    const details = showDetails.value ? hierarchy.value : {}
    const created = await createCatalogItem({ name: option.name, ...details })
    model.value = { id: created.id, name: created.name } // a retry won't create it twice
    return created.id
  } catch (error) {
    notify.error(error)
    return null
  } finally {
    creating.value = false
  }
}

async function submit() {
  const option = picked.value
  if (!option) return
  const id = await modelId(option)
  if (id === null) return
  emit('submit', {
    catalog_item_id: id,
    name: option.name,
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
          :option-label="optionLabel"
          force-selection
          fluid
          @complete="complete"
        >
          <template #option="{ option }">
            <span :class="{ 'add-kit__new': option.id === null }">{{ optionLabel(option) }}</span>
          </template>
        </AutoComplete>
      </div>
      <div v-if="isNew" class="add-kit__new-model" data-test="new-model">
        <span class="form-field__hint">{{ t('workbench.addKit.newModelHint') }}</span>
        <Button
          v-if="!showDetails"
          :label="t('workbench.addKit.addDetails')"
          severity="secondary"
          size="small"
          text
          data-test="add-details"
          @click="showDetails = true"
        />
        <HierarchyFields v-else v-model="hierarchy" id-prefix="kit" allow-create />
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
          :loading="saving || creating"
          :disabled="!picked || !quantity"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.add-kit {
  padding: 0;
}

.add-kit__new {
  color: var(--app-accent);
}

.add-kit__new-model {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.75rem;
}

.add-kit__new-model > :deep(.hierarchy-fields) {
  align-self: stretch;
}
</style>
