<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import ProgressBar from 'primevue/progressbar'
import { useConfirm } from 'primevue/useconfirm'
import { Pencil, Plus, Star, Trash2 } from 'lucide-vue-next'
import { uploadPhoto } from '@/api/collection'
import * as api from '@/api/workbench'
import { MINIATURE_STATUSES, type ProjectDetail, type ProjectItem } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import AddKitDialog, { type KitInput } from '@/components/workbench/AddKitDialog.vue'
import { useNotify } from '@/composables/useNotify'
import { formatDate } from '@/i18n/format'
import { fromIsoDate } from '@/utils/dates'

// A project: progress, a grid of its kits, "Add models", photos (03-workbench, screen 2).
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

onMounted(load)
</script>

<template>
  <PageHeader :title="project?.name ?? ''" :back-to="{ name: 'workbench' }">
    <template v-if="project" #actions>
      <Button
        :aria-label="t('common.edit')"
        severity="secondary"
        text
        data-test="edit"
        @click="router.push({ name: 'project-edit', params: { id } })"
      >
        <Pencil :size="18" aria-hidden="true" />
      </Button>
      <Button
        :aria-label="t('common.delete')"
        severity="danger"
        text
        data-test="delete"
        @click="deleteProject"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </Button>
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="project">
    <section class="section">
      <div class="project__status">
        <StatusBadge
          :label="t(`workbench.projectStatus.${project.status}`)"
          :tone="
            project.status === 'done'
              ? 'success'
              : project.status === 'started'
                ? 'info'
                : 'neutral'
          "
        />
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
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('workbench.project.kits') }}</h2>
      <p v-if="!project.items.length" class="muted project__empty">
        {{ t('workbench.project.noKits') }}
      </p>
      <ul class="list-reset project__grid" data-test="kits">
        <li v-for="item in project.items" :key="item.id">
          <RouterLink :to="{ name: 'kit', params: { id: item.id } }" class="project__kit">
            <ModelThumb :src="item.thumbnail_url" :size="160" />
            <span class="project__kit-name">{{ item.catalog_item.name }}</span>
            <span class="muted project__kit-summary">{{ kitSummary(item) }}</span>
          </RouterLink>
        </li>
        <li>
          <button
            type="button"
            class="project__kit project__add"
            data-test="add-kit"
            @click="adding = true"
          >
            <Plus :size="32" aria-hidden="true" />
            <span>{{ t('workbench.project.addKits') }}</span>
          </button>
        </li>
      </ul>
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
  </template>
</template>

<style scoped>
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

.project__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  gap: 0.75rem;
}

.project__kit {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
  color: inherit;
  font: inherit;
  text-align: left;
  text-decoration: none;
}

.project__kit :deep(.model-thumb) {
  width: 100% !important;
  height: auto !important;
  aspect-ratio: 1;
}

.project__kit-name {
  font-weight: 600;
}

.project__kit-summary {
  font-size: 0.8125rem;
}

.project__add {
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  color: var(--app-text-muted);
  background: none;
  border: 2px dashed var(--app-border);
  border-radius: 0.5rem;
  cursor: pointer;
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
