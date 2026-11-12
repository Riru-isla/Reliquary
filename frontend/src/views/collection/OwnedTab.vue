<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { LayoutGrid, List, Boxes } from 'lucide-vue-next'
import { listOwnedSummary, type CatalogFilters } from '@/api/collection'
import EmptyState from '@/components/ui/EmptyState.vue'
import ListItem from '@/components/ui/ListItem.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import SearchFilters from '@/components/collection/SearchFilters.vue'
import { usePagedList } from '@/composables/usePagedList'
import { readSetting, writeSetting } from '@/utils/storage'

// One row per model I own, with the total over all purchases (01-collection, decision 9).
const { t } = useI18n()
const filters = ref<CatalogFilters>({})
const list = usePagedList((page) => listOwnedSummary({ ...filters.value, page }))

const LAYOUT_KEY = 'reliquary.ownedLayout'
const layout = ref<'grid' | 'list'>(readSetting(LAYOUT_KEY) === 'grid' ? 'grid' : 'list')
function setLayout(value: 'grid' | 'list') {
  layout.value = value
  writeSetting(LAYOUT_KEY, value)
}

function subtitle(row: { faction: { name: string } | null; subfaction: { name: string } | null }) {
  return (
    [row.faction?.name, row.subfaction?.name].filter(Boolean).join(' › ') ||
    t('collection.unclassified')
  )
}

function onFilters(value: CatalogFilters) {
  filters.value = value
  void list.reload()
}

onMounted(() => list.reload())
</script>

<template>
  <SearchFilters id-prefix="owned" @change="onFilters"> </SearchFilters>
  <div class="owned__layout">
    <Button
      :aria-label="t('collection.layout.list')"
      :aria-pressed="layout === 'list'"
      :severity="layout === 'list' ? 'primary' : 'secondary'"
      text
      data-test="layout-list"
      @click="setLayout('list')"
    >
      <List :size="18" aria-hidden="true" />
    </Button>
    <Button
      :aria-label="t('collection.layout.grid')"
      :aria-pressed="layout === 'grid'"
      :severity="layout === 'grid' ? 'primary' : 'secondary'"
      text
      data-test="layout-grid"
      @click="setLayout('grid')"
    >
      <LayoutGrid :size="18" aria-hidden="true" />
    </Button>
  </div>

  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Boxes"
    :title="
      Object.keys(filters).length ? t('collection.noResults') : t('collection.owned.empty.title')
    "
    :description="Object.keys(filters).length ? undefined : t('collection.owned.empty.description')"
  />

  <ul v-else-if="layout === 'list'" class="list-reset" data-test="owned-list">
    <li v-for="row in list.items.value" :key="row.catalog_item_id">
      <ListItem
        :title="row.name"
        :subtitle="subtitle(row)"
        :to="{ name: 'model', params: { id: row.catalog_item_id } }"
      >
        <template #leading><ModelThumb :src="row.thumbnail_url" /></template>
        <template #trailing>
          <span class="owned__count">{{
            t('collection.owned.count', { count: row.owned_total })
          }}</span>
        </template>
      </ListItem>
    </li>
  </ul>

  <ul v-else class="list-reset owned__grid" data-test="owned-grid">
    <li v-for="row in list.items.value" :key="row.catalog_item_id">
      <RouterLink :to="{ name: 'model', params: { id: row.catalog_item_id } }" class="owned__card">
        <ModelThumb :src="row.thumbnail_url" :size="160" />
        <span class="owned__card-name">{{ row.name }}</span>
        <span class="owned__count">{{
          t('collection.owned.count', { count: row.owned_total })
        }}</span>
      </RouterLink>
    </li>
  </ul>

  <div v-if="list.nextPage.value" class="owned__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.owned__layout {
  display: flex;
  justify-content: flex-end;
  padding: 0 0.5rem;
}

.owned__count {
  color: var(--app-accent);
  font-weight: 600;
}

.owned__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  gap: 0.75rem;
  padding: 0 1rem 1rem;
}

.owned__card {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  color: inherit;
  text-decoration: none;
}

.owned__card :deep(.model-thumb) {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1;
}

.owned__card-name {
  overflow: hidden;
  font-size: 0.875rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.owned__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
