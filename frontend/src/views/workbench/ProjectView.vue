<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import ProgressBar from 'primevue/progressbar'
import { useConfirm } from 'primevue/useconfirm'
import { Check, ChevronDown, Ellipsis, Plus, Star } from 'lucide-vue-next'
import { uploadPhoto } from '@/api/collection'
import * as api from '@/api/workbench'
import {
  MINIATURE_STATUSES,
  PROJECT_STATUSES,
  type ProjectDetail,
  type ProjectItem,
  type ProjectStatus,
} from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import AddKitDialog, { type KitInput } from '@/components/workbench/AddKitDialog.vue'
import MiniatureStrip from '@/components/workbench/MiniatureStrip.vue'
import CoverDialog from '@/components/workbench/CoverDialog.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import { listNotes, type Note } from '@/api/notes'
import { useNotify } from '@/composables/useNotify'
import { formatDate } from '@/i18n/format'
import { fromIsoDate } from '@/utils/dates'
import { earliestStage } from '@/utils/stages'

// A project: status (changed right here), progress, its kits as a list with their
// miniatures (each one opens on the painting screen), "Add models", photos
// (03-workbench, screen 2; layout reviewed 2026-11-15).
const props = defineProps<{ id: string }>()

const { t, locale } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const project = ref<ProjectDetail | null>(null)
const loadError = ref<unknown>(null)
const adding = ref(false)
const saving = ref(false)
const uploading = ref(false)
const statusMenu = ref<InstanceType<typeof Menu> | null>(null)
const projectMenu = ref<InstanceType<typeof Menu> | null>(null)
const projectMenuItems = computed(() => [
  {
    label: t('workbench.project.edit'),
    command: () => router.push({ name: 'project-edit', params: { id: props.id } }),
  },
  { label: t('workbench.project.delete'), command: () => deleteProject() },
])
const choosingCover = ref(false)
// Every note in the project (on it, its kits and miniatures), newest first (03b-1).
const notes = ref<Note[]>([])
const notesTotal = ref(0)
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)

async function loadNotes() {
  try {
    const page = await listNotes({ project_id: Number(props.id) })
    notes.value = page.data
    notesTotal.value = page.meta.total
  } catch {
    notes.value = []
  }
}

// A project note's default stage: the earliest stage among all its miniatures.
const projectStage = computed(() =>
  earliestStage(
    (project.value?.items ?? []).flatMap((item) =>
      MINIATURE_STATUSES.filter((status) => item.status_counts[status] > 0),
    ),
  ),
)

function openNote(note: Note | null) {
  noteEditing.value = note
  noteOpen.value = true
}
const savingCover = ref(false)

// The cover: one of the suggested photos, a new one, or back to automatic.
async function saveCover(action: () => Promise<number | null>) {
  savingCover.value = true
  try {
    project.value = await api.updateProject(Number(props.id), { cover_photo_id: await action() })
    choosingCover.value = false
    notify.success(t('workbench.cover.changed'))
  } catch (error) {
    notify.error(error)
  } finally {
    savingCover.value = false
  }
}
const chooseCover = (photoId: number | null) => saveCover(async () => photoId)
const uploadCover = (file: File) =>
  saveCover(async () => (await uploadPhoto('Project', Number(props.id), file)).id)

const statusItems = computed(() =>
  PROJECT_STATUSES.map((status) => ({
    key: status,
    label: t(`workbench.projectStatus.${status}`),
    current: project.value?.status === status,
    command: () => changeStatus(status),
  })),
)

async function changeStatus(status: ProjectStatus) {
  if (!project.value || project.value.status === status) return
  try {
    project.value = await api.updateProject(Number(props.id), { status })
    notify.success(
      t('workbench.project.statusChanged', { status: t(`workbench.projectStatus.${status}`) }),
    )
  } catch (error) {
    notify.error(error)
  }
}

async function load() {
  try {
    project.value = await api.getProject(Number(props.id))
  } catch (error) {
    loadError.value = error
  }
}

const percent = computed(() =>
  project.value?.miniatures_count
    ? Math.round((project.value.done_count / project.value.miniatures_count) * 100)
    : 0,
)
// While in progress the start date is discreet; once done, "Painted in N days".
const dateLine = computed(() => {
  const p = project.value
  if (!p?.started_at) return null
  if (p.status === 'done' && p.finished_at) {
    const days = Math.max(
      1,
      Math.round(
        (fromIsoDate(p.finished_at).getTime() - fromIsoDate(p.started_at).getTime()) / 86_400_000,
      ),
    )
    return t('workbench.project.paintedIn', { days })
  }
  return t('workbench.project.startedOn', { date: formatDate(p.started_at, locale.value) })
})

