<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import SelectButton from 'primevue/selectbutton'
import { NotebookPen, Search, X } from 'lucide-vue-next'
import { listNotes, type Note } from '@/api/notes'
import EmptyState from '@/components/ui/EmptyState.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import { usePagedList } from '@/composables/usePagedList'

// Every note, searchable ("bolter" finds the sergeant's build note, typos forgiven),
// open ones or all (03-workbench, "Phase 03b-1"; the planned notes inbox). Opened
// from a project's "See all", it shows only that project's notes.
const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const query = ref('')
const show = ref<'open' | 'all'>('open')
const editing = ref<Note | null>(null)
const editorOpen = computed({
  get: () => editing.value !== null,
  set: (open) => {
    if (!open) editing.value = null
  },
})

const projectId = computed(() =>
  typeof route.query.project === 'string' ? Number(route.query.project) : undefined,
)
const list = usePagedList((page) =>
  listNotes({
    q: query.value.trim() || undefined,
    status: show.value === 'open' ? 'open' : undefined,
    project_id: projectId.value,
    page,
  }),
)
const projectName = computed(
  () => list.items.value.find((note) => note.place.project)?.place.project?.name,
)
const showOptions = computed(() => [
  { value: 'open', label: t('workbench.notes.showOpen') },
  { value: 'all', label: t('workbench.notes.showAll') },
])

let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => list.reload(), 300)
})
watch([show, projectId], () => list.reload())

function clearProject() {
  const rest = { ...route.query }
  delete rest.project
  void router.replace({ query: rest })
}

onMounted(() => list.reload())
</script>

<template>
  <div class="notes__filters">
    <IconField>
      <InputIcon><Search :size="16" aria-hidden="true" /></InputIcon>
      <InputText
        v-model="query"
        type="search"
        :aria-label="t('common.search')"
        :placeholder="t('workbench.notes.search')"
        data-test="notes-search"
        fluid
      />
    </IconField>
    <div class="notes__row">
      <SelectButton
        v-model="show"
        :options="showOptions"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        data-test="notes-show"
      />
      <Button
        v-if="projectId"
        :label="t('workbench.notes.onlyProject', { name: projectName ?? '…' })"
        severity="secondary"
        size="small"
        outlined
        data-test="notes-project"
        @click="clearProject"
      >
        <template #icon><X :size="14" aria-hidden="true" /></template>
      </Button>
    </div>
  </div>
  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="NotebookPen"
    :title="query.trim() ? t('workbench.noResults') : t('workbench.notes.empty.title')"
    :description="query.trim() ? undefined : t('workbench.notes.empty.description')"
  />
  <div v-else class="notes__list">
    <NoteList :notes="list.items.value" show-place @edit="(note) => (editing = note)" />
    <div v-if="list.nextPage.value">
      <Button
        :label="t('common.loadMore')"
        severity="secondary"
        text
        :loading="list.loading.value"
        @click="list.loadMore()"
      />
    </div>
  </div>
  <NoteEditor
    v-model:visible="editorOpen"
    :note="editing"
    @saved="list.reload()"
    @deleted="list.reload()"
  />
</template>

<style scoped>
.notes__filters {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 1rem 0.75rem;
}

.notes__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.notes__list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 1rem 1rem;
}
</style>
