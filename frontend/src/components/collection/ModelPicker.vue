<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import { createCatalogItem, listCatalogItems } from '@/api/collection'
import { useNotify } from '@/composables/useNotify'

interface Option {
  id: number | null // null: create a stub with this name
  name: string
}

// Picks a model for a box line. Typing a name that doesn't exist offers to
// create it on the spot as a stub (01-collection, screen 5).
defineProps<{ inputId: string; label: string }>()
const emit = defineEmits<{ select: [{ id: number; name: string }] }>()

const { t } = useI18n()
const notify = useNotify()
const query = ref<Option | string>('')
const suggestions = ref<Option[]>([])

// Also the option's accessible name, so screen readers hear "New model …" too.
const optionLabel = (option: Option) =>
  option.id === null ? t('collection.box.newStub', { name: option.name }) : option.name

async function complete(event: { query: string }) {
  const text = event.query.trim()
  const found = (await listCatalogItems({ q: text })).data.map(({ id, name }) => ({ id, name }))
  const exact = found.some((item) => item.name.toLowerCase() === text.toLowerCase())
  suggestions.value = text && !exact ? [...found, { id: null, name: text }] : found
}

async function pick(option: Option) {
  try {
    const id = option.id ?? (await createCatalogItem({ name: option.name })).id
    emit('select', { id, name: option.name })
    query.value = ''
  } catch (error) {
    notify.error(error)
  }
}
</script>

<template>
  <AutoComplete
    v-model="query"
    :input-id="inputId"
    :aria-label="label"
    :suggestions="suggestions"
    :option-label="optionLabel"
    :placeholder="t('collection.box.modelPlaceholder')"
    fluid
    @complete="complete"
    @option-select="(event: { value: Option }) => pick(event.value)"
  >
    <template #option="{ option }">
      <span :class="{ 'model-picker__new': option.id === null }">{{ optionLabel(option) }}</span>
    </template>
  </AutoComplete>
</template>

<style scoped>
.model-picker__new {
  color: var(--app-accent);
}
</style>
