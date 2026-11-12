<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { Plus } from 'lucide-vue-next'
import { usePaintCatalogStore } from '@/stores/paintCatalog'
import { useNotify } from '@/composables/useNotify'

export interface PaintCatalogValue {
  brand_id: number | null
  range_id: number | null
  type_id: number | null
}

type Kind = 'brand' | 'range' | 'type'

// Brand, range (filtered by brand) and type pickers. With `allowCreate`, each
// can add a new entry inline (02-paint-vault, decision 1 and screen 4).
const props = defineProps<{
  modelValue: PaintCatalogValue
  allowCreate?: boolean
  idPrefix: string
}>()
const emit = defineEmits<{ 'update:modelValue': [PaintCatalogValue] }>()

const { t } = useI18n()
const catalog = usePaintCatalogStore()
const notify = useNotify()

onMounted(() => catalog.load().catch((error) => notify.error(error)))

const creating = ref<Kind | null>(null)
const newName = ref('')
const saving = ref(false)

function update(kind: Kind, id: number | null) {
  if (kind === 'brand')
    emit('update:modelValue', { ...props.modelValue, brand_id: id, range_id: null })
  if (kind === 'range') emit('update:modelValue', { ...props.modelValue, range_id: id })
  if (kind === 'type') emit('update:modelValue', { ...props.modelValue, type_id: id })
}

function startCreating(kind: Kind) {
  creating.value = creating.value === kind ? null : kind
  newName.value = ''
}

async function create() {
  const name = newName.value.trim()
  if (!name || !creating.value) return
  saving.value = true
  try {
    if (creating.value === 'brand') update('brand', (await catalog.createBrand(name)).id)
    if (creating.value === 'range')
      update('range', (await catalog.createRange(name, props.modelValue.brand_id!)).id)
    if (creating.value === 'type') update('type', (await catalog.createType(name)).id)
    creating.value = null
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

const fields = computed(() => [
  {
    kind: 'brand' as const,
    options: catalog.brands,
    value: props.modelValue.brand_id,
    disabled: false,
    placeholder: '',
  },
  {
    kind: 'range' as const,
    options: catalog.rangesOf(props.modelValue.brand_id),
    value: props.modelValue.range_id,
    disabled: !props.modelValue.brand_id,
    placeholder: props.modelValue.brand_id
      ? t('paints.form.none')
      : t('paints.form.chooseBrandFirst'),
  },
  {
    kind: 'type' as const,
    options: catalog.types,
    value: props.modelValue.type_id,
    disabled: false,
    placeholder: t('paints.form.none'),
  },
])
</script>

<template>
  <div class="paint-catalog-fields">
    <div v-for="field in fields" :key="field.kind" class="form-field">
      <label :for="`${idPrefix}-${field.kind}`">{{ t(`paints.form.${field.kind}`) }}</label>
      <div class="paint-catalog-fields__row">
        <Select
          :input-id="`${idPrefix}-${field.kind}`"
          :model-value="field.value"
          :options="field.options"
          option-label="name"
          option-value="id"
          :disabled="field.disabled"
          :placeholder="field.placeholder"
          :data-test="`select-${field.kind}`"
          show-clear
          filter
          fluid
          @update:model-value="(id: number | null) => update(field.kind, id ?? null)"
        />
        <Button
          v-if="allowCreate"
          :aria-label="t('paints.form.addNew')"
          :disabled="field.disabled"
          :data-test="`add-${field.kind}`"
          severity="secondary"
          outlined
          @click="startCreating(field.kind)"
        >
          <Plus :size="18" aria-hidden="true" />
        </Button>
      </div>
      <form
        v-if="creating === field.kind"
        class="paint-catalog-fields__row"
        :data-test="`new-${field.kind}`"
        @submit.prevent="create"
      >
        <InputText
          v-model="newName"
          :aria-label="t('paints.form.newName', { kind: t(`paints.form.kinds.${field.kind}`) })"
          :placeholder="t('paints.form.newName', { kind: t(`paints.form.kinds.${field.kind}`) })"
          autofocus
          fluid
        />
        <Button
          type="submit"
          :label="t('common.create')"
          :loading="saving"
          :disabled="!newName.trim()"
        />
      </form>
    </div>
  </div>
</template>

<style scoped>
.paint-catalog-fields {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.paint-catalog-fields__row {
  display: flex;
  gap: 0.5rem;
}
</style>
