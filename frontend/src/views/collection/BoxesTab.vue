<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { Package } from 'lucide-vue-next'
import { listProducts, type CatalogFilters } from '@/api/collection'
import EmptyState from '@/components/ui/EmptyState.vue'
import ListItem from '@/components/ui/ListItem.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import SearchFilters from '@/components/collection/SearchFilters.vue'
import { usePagedList } from '@/composables/usePagedList'

const { t } = useI18n()
const query = ref<string | undefined>()
const list = usePagedList((page) => listProducts(query.value, page))

function onFilters(value: CatalogFilters) {
  query.value = value.q
  void list.reload()
}

onMounted(() => list.reload())
</script>

<template>
  <SearchFilters id-prefix="boxes" :with-filters="false" @change="onFilters" />

  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Package"
    :title="query ? t('collection.noResults') : t('collection.boxes.empty.title')"
    :description="query ? undefined : t('collection.boxes.empty.description')"
  />
  <ul v-else class="list-reset" data-test="boxes-list">
    <li v-for="box in list.items.value" :key="box.id">
      <ListItem
        :title="box.name"
        :subtitle="t('collection.boxes.modelsCount', box.models_count)"
        :to="{ name: 'box', params: { id: box.id } }"
      >
        <template #leading><ModelThumb :src="box.thumbnail_url" /></template>
      </ListItem>
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="boxes__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.boxes__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
