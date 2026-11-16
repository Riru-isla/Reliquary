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
import NotesTab from './workbench/NotesTab.vue'
import ArmiesTab from './workbench/ArmiesTab.vue'

// Workbench home: projects (03-workbench, screen 1), with the recipe library and
// every note (03b-1) one tap away.
const VIEWS = ['projects', 'armies', 'recipes', 'notes'] as const
type View = (typeof VIEWS)[number]

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const view = computed<View>(() =>
  VIEWS.includes(route.query.view as View) ? (route.query.view as View) : 'projects',
)
const options = computed(() =>
  VIEWS.map((value) => ({ value, label: t(`workbench.views.${value}`) })),
)
const tabs = { projects: ProjectsTab, armies: ArmiesTab, recipes: RecipesTab, notes: NotesTab }
// Notes are always written on something (a project, kit, miniature or part), so the
// Notes view has no "new" action.
const newAction = computed(() => {
  if (view.value === 'notes') return null
  if (view.value === 'armies') return { label: t('workbench.newArmy'), to: { name: 'army-new' } }
  return view.value === 'recipes'
    ? { label: t('workbench.newRecipe'), to: { name: 'recipe-new' } }
    : { label: t('workbench.newProject'), to: { name: 'project-new' } }
})

function setView(value: View | null) {
  if (value) void router.replace({ query: value === 'projects' ? {} : { view: value } })
}
</script>

<template>
  <PageHeader :title="t('workbench.title')">
    <template #actions>
      <Button
        v-if="newAction"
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
