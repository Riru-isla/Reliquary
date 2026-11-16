<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { X } from 'lucide-vue-next'
import { uploadPhoto, type Photo, type PhotoSubject } from '@/api/collection'
import * as api from '@/api/notes'
import type { Note, NotePaint, NoteSubject } from '@/api/notes'
import type { Paint } from '@/api/paints'
import { MINIATURE_STATUSES, type MiniatureStatus } from '@/api/workbench'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import PaintPicker from '@/components/workbench/PaintPicker.vue'
import { useNotify } from '@/composables/useNotify'

// Write or edit a note: text, the stage, linked paints and photos (03-workbench,
// "Phase 03b-1"). Photos are uploaded to the note's record (they're its photos too)
// and listed in the note. Text or at least one photo is needed.
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{
  note?: Note | null // editing; otherwise a new note on `subject`
  subject?: NoteSubject | null
  defaultStage?: MiniatureStatus | null
  placeLabel?: string // where a new note goes ("Sergeant · Cohort Pikeman")
}>()
const emit = defineEmits<{ saved: [Note]; deleted: [number] }>()

const PHOTO_SUBJECTS: Record<NoteSubject['type'], PhotoSubject> = {
  project: 'Project',
  kit: 'ProjectItem',
  miniature: 'Miniature',
  scheme_part: 'SchemePart',
  army: 'Army',
}

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const body = ref('')
const stage = ref<MiniatureStatus | null>(null)
const paints = ref<Pick<NotePaint, 'id' | 'name' | 'hex' | 'brand'>[]>([])
const photos = ref<Photo[]>([])
const uploading = ref(false)
const saving = ref(false)

const target = computed(() => props.note?.subject ?? props.subject ?? null)
const canSave = computed(() => Boolean(body.value.trim() || photos.value.length))
const stageOptions = computed(() => [
  { value: null, label: t('workbench.notes.noStage') },
  ...MINIATURE_STATUSES.map((value) => ({ value, label: t(`statuses.${value}`) })),
])
const header = computed(() =>
  props.note ? t('workbench.notes.editTitle') : t('workbench.notes.newTitle'),
)

watch(visible, (open) => {
  if (!open) return
  body.value = props.note?.body ?? ''
  stage.value = props.note ? props.note.stage : (props.defaultStage ?? null)
  paints.value = props.note ? [...props.note.paints] : []
  photos.value = props.note ? [...props.note.photos] : []
})

function addPaint(paint: Paint) {
  if (paints.value.some((p) => p.id === paint.id)) return
  paints.value = [
    ...paints.value,
    { id: paint.id, name: paint.name, hex: paint.hex, brand: paint.brand.name },
  ]
}

async function addPhoto(file: File) {
  if (!target.value) return
  uploading.value = true
  try {
    const photo = await uploadPhoto(
      PHOTO_SUBJECTS[target.value.type],
      target.value.id,
      file,
      stage.value,
    )
    photos.value = [...photos.value, photo]
  } catch (error) {
    notify.error(error)
  } finally {
    uploading.value = false
  }
}

