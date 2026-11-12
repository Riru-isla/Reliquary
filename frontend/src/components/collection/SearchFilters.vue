<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AutoComplete from 'primevue/autocomplete'
import Badge from 'primevue/badge'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { Search, SlidersHorizontal } from 'lucide-vue-next'
import { KINDS, searchTags, type CatalogFilters, type Tag } from '@/api/collection'
import HierarchyFields, { type HierarchyValue } from './HierarchyFields.vue'

// Search box plus an optional filter panel (game, faction, subfaction, kind, tag).
withDefaults(defineProps<{ withFilters?: boolean; idPrefix: string }>(), { withFilters: true })
const emit = defineEmits<{ change: [CatalogFilters] }>()

const { t } = useI18n()
const query = ref('')
const open = ref(false)
const hierarchy = ref<HierarchyValue>({ game_id: null, faction_id: null, subfaction_id: null })
const kind = ref<CatalogFilters['kind'] | null>(null)
const tag = ref<Tag | null>(null)
const tagSuggestions = ref<Tag[]>([])

const kindOptions = computed(() =>
  KINDS.map((value) => ({ value, label: t(`collection.kinds.${value}`) })),
)
const activeCount = computed(
  () =>
    [
      hierarchy.value.game_id,
      hierarchy.value.faction_id,
      hierarchy.value.subfaction_id,
      kind.value,
      tag.value?.id,
    ].filter((value) => value !== null && value !== undefined).length,
)

function filters(): CatalogFilters {
  const result: CatalogFilters = {}
  if (query.value.trim()) result.q = query.value.trim()
  if (hierarchy.value.game_id) result.game_id = hierarchy.value.game_id
  if (hierarchy.value.faction_id) result.faction_id = hierarchy.value.faction_id
  if (hierarchy.value.subfaction_id) result.subfaction_id = hierarchy.value.subfaction_id
  if (kind.value) result.kind = kind.value
  if (tag.value?.id) result.tag = tag.value.id
  return result
}

let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => emit('change', filters()), 300)
})
watch([hierarchy, kind, () => tag.value?.id], () => emit('change', filters()), { deep: true })

async function completeTag(event: { query: string }) {
  tagSuggestions.value = await searchTags(event.query.trim())
}

function clear() {
  hierarchy.value = { game_id: null, faction_id: null, subfaction_id: null }
  kind.value = null
  tag.value = null
}
</script>

<template>
  <div class="search-filters">
    <div class="search-filters__bar">
      <IconField class="search-filters__search">
        <InputIcon><Search :size="16" aria-hidden="true" /></InputIcon>
        <InputText
          v-model="query"
          type="search"
          :aria-label="t('common.search')"
          :placeholder="t('collection.searchPlaceholder')"
          data-test="search"
          fluid
        />
      </IconField>
      <Button
        v-if="withFilters"
        :aria-label="t('collection.filters.toggle')"
        :aria-expanded="open"
        severity="secondary"
        outlined
        data-test="toggle-filters"
        @click="open = !open"
      >
        <SlidersHorizontal :size="18" aria-hidden="true" />
        <Badge v-if="activeCount" :value="activeCount" size="small" data-test="filter-count" />
      </Button>
    </div>

    <div v-if="withFilters && open" class="search-filters__panel" data-test="filters-panel">
      <HierarchyFields v-model="hierarchy" :id-prefix="`${idPrefix}-filter`" />
      <div class="form-field">
        <label :for="`${idPrefix}-filter-kind`">{{ t('collection.filters.kind') }}</label>
        <Select
          v-model="kind"
          :input-id="`${idPrefix}-filter-kind`"
          :options="kindOptions"
          option-label="label"
          option-value="value"
          data-test="filter-kind"
          show-clear
          fluid
        />
      </div>
      <div class="form-field">
        <label :for="`${idPrefix}-filter-tag`">{{ t('collection.filters.tag') }}</label>
        <AutoComplete
          v-model="tag"
          :input-id="`${idPrefix}-filter-tag`"
          :suggestions="tagSuggestions"
          option-label="name"
          force-selection
          fluid
          @complete="completeTag"
        />
      </div>
      <Button
        v-if="activeCount"
        :label="t('collection.filters.clear')"
        severity="secondary"
        text
        data-test="clear-filters"
        @click="clear"
      />
    </div>
  </div>
</template>

<style scoped>
.search-filters {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 1rem 0.75rem;
}

.search-filters__bar {
  display: flex;
  gap: 0.5rem;
}

.search-filters__search {
  flex: 1;
}

.search-filters__panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--app-border);
  border-radius: 0.75rem;
}
</style>
