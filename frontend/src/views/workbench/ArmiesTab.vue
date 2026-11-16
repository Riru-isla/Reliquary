<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import { Swords } from 'lucide-vue-next'
import { listArmies, type ArmySummary } from '@/api/armies'
import EmptyState from '@/components/ui/EmptyState.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import { usePagedList } from '@/composables/usePagedList'

// Armies: projects grouped under a shared concept and palette (03-workbench, "Phase 03c").
const { t } = useI18n()
const list = usePagedList((page) => listArmies(page))
const percent = (army: ArmySummary) =>
  army.miniatures_count ? Math.round((army.done_count / army.miniatures_count) * 100) : 0

onMounted(() => list.reload())
</script>

<template>
  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="Swords"
    :title="t('workbench.armies.empty.title')"
    :description="t('workbench.armies.empty.description')"
  />
  <ul v-else class="list-reset" data-test="armies">
    <li v-for="army in list.items.value" :key="army.id">
      <RouterLink :to="{ name: 'army', params: { id: army.id } }" class="armies__row">
        <ModelThumb :src="army.cover_url" :size="56" />
        <span class="armies__body">
          <span class="armies__name">{{ army.name }}</span>
          <span class="muted armies__meta">
            {{ t('workbench.armies.projectsCount', army.projects_count) }} ·
            {{ t('workbench.progress', { done: army.done_count, total: army.miniatures_count }) }}
          </span>
          <ProgressBar :value="percent(army)" :show-value="false" class="armies__progress" />
        </span>
      </RouterLink>
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="armies__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.armies__row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--app-border);
}

.armies__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.armies__name {
  font-weight: 600;
}

.armies__meta {
  font-size: 0.8125rem;
}

.armies__progress {
  height: 0.375rem;
}

.armies__more {
  padding: 0.5rem 1rem;
}
</style>