async function save() {
  if (!target.value || !canSave.value) return
  saving.value = true
  const input = {
    body: body.value.trim() || null,
    stage: stage.value,
    paint_ids: paints.value.map((p) => p.id),
    photo_ids: photos.value.map((p) => p.id),
  }
  try {
    const saved = props.note
      ? await api.updateNote(props.note.id, input)
      : await api.createNote(target.value, input)
    notify.success(t('workbench.notes.saved'))
    visible.value = false
    emit('saved', saved)
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

async function setStatus(status: Note['status']) {
  if (!props.note) return
  try {
    const saved = await api.updateNote(props.note.id, { status })
    notify.success(
      t(status === 'archived' ? 'workbench.notes.archived' : 'workbench.notes.reopened'),
    )
    visible.value = false
    emit('saved', saved)
  } catch (error) {
    notify.error(error)
  }
}

function remove() {
  const note = props.note!
  confirm.require({
    message: t('workbench.notes.deleteConfirm'),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteNote(note.id)
        notify.success(t('workbench.notes.deleted'))
        visible.value = false
        emit('deleted', note.id)
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

// The recipe editor opens pre-filled with the note's paints; saving it marks the
// note as converted.
function turnIntoRecipe() {
  visible.value = false
  void router.push({ name: 'recipe-new', query: { note: props.note!.id } })
}
</script>

<template>
  <Dialog v-model:visible="visible" :header="header" modal :style="{ width: '34rem' }">
    <form class="form note-editor" data-test="note-editor" @submit.prevent="save">
      <p v-if="!note && placeLabel" class="muted note-editor__place" data-test="note-place">
        {{ t('workbench.notes.for', { place: placeLabel }) }}
      </p>
      <div class="form-field">
        <span>{{ t('workbench.notes.photos') }}</span>
        <ul v-if="photos.length" class="list-reset note-editor__photos" data-test="note-photos">
          <li v-for="photo in photos" :key="photo.id" class="note-editor__photo">
            <img :src="photo.urls.thumb" alt="" />
            <button
              type="button"
              class="note-editor__remove note-editor__remove--photo"
              :aria-label="t('workbench.notes.removePhoto')"
              @click="photos = photos.filter((p) => p.id !== photo.id)"
            >
              <X :size="12" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <div><PhotoUploadButton :loading="uploading" @selected="addPhoto" /></div>
      </div>
      <div class="form-field">
        <label for="note-body">{{ t('workbench.notes.body') }}</label>
        <Textarea
          v-model="body"
          id="note-body"
          rows="4"
          auto-resize
          :placeholder="t('workbench.notes.bodyPlaceholder')"
          fluid
        />
      </div>
      <div class="form-field">
        <label for="note-stage">{{ t('workbench.notes.stage') }}</label>
        <Select
          v-model="stage"
          input-id="note-stage"
          :options="stageOptions"
          option-label="label"
          option-value="value"
          fluid
        />
      </div>
      <div class="form-field">
        <label for="note-paint">{{ t('workbench.notes.paints') }}</label>
        <ul v-if="paints.length" class="list-reset note-editor__paints" data-test="note-paints">
          <li v-for="paint in paints" :key="paint.id" class="note-editor__paint">
            <PaintSwatch :hex="paint.hex" :size="14" />
            <span>{{ paint.name }}</span>
            <button
              type="button"
              class="note-editor__remove"
              :aria-label="t('workbench.notes.removePaint', { name: paint.name })"
              @click="paints = paints.filter((p) => p.id !== paint.id)"
            >
              <X :size="12" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <PaintPicker input-id="note-paint" @select="addPaint" />
      </div>
      <p v-if="!canSave" class="muted note-editor__hint">
        {{ t('workbench.notes.needsSomething') }}
      </p>
      <div class="note-editor__actions">
        <template v-if="note">
          <Button
            :label="t('common.delete')"
            severity="danger"
            text
            data-test="note-delete"
            @click="remove"
          />
          <Button
            :label="
              note.status === 'archived'
                ? t('workbench.notes.reopen')
                : t('workbench.notes.archive')
            "
            severity="secondary"
            text
            data-test="note-archive"
            @click="setStatus(note.status === 'archived' ? 'open' : 'archived')"
          />
          <Button
            v-if="note.status === 'open' && note.paints.length"
            :label="t('workbench.notes.toRecipe')"
            severity="secondary"
            text
            data-test="note-to-recipe"
            @click="turnIntoRecipe"
          />
        </template>
        <span class="note-editor__spacer" />
        <Button :label="t('common.cancel')" severity="secondary" text @click="visible = false" />
        <Button
          type="submit"
          :label="t('common.save')"
          :loading="saving"
          :disabled="!canSave || uploading"
          data-test="note-save"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.note-editor {
  padding: 0;
}

.note-editor__place,
.note-editor__hint {
  margin: 0;
  font-size: 0.875rem;
}

.note-editor__paints,
.note-editor__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.note-editor__paint {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.25rem 0.5rem;
  font-size: 0.875rem;
  border: 1px solid var(--app-border);
  border-radius: 999px;
}

.note-editor__photo {
  position: relative;
}

.note-editor__photo img {
  display: block;
  width: 5rem;
  height: 5rem;
  object-fit: cover;
  border-radius: 0.375rem;
}

.note-editor__remove {
  display: inline-flex;
  padding: 0.125rem;
  color: var(--app-text-muted);
  background: none;
  border: none;
  border-radius: 50%;
  cursor: pointer;
}

.note-editor__remove--photo {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  color: var(--app-text);
  background: var(--app-nav-background);
}

.note-editor__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem;
}

.note-editor__spacer {
  flex: 1;
}
</style>
