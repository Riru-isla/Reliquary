<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import SelectButton from 'primevue/selectbutton'
import { Brush } from 'lucide-vue-next'
import { listProjects } from '@/api/workbench'
import EmptyState from '@/components/ui/EmptyState.vue'
import ProjectRow from '@/components/workbench/ProjectRow.vue'
import { usePagedList } from '@/composables/usePagedList'
import { readSetting, writeSetting } from '@/utils/storage'

// One row per project: cover, miniatures, progress, status; most recently worked on
// first; filter chips Active / Planned / Done / All (03-workbench, screen 1).
type Filter = 'active' | 'planned' | 'done' | 'all'
const FILTER_KEY = 'reliquary.projectsFilter'

const { t } = useI18n()
const saved = readSetting(FILTER_KEY)
const filter = ref<Filter>(
  saved === 'planned' || saved === 'done' || saved === 'all' ? saved : 'active',
)
const filters = computed(() =>
  (['active', 'planned', 'done', 'all'] as const).map((value) => ({
    value,
    label: t(`workbench.filters.${value}`),
  })),
)
const list = usePagedList((page) =>
  listProjects(filter.value === 'all' ? undefined : filter.value, page),
)

watch(filter, (value) => {
  writeSetting(FILTER_KEY, value)
  void list.reload()
})

onMounted(() => list.reload())
</script>

<template>
  <div class="projects__filters">
    <SelectButton
      v-model="filter"
      :options="filters"
      option-label="label"
      option-value="value"
      :allow-empty="false"
      size="small"
      data-test="project-filter"
    />
  </div>

  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Brush"
    :title="filter === 'all' ? t('workbench.empty.projects.title') : t('workbench.noResults')"
    :description="filter === 'all' ? t('workbench.empty.projects.description') : undefined"
  />
  <ul v-else class="list-reset" data-test="projects">
    <li v-for="project in list.items.value" :key="project.id">
      <ProjectRow :project="project" />
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="projects__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.projects__filters {
  padding: 0 1rem 0.75rem;
  overflow-x: auto;
}

.projects__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
