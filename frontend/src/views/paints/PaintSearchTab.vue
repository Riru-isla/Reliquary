<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useToast } from 'primevue/usetoast'
import Badge from 'primevue/badge'
import { Palette, Search, SlidersHorizontal } from 'lucide-vue-next'
import * as api from '@/api/paints'
import type { Paint, PaintFilters, StockState } from '@/api/paints'
import EmptyState from '@/components/ui/EmptyState.vue'
import PaintCatalogFields, {
  type PaintCatalogValue,
} from '@/components/paints/PaintCatalogFields.vue'
import PaintRow from '@/components/paints/PaintRow.vue'
import { useNotify } from '@/composables/useNotify'
import { usePagedList } from '@/composables/usePagedList'

// Search-first (02-paint-vault, decision 4): type a name or code and see at once
// whether I own it or have it on the wishlist. This is the anti-duplicate feature.
const { t } = useI18n()
const notify = useNotify()
const toast = useToast()

const query = ref('')
const open = ref(false)
const catalogFilter = ref<PaintCatalogValue>({ brand_id: null, range_id: null, type_id: null })
const state = ref<StockState | null>(null)
const busy = ref<number | null>(null)

const filters = computed<PaintFilters>(() => {
  const result: PaintFilters = {}
  if (query.value.trim()) result.q = query.value.trim()
  if (catalogFilter.value.brand_id) result.brand_id = catalogFilter.value.brand_id
  if (catalogFilter.value.range_id) result.range_id = catalogFilter.value.range_id
  if (catalogFilter.value.type_id) result.type_id = catalogFilter.value.type_id
  if (state.value) result.state = state.value
  return result
})
const activeCount = computed(() => Object.keys(filters.value).filter((key) => key !== 'q').length)
const stateOptions = computed(() =>
  (['owned', 'wishlist'] as const).map((value) => ({
    value,
    label: t(`paints.filters.states.${value}`),
  })),
)

const list = usePagedList((page) => api.listPaints({ ...filters.value, page }))

let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => list.reload(), 300)
})
watch([catalogFilter, state], () => list.reload(), { deep: true })

function replace(paint: Paint) {
  list.items.value = list.items.value.map((item) => (item.id === paint.id ? paint : item))
}

async function addOwned(paint: Paint) {
  busy.value = paint.id
  try {
    const { data } = await api.addStock(paint.id, 'owned')
    replace(data.paint)
    notify.success(t('paints.addedOwned', { name: paint.name, count: data.quantity }))
  } catch (error) {
    notify.error(error)
  } finally {
    busy.value = null
  }
}

async function addWishlist(paint: Paint) {
  busy.value = paint.id
  try {
    const { data, meta } = await api.addStock(paint.id, 'wishlist')
    replace(data.paint)
    if (meta.already_owned > 0) {
      // The duplicate warning (decision 5): still added, but says so.
      toast.add({
        severity: 'warn',
        summary: t('paints.alreadyOwned', { name: paint.name, count: meta.already_owned }),
        life: 5000,
      })
    } else {
      notify.success(t('paints.addedWishlist', { name: paint.name }))
    }
  } catch (error) {
    notify.error(error)
  } finally {
    busy.value = null
  }
}

function clearFilters() {
  catalogFilter.value = { brand_id: null, range_id: null, type_id: null }
  state.value = null
}

onMounted(() => list.reload())
</script>

<template>
  <div class="paint-search">
    <div class="paint-search__bar">
      <IconField class="paint-search__field">
        <InputIcon><Search :size="16" aria-hidden="true" /></InputIcon>
        <InputText
          v-model="query"
          type="search"
          :aria-label="t('common.search')"
          :placeholder="t('paints.searchPlaceholder')"
          data-test="search"
          fluid
        />
      </IconField>
      <Button
        :aria-label="t('paints.filters.toggle')"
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
    <div v-if="open" class="paint-search__panel" data-test="filters-panel">
      <PaintCatalogFields v-model="catalogFilter" id-prefix="paint-filter" />
      <div class="form-field">
        <label for="paint-filter-state">{{ t('paints.filters.state') }}</label>
        <Select
          v-model="state"
          input-id="paint-filter-state"
          :options="stateOptions"
          option-label="label"
          option-value="value"
          data-test="filter-state"
          show-clear
          fluid
        />
      </div>
      <Button
        v-if="activeCount"
        :label="t('paints.filters.clear')"
        severity="secondary"
        text
        data-test="clear-filters"
        @click="clearFilters"
      />
    </div>
  </div>

  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Palette"
    :title="Object.keys(filters).length ? t('paints.noResults') : t('paints.empty.title')"
    :description="Object.keys(filters).length ? undefined : t('paints.empty.description')"
  />
  <ul v-else class="list-reset" data-test="paints-list">
    <li v-for="paint in list.items.value" :key="paint.id">
      <PaintRow
        :paint="paint"
        :busy="busy === paint.id"
        @add-owned="addOwned"
        @add-wishlist="addWishlist"
      />
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="paint-search__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.paint-search {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 1rem 0.75rem;
}

.paint-search__bar {
  display: flex;
  gap: 0.5rem;
}

.paint-search__field {
  flex: 1;
}

.paint-search__panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--app-border);
  border-radius: 0.75rem;
}

.paint-search__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
