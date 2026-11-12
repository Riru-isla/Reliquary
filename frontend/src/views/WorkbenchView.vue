<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import { Plus } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import ProjectsTab from './workbench/ProjectsTab.vue'
import RecipesTab from './workbench/RecipesTab.vue'

// Workbench home: projects (03-workbench, screen 1), with the recipe library one tap away.
const VIEWS = ['projects', 'recipes'] as const
type View = (typeof VIEWS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const view = computed<View>(() => (route.query.view === 'recipes' ? 'recipes' : 'projects'))
const options = computed(() =>
  VIEWS.map((value) => ({ value, label: t(`workbench.views.${value}`) })),
)
const tabs = { projects: ProjectsTab, recipes: RecipesTab }
const newAction = computed(() =>
  view.value === 'recipes'
    ? { label: t('workbench.newRecipe'), to: { name: 'recipe-new' } }
    : { label: t('workbench.newProject'), to: { name: 'project-new' } },
)

function setView(value: View | null) {
  if (value) void router.replace({ query: value === 'projects' ? {} : { view: value } })
}
</script>

<template>
  <PageHeader :title="t('workbench.title')">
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
  <div class="workbench__switch">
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
.workbench__switch {
  padding: 0 1rem 0.75rem;
}
</style>
