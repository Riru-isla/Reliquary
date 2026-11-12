<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import SelectButton from 'primevue/selectbutton'
import { Brush } from 'lucide-vue-next'
import { listProjects, type ProjectSummary } from '@/api/workbench'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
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

const tone = (status: ProjectSummary['status']) =>
  status === 'done' ? 'success' : status === 'started' ? 'info' : 'neutral'
const percent = (project: ProjectSummary) =>
  project.miniatures_count ? Math.round((project.done_count / project.miniatures_count) * 100) : 0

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
      <RouterLink :to="{ name: 'project', params: { id: project.id } }" class="projects__row">
        <ModelThumb :src="project.cover_url" :size="56" />
        <span class="projects__body">
          <span class="projects__name">{{ project.name }}</span>
          <span class="muted projects__meta">
            {{ t('workbench.miniaturesCount', project.miniatures_count) }} ·
            {{
              t('workbench.progress', { done: project.done_count, total: project.miniatures_count })
            }}
          </span>
          <ProgressBar :value="percent(project)" :show-value="false" class="projects__progress" />
        </span>
        <StatusBadge
          :label="t(`workbench.projectStatus.${project.status}`)"
          :tone="tone(project.status)"
        />
      </RouterLink>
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

.projects__row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--app-border);
}

.projects__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.projects__name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.projects__meta {
  font-size: 0.8125rem;
}

.projects__progress {
  height: 0.375rem;
}

.projects__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
