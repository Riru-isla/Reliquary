<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Menu from 'primevue/menu'
import ProgressBar from 'primevue/progressbar'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { Camera, Ellipsis, Plus } from 'lucide-vue-next'
import { fetchAll } from '@/api/client'
import * as api from '@/api/armies'
import type { Army } from '@/api/armies'
import { listNotes, type Note } from '@/api/notes'
import { updateProject, type ProjectSummary } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import PaletteChips from '@/components/workbench/PaletteChips.vue'
import ProjectRow from '@/components/workbench/ProjectRow.vue'
import { useNotify } from '@/composables/useNotify'

// An army (03-workbench, "Phase 03c"): its concept, palette, progress across its
// projects, the projects themselves, and its notes and photos ("Black Iyanden").
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const army = ref<Army | null>(null)
const loadError = ref<unknown>(null)
const notes = ref<Note[]>([])
const menu = ref<InstanceType<typeof Menu> | null>(null)
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)
const adding = ref(false)
const standalone = ref<ProjectSummary[]>([])
const projectToAdd = ref<number | null>(null)
const saving = ref(false)

async function load() {
  try {
    army.value = await api.getArmy(Number(props.id))
  } catch (error) {
    loadError.value = error
  }
}

async function loadNotes() {
  try {
    notes.value = (
      await listNotes({ subject_type: 'army', subject_id: Number(props.id), per_page: 100 })
    ).data
  } catch {
    notes.value = []
  }
}

const percent = computed(() =>
  army.value?.miniatures_count
    ? Math.round((army.value.done_count / army.value.miniatures_count) * 100)
    : 0,
)
const menuItems = computed(() => [
  {
    label: t('workbench.armies.edit'),
    command: () => router.push({ name: 'army-edit', params: { id: props.id } }),
  },
  { label: t('workbench.armies.delete'), command: () => remove() },
])

function remove() {
  confirm.require({
    message: t('workbench.armies.deleteConfirm', { name: army.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteArmy(Number(props.id))
        notify.success(t('workbench.armies.deleted'))
        await router.replace({ name: 'workbench', query: { view: 'armies' } })
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

// "Add project": one that isn't in an army yet, or a new one already in this army.
async function openAdd() {
  projectToAdd.value = null
  adding.value = true
  try {
    standalone.value = (await fetchAll<ProjectSummary>('/painting_projects')).filter(
      (project) => !project.army,
    )
  } catch (error) {
    notify.error(error)
  }
}

async function addProject() {
  if (!projectToAdd.value) return
  saving.value = true
  try {
    await updateProject(projectToAdd.value, { army_id: Number(props.id) })
    adding.value = false
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

function openNote(note: Note | null) {
  noteEditing.value = note
  noteOpen.value = true
}

async function afterNote() {
  await Promise.all([load(), loadNotes()])
}

onMounted(() => {
  void load()
  void loadNotes()
})
</script>

<template>
  <PageHeader :title="army?.name ?? ''" :back-to="{ name: 'workbench', query: { view: 'armies' } }">
    <template v-if="army" #actions>
      <Button
        :aria-label="t('workbench.armies.menu')"
        severity="secondary"
        text
        data-test="army-menu"
        @click="(event: Event) => menu?.toggle(event)"
      >
        <Ellipsis :size="20" aria-hidden="true" />
      </Button>
      <Menu ref="menu" :model="menuItems" popup />
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="army">
    <section class="section army__summary">
      <ModelThumb :src="army.cover_url" :size="112" />
      <div class="army__summary-text">
        <p v-if="army.concept" class="army__concept" data-test="concept">{{ army.concept }}</p>
        <p v-else class="muted army__concept">{{ t('workbench.armies.noConcept') }}</p>
        <PaletteChips v-if="army.palette.length" :palette="army.palette" />
        <span class="muted" data-test="progress">
          {{ t('workbench.armies.projectsCount', army.projects_count) }} ·
          {{ t('workbench.progress', { done: army.done_count, total: army.miniatures_count }) }}
        </span>
        <ProgressBar :value="percent" :show-value="false" class="army__progress" />
      </div>
    </section>

    <section class="section army__projects" data-test="army-projects">
      <div class="army__header">
        <h2 class="section__title">{{ t('workbench.armies.projects') }}</h2>
        <Button
          :label="t('workbench.armies.addProject')"
          severity="secondary"
          size="small"
          text
          data-test="army-add-project"
          @click="openAdd"
        >
          <template #icon><Plus :size="16" aria-hidden="true" /></template>
        </Button>
      </div>
      <p v-if="!army.projects.length" class="muted army__empty">
        {{ t('workbench.armies.noProjects') }}
      </p>
      <ul v-else class="list-reset army__project-list">
        <li v-for="project in army.projects" :key="project.id">
          <ProjectRow :project="project" />
        </li>
      </ul>
    </section>

    <section class="section" data-test="army-notes">
      <div class="army__header">
        <h2 class="section__title">{{ t('workbench.notes.title') }}</h2>
        <Button
          :label="t('workbench.kit.photoNote')"
          severity="secondary"
          size="small"
          text
          data-test="army-add-note"
          @click="openNote(null)"
        >
          <template #icon><Camera :size="16" aria-hidden="true" /></template>
        </Button>
      </div>
      <p v-if="!notes.length" class="muted army__empty">{{ t('workbench.notes.noneYet') }}</p>
      <NoteList v-else :notes="notes" @edit="openNote" />
    </section>

    <Dialog
      v-model:visible="adding"
      :header="t('workbench.armies.addProject')"
      modal
      :style="{ width: '26rem' }"
    >
      <form class="form army__add" data-test="add-project-form" @submit.prevent="addProject">
        <div class="form-field">
          <label for="army-project">{{ t('workbench.armies.existingProject') }}</label>
          <Select
            v-model="projectToAdd"
            input-id="army-project"
            :options="standalone"
            option-label="name"
            option-value="id"
            :placeholder="standalone.length ? '' : t('workbench.armies.noStandalone')"
            :disabled="!standalone.length"
            filter
            fluid
          />
        </div>
        <div class="form-actions">
          <Button
            :label="t('workbench.armies.newProject')"
            severity="secondary"
            text
            data-test="army-new-project"
            @click="router.push({ name: 'project-new', query: { army: army.id } })"
          />
          <Button
            type="submit"
            :label="t('workbench.addKit.add')"
            :loading="saving"
            :disabled="!projectToAdd"
          />
        </div>
      </form>
    </Dialog>
    <NoteEditor
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="{ type: 'army', id: army.id }"
      :place-label="army.name"
      @saved="afterNote"
      @deleted="afterNote"
    />
  </template>
</template>

<style scoped>
.army__summary {
  flex-direction: row;
  align-items: flex-start;
  gap: 1rem;
}

.army__summary :deep(.model-thumb) {
  border-radius: 0.5rem;
}

.army__summary-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}

.army__concept {
  margin: 0;
  white-space: pre-wrap;
}

.army__progress {
  height: 0.5rem;
}

.army__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.army__empty {
  margin: 0;
}

.army__projects {
  padding-bottom: 0;
}

.army__project-list {
  margin: 0 -1rem;
}

.army__add {
  padding: 0;
}
</style>
