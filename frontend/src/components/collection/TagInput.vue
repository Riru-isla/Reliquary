<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import { searchTags } from '@/api/collection'

// Tag names as chips. Suggestions come from existing tags; whatever is typed can
// also be picked as a new tag (created when the model is saved).
const model = defineModel<string[]>({ required: true })
defineProps<{ inputId: string }>()

const { t } = useI18n()
const suggestions = ref<string[]>([])

async function complete(event: { query: string }) {
  const query = event.query.trim()
  const existing = (await searchTags(query)).map((tag) => tag.name)
  const isNew = query && !existing.some((name) => name.toLowerCase() === query.toLowerCase())
  suggestions.value = (isNew ? [query, ...existing] : existing).filter(
    (name) => !model.value.includes(name),
  )
}
</script>

<template>
  <AutoComplete
    v-model="model"
    :input-id="inputId"
    :suggestions="suggestions"
    :placeholder="t('collection.form.tagsHint')"
    multiple
    fluid
    @complete="complete"
  />
</template>