function kitSummary(item: ProjectItem) {
  const parts = MINIATURE_STATUSES.filter((status) => item.status_counts[status] > 0).map(
    (status) => `${item.status_counts[status]} ${t(`statuses.${status}`).toLowerCase()}`,
  )
  const summary =
    item.status_counts.done === item.quantity ? t('workbench.project.allDone') : parts.join(', ')
  return t('workbench.project.kitSummary', { count: item.quantity, summary })
}

async function addKit(input: KitInput) {
  saving.value = true
  try {
    await api.addKits(Number(props.id), input)
    adding.value = false
    notify.success(t('workbench.addKit.added', { name: input.name, count: input.quantity }))
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

async function upload(file: File) {
  uploading.value = true
  try {
    await uploadPhoto('Project', Number(props.id), file)
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    uploading.value = false
  }
}

async function setCover(photoId: number) {
  try {
    project.value = await api.updateProject(Number(props.id), { cover_photo_id: photoId })
  } catch (error) {
    notify.error(error)
  }
}

function deleteProject() {
  confirm.require({
    message: t('workbench.project.deleteConfirm', { name: project.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteProject(Number(props.id))
        notify.success(t('workbench.project.deleted'))
        await router.replace({ name: 'workbench' })
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

onMounted(() => {
  void load()
  void loadNotes()
})
</script>

<template>
  <PageHeader
    :title="project?.name ?? ''"
    :crumbs="
      project?.army
        ? [{ label: project.army.name, to: { name: 'army', params: { id: project.army.id } } }]
        : []
    "
    :back-to="
      project?.army ? { name: 'army', params: { id: project.army.id } } : { name: 'workbench' }
    "
  >
    <template v-if="project" #actions>
      <Button
        :aria-label="t('workbench.project.menu')"
        severity="secondary"
        text
        data-test="project-menu"
        @click="(event: Event) => projectMenu?.toggle(event)"
      >
        <Ellipsis :size="20" aria-hidden="true" />
      </Button>
      <Menu ref="projectMenu" :model="projectMenuItems" popup />
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="project">
    <section class="section project__summary">
      <button
        type="button"
        class="project__cover"
        :aria-label="t('workbench.cover.change')"
        data-test="change-cover"
        @click="choosingCover = true"
      >
        <ModelThumb :src="project.cover_url" :size="112" />
        <span class="project__cover-label">{{ t('workbench.cover.change') }}</span>
      </button>
      <div class="project__summary-text">
        <div class="project__status">
          <Button
            :class="['project__status-button', `project__status-button--${project.status}`]"
            :aria-label="
              t('workbench.project.changeStatus', {
                status: t(`workbench.projectStatus.${project.status}`),
              })
            "
            aria-haspopup="menu"
            size="small"
            outlined
            data-test="status-button"
            @click="statusMenu?.toggle($event)"
          >
            <span>{{ t(`workbench.projectStatus.${project.status}`) }}</span>
            <ChevronDown :size="14" aria-hidden="true" />
          </Button>
          <Menu ref="statusMenu" :model="statusItems" popup data-test="status-menu">
            <template #item="{ item, props: itemProps }">
              <a v-bind="itemProps.action" :data-test="`status-${item.key}`">
                <Check
                  :size="14"
                  aria-hidden="true"
                  :class="{ 'project__status-check--hidden': !item.current }"
                />
                <span>{{ item.label }}</span>
              </a>
            </template>
          </Menu>
          <span class="muted" data-test="progress">
            {{
              t('workbench.progress', { done: project.done_count, total: project.miniatures_count })
            }}
          </span>
          <span v-if="dateLine" class="muted project__date" data-test="date-line">{{
            dateLine
          }}</span>
        </div>
        <ProgressBar :value="percent" :show-value="false" class="project__progress" />
        <p v-if="project.notes" class="project__notes">{{ project.notes }}</p>
      </div>
    </section>

    <section class="section">
      <div class="project__kits-header">
        <h2 class="section__title">{{ t('workbench.project.kits') }}</h2>
        <Button
          :label="t('workbench.project.addKits')"
          severity="secondary"
          size="small"
          text
          data-test="add-kit"
          @click="adding = true"
        >
          <template #icon><Plus :size="16" aria-hidden="true" /></template>
        </Button>
      </div>
      <p v-if="!project.items.length" class="muted project__empty">
        {{ t('workbench.project.noKits') }}
      </p>
      <ul class="list-reset project__kits" data-test="kits">
        <li v-for="item in project.items" :key="item.id" class="project__kit">
          <RouterLink :to="{ name: 'kit', params: { id: item.id } }" class="project__kit-head">
            <ModelThumb :src="item.thumbnail_url" :size="56" />
            <span class="project__kit-text">
              <span class="project__kit-name">{{ item.name }}</span>
              <span class="muted project__kit-summary">{{ kitSummary(item) }}</span>
              <span v-if="item.scheme" class="muted project__kit-scheme">{{
                item.scheme.name
              }}</span>
            </span>
          </RouterLink>
          <MiniatureStrip
            :miniatures="item.miniatures"
            :link-to="(m) => ({ name: 'miniature', params: { kitId: item.id, id: m.id } })"
          />
        </li>
      </ul>
    </section>

    <section class="section" data-test="project-notes">
      <div class="project__kits-header">
        <h2 class="section__title">{{ t('workbench.notes.title') }}</h2>
        <Button
          :label="t('workbench.notes.add')"
          severity="secondary"
          size="small"
          text
          data-test="project-add-note"
          @click="openNote(null)"
        >
          <template #icon><Plus :size="16" aria-hidden="true" /></template>
        </Button>
      </div>
      <p v-if="!notes.length" class="muted project__empty">{{ t('workbench.notes.noneYet') }}</p>
      <NoteList v-else :notes="notes" show-place @edit="openNote" />
      <RouterLink
        v-if="notesTotal > notes.length"
        :to="{ name: 'workbench', query: { view: 'notes', project: project.id } }"
        data-test="all-notes"
        >{{ t('workbench.notes.seeAll', { count: notesTotal }) }}</RouterLink
      >
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('workbench.project.photos') }}</h2>
      <ul v-if="project.photos.length" class="list-reset project__photos" data-test="photos">
        <li v-for="photo in project.photos" :key="photo.id" class="project__photo">
          <img :src="photo.urls.thumb" alt="" loading="lazy" />
          <Button
            :aria-label="
              project.cover_photo_id === photo.id
                ? t('workbench.project.isCover')
                : t('workbench.project.setCover')
            "
            :severity="project.cover_photo_id === photo.id ? 'primary' : 'secondary'"
            class="project__cover-button"
            rounded
            size="small"
            data-test="set-cover"
            @click="setCover(photo.id)"
          >
            <Star :size="14" aria-hidden="true" />
          </Button>
        </li>
      </ul>
      <div><PhotoUploadButton :loading="uploading" @selected="upload" /></div>
    </section>

    <AddKitDialog v-model:visible="adding" :saving="saving" @submit="addKit" />
    <NoteEditor
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="{ type: 'project', id: project.id }"
      :default-stage="projectStage"
      :place-label="project.name"
      @saved="loadNotes"
      @deleted="loadNotes"
    />
    <CoverDialog
      v-model:visible="choosingCover"
      :project-id="project.id"
      :current-id="project.cover_photo_id"
      :saving="savingCover"
      @choose="chooseCover"
      @upload="uploadCover"
    />
  </template>
</template>

<style scoped>
.project__summary {
  flex-direction: row;
  align-items: flex-start;
  gap: 1rem;
}

.project__summary-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.75rem;
  min-width: 0;
}

.project__cover {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0;
  color: var(--app-text-muted);
  font: inherit;
  font-size: 0.75rem;
  background: none;
  border: none;
  cursor: pointer;
}

.project__cover:hover,
.project__cover:focus-visible {
  color: var(--app-text);
}

.project__cover :deep(.model-thumb) {
  border-radius: 0.5rem;
}

.project__status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.project__date {
  margin-left: auto;
  font-size: 0.8125rem;
}

.project__progress {
  height: 0.5rem;
}

.project__notes,
.project__empty {
  margin: 0;
}

.project__status-button {
  gap: 0.375rem;
}

.project__status-button--started {
  color: var(--p-sky-400);
  border-color: currentcolor;
}

.project__status-button--done {
  color: var(--p-green-500);
  border-color: currentcolor;
}

.project__status-button--planned {
  color: var(--app-text-muted);
  border-color: var(--app-border);
}

.project__status-check--hidden {
  visibility: hidden;
}

.project__kits-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.project__kits {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.project__kit {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

/* Only the photo and text open the kit, not the whole row (clicks around the row
   kept opening it by mistake). */
.project__kit-head {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: 0.75rem;
  max-width: 100%;
  color: inherit;
  text-decoration: none;
  border-radius: 0.5rem;
}

.project__kit-head:hover .project__kit-name,
.project__kit-head:focus-visible .project__kit-name {
  text-decoration: underline;
}

.project__kit-text {
  display: flex;
  flex-direction: column;
}

.project__kit-name {
  font-weight: 600;
}

.project__kit-summary,
.project__kit-scheme {
  font-size: 0.8125rem;
}

.project__photos {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
}

.project__photo {
  position: relative;
  flex-shrink: 0;
}

.project__photo img {
  display: block;
  width: 7.5rem;
  height: 7.5rem;
  object-fit: cover;
  border-radius: 0.5rem;
}

.project__cover-button {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
}
</style>
