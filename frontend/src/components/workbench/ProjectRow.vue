<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ProgressBar from 'primevue/progressbar'
import type { ProjectSummary } from '@/api/workbench'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'

// A project in a list: cover, name, miniatures, progress and status (the projects list
// and an army's projects).
const props = defineProps<{ project: ProjectSummary }>()

const { t } = useI18n()
const tone = computed(() =>
  props.project.status === 'done'
    ? 'success'
    : props.project.status === 'started'
      ? 'info'
      : 'neutral',
)
const percent = computed(() =>
  props.project.miniatures_count
    ? Math.round((props.project.done_count / props.project.miniatures_count) * 100)
    : 0,
)
</script>

<template>
  <RouterLink :to="{ name: 'project', params: { id: project.id } }" class="project-row">
    <ModelThumb :src="project.cover_url" :size="56" />
    <span class="project-row__body">
      <span class="project-row__name">{{ project.name }}</span>
      <span class="muted project-row__meta">
        {{ t('workbench.miniaturesCount', project.miniatures_count) }} ·
        {{ t('workbench.progress', { done: project.done_count, total: project.miniatures_count }) }}
      </span>
      <ProgressBar :value="percent" :show-value="false" class="project-row__progress" />
    </span>
    <StatusBadge :label="t(`workbench.projectStatus.${project.status}`)" :tone="tone" />
  </RouterLink>
</template>

<style scoped>
.project-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--app-border);
}

.project-row__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.project-row__name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.project-row__meta {
  font-size: 0.8125rem;
}

.project-row__progress {
  height: 0.375rem;
}
</style>
