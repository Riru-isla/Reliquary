<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import type { Photo } from '@/api/collection'
import { listNotes, type Note } from '@/api/notes'
import * as api from '@/api/workbench'
import {
  MINIATURE_STATUSES,
  type Miniature,
  type MiniatureHistory,
  type MiniatureStatus,
  type SchemeSummary,
} from '@/api/workbench'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import { formatDate } from '@/i18n/format'

// One miniature: rename it ("Sergeant"), give it its own scheme, see its history,
// or remove it while it's still in the box (03-workbench, "Decisions on screens").
// Its notes and photos read as a timeline by stage, with "Add note" (03b-1).
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{
  miniature: Miniature | null
  schemes: SchemeSummary[]
  saving?: boolean
}>()
const emit = defineEmits<{ save: [{ name: string; scheme_id: number | null }]; remove: [] }>()

const { t, locale } = useI18n()
const name = ref('')
// 0 = "same as the kit" (the Select shows nothing for a null value).
const SAME_AS_KIT = 0
const schemeId = ref<number>(SAME_AS_KIT)
const history = ref<MiniatureHistory[]>([])
const photos = ref<Photo[]>([])
const notes = ref<Note[]>([])
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)

// In stage order (in the box → done), then notes without a stage. Photos already shown
// in a note aren't repeated.
const timeline = computed(() => {
  const inNotes = new Set(notes.value.flatMap((note) => note.photos.map((photo) => photo.id)))
  const stages: (MiniatureStatus | null)[] = [...MINIATURE_STATUSES, null]
  return stages
    .map((stage) => ({
      stage,
      notes: notes.value.filter((note) => note.stage === stage),
      photos: photos.value.filter(
        (photo) => (photo.stage ?? null) === stage && !inNotes.has(photo.id),
      ),
    }))
    .filter((group) => group.notes.length || group.photos.length)
})

async function loadNotes(id: number) {
  try {
    notes.value = (
      await listNotes({ subject_type: 'miniature', subject_id: id, per_page: 100 })
    ).data
  } catch {
    notes.value = []
  }
}

async function refresh() {
  if (!props.miniature) return
  const id = props.miniature.id
  try {
    const detail = await api.getMiniature(id)
    history.value = detail.history
    photos.value = detail.photos
  } catch {
    history.value = []
  }
  await loadNotes(id)
}

function openNote(note: Note | null) {
  noteEditing.value = note
  noteOpen.value = true
}

const schemeOptions = computed(() => [
  { id: SAME_AS_KIT, name: t('workbench.miniature.sameAsKit') },
  ...props.schemes.map((s) => ({ id: s.id, name: s.name })),
])

watch(visible, async (open) => {
  if (!open || !props.miniature) return
  name.value = props.miniature.name
  schemeId.value = props.miniature.scheme?.id ?? SAME_AS_KIT
  history.value = []
  photos.value = []
  notes.value = []
  await refresh()
})

const statusLabel = (status: string | null) => (status ? t(`statuses.${status}`) : '—')
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="miniature?.name ?? ''"
    modal
    :style="{ width: '34rem' }"
  >
    <form
      v-if="miniature"
      class="form miniature-dialog"
      data-test="miniature-form"
      @submit.prevent="emit('save', { name: name.trim(), scheme_id: schemeId || null })"
    >
      <div class="form-field">
        <label for="miniature-name">{{ t('workbench.miniature.name') }}</label>
        <InputText v-model="name" id="miniature-name" fluid />
      </div>
      <div class="form-field">
        <label for="miniature-scheme">{{ t('workbench.miniature.ownScheme') }}</label>
        <Select
          v-model="schemeId"
          input-id="miniature-scheme"
          :options="schemeOptions"
          option-label="name"
          option-value="id"
          fluid
        />
      </div>
      <div v-if="history.length" class="form-field">
        <span>{{ t('workbench.miniature.history') }}</span>
        <ul class="list-reset muted" data-test="history">
          <li v-for="entry in history" :key="entry.changed_at">
            {{ formatDate(entry.changed_at, locale) }} ·
            {{
              t('workbench.miniature.historyLine', {
                from: statusLabel(entry.from_status),
                to: statusLabel(entry.to_status),
              })
            }}
          </li>
        </ul>
      </div>
      <div class="form-field" data-test="miniature-notes">
        <div class="miniature-dialog__notes-header">
          <span>{{ t('workbench.notes.title') }}</span>
          <Button
            :label="t('workbench.notes.add')"
            size="small"
            text
            data-test="miniature-add-note"
            @click="openNote(null)"
          />
        </div>
        <p v-if="!timeline.length" class="muted miniature-dialog__empty">
          {{ t('workbench.notes.noneYet') }}
        </p>
        <section
          v-for="group in timeline"
          :key="group.stage ?? 'none'"
          class="miniature-dialog__stage"
          :data-test="`stage-${group.stage ?? 'none'}`"
        >
          <h3 class="section__title">
            {{ group.stage ? t(`statuses.${group.stage}`) : t('workbench.notes.noStage') }}
          </h3>
          <NoteList v-if="group.notes.length" :notes="group.notes" hide-stage @edit="openNote" />
          <ul v-if="group.photos.length" class="list-reset miniature-dialog__photos">
            <li v-for="photo in group.photos" :key="photo.id">
              <a :href="photo.urls.full" target="_blank" rel="noopener">
                <img :src="photo.urls.thumb" alt="" loading="lazy" />
              </a>
            </li>
          </ul>
        </section>
      </div>
      <div class="form-actions">
        <Button
          v-if="miniature.status === 'in_box'"
          :label="t('workbench.miniature.remove')"
          severity="danger"
          text
          data-test="remove-miniature"
          @click="emit('remove')"
        />
        <Button
          type="submit"
          :label="t('common.save')"
          :loading="saving"
          :disabled="!name.trim()"
        />
      </div>
    </form>
    <NoteEditor
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="miniature ? { type: 'miniature', id: miniature.id } : null"
      :default-stage="miniature?.status ?? null"
      :place-label="miniature?.name"
      @saved="refresh"
      @deleted="refresh"
    />
  </Dialog>
</template>

<style scoped>
.miniature-dialog {
  padding: 0;
}

.miniature-dialog__notes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.miniature-dialog__empty {
  margin: 0;
  font-size: 0.875rem;
}

.miniature-dialog__stage {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.miniature-dialog__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.miniature-dialog__photos img {
  display: block;
  width: 5rem;
  height: 5rem;
  object-fit: cover;
  border-radius: 0.375rem;
}
</style>
