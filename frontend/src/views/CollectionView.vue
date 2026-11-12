<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import { Plus } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import BoxesTab from './collection/BoxesTab.vue'
import ModelsTab from './collection/ModelsTab.vue'
import OwnedTab from './collection/OwnedTab.vue'

// Owned | Boxes | Models switch (01-collection, decision 1). The view lives in
// the URL (?view=boxes) so "back" returns to the same one.
const VIEWS = ['owned', 'boxes', 'models'] as const
type View = (typeof VIEWS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const view = computed<View>(() =>
  VIEWS.includes(route.query.view as View) ? (route.query.view as View) : 'owned',
)
const options = computed(() =>
  VIEWS.map((value) => ({ value, label: t(`collection.views.${value}`) })),
)
const tabs = { owned: OwnedTab, boxes: BoxesTab, models: ModelsTab }

function setView(value: View | null) {
  if (value) void router.replace({ query: value === 'owned' ? {} : { view: value } })
}

const newAction = computed(() =>
  view.value === 'boxes'
    ? { label: t('collection.boxes.new'), to: { name: 'box-new' } }
    : { label: t('collection.models.new'), to: { name: 'model-new' } },
)
</script>

<template>
  <PageHeader :title="t('collection.title')">
    <template #actions>
      <Button
        :label="newAction.label"
        size="small"
        data-test="new"
        @click="router.push(newAction.to)"
      >
        <template #icon><Plus :size="16" aria-hidden="true" /></template>
      </Button>
    </template>
  </PageHeader>
  <div class="collection__switch">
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
.collection__switch {
  padding: 0 1rem 0.75rem;
}
</style>
