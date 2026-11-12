<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { Shapes } from 'lucide-vue-next'
import { listCatalogItems, type CatalogFilters, type CatalogItem } from '@/api/collection'
import EmptyState from '@/components/ui/EmptyState.vue'
import ListItem from '@/components/ui/ListItem.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import SearchFilters from '@/components/collection/SearchFilters.vue'
import { usePagedList } from '@/composables/usePagedList'

// Every model, including stubs (with a badge and what's missing).
const { t } = useI18n()
const filters = ref<CatalogFilters>({})
const list = usePagedList((page) => listCatalogItems({ ...filters.value, page }))

function subtitle(item: CatalogItem) {
  if (item.status === 'stub' && item.missing_fields.length) {
    const fields = item.missing_fields.map((field) => t(`collection.missing.${field}`)).join(', ')
    return t('collection.missing.label', { fields })
  }
  return (
    [item.faction?.name, item.subfaction?.name].filter(Boolean).join(' › ') ||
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
  <SearchFilters id-prefix="models" @change="onFilters" />

  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Shapes"
    :title="
      Object.keys(filters).length ? t('collection.noResults') : t('collection.models.empty.title')
    "
    :description="
      Object.keys(filters).length ? undefined : t('collection.models.empty.description')
    "
  />
  <ul v-else class="list-reset" data-test="models-list">
    <li v-for="item in list.items.value" :key="item.id">
      <ListItem
        :title="item.name"
        :subtitle="subtitle(item)"
        :to="{ name: 'model', params: { id: item.id } }"
      >
        <template #leading><ModelThumb :src="item.thumbnail_url" /></template>
        <template v-if="item.status === 'stub'" #trailing>
          <StatusBadge :label="t('collection.itemStatus.stub')" tone="warn" />
        </template>
      </ListItem>
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="models__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.models__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
