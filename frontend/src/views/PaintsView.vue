<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import { Plus, Upload } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaintSearchTab from './paints/PaintSearchTab.vue'
import WishlistTab from './paints/WishlistTab.vue'

// Paint Vault home: search first, with the wishlist ("store mode") one tap away.
// The view lives in the URL (?view=wishlist), so "back" returns to it.
const VIEWS = ['search', 'wishlist'] as const
type View = (typeof VIEWS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const view = computed<View>(() => (route.query.view === 'wishlist' ? 'wishlist' : 'search'))
const options = computed(() => VIEWS.map((value) => ({ value, label: t(`paints.views.${value}`) })))
const tabs = { search: PaintSearchTab, wishlist: WishlistTab }

function setView(value: View | null) {
  if (value) void router.replace({ query: value === 'search' ? {} : { view: value } })
}
</script>

<template>
  <PageHeader :title="t('paints.title')">
    <template #actions>
      <Button
        :aria-label="t('paints.import.title')"
        severity="secondary"
        text
        data-test="import"
        @click="router.push({ name: 'paint-import' })"
      >
        <Upload :size="18" aria-hidden="true" />
      </Button>
      <Button
        :label="t('paints.new')"
        size="small"
        data-test="new"
        @click="router.push({ name: 'paint-new' })"
      >
        <template #icon><Plus :size="16" aria-hidden="true" /></template>
      </Button>
    </template>
  </PageHeader>
  <div class="paints__switch">
    <SelectButton
      :model-value="view"
      :options="options"
      option-label="label"
      option-value="value"
      :allow-empty="false"
      data-test="view-switch"
      fluid
      @update:model-value="setView"
    />
  </div>
  <component :is="tabs[view]" :key="view" />
</template>

<style scoped>
.paints__switch {
  padding: 0 1rem 0.75rem;
}
</style>
