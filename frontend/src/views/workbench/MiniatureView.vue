<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import Select from 'primevue/select'
import { Camera, Check, ChevronDown, Ellipsis } from 'lucide-vue-next'
import { listNotes, type Note } from '@/api/notes'
import * as api from '@/api/workbench'
import { MINIATURE_STATUSES, type MiniatureDetail, type MiniatureStatus } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import MiniatureTimeline from '@/components/workbench/MiniatureTimeline.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import { useNotify } from '@/composables/useNotify'
import { formatDate } from '@/i18n/format'
import { miniatureTitle } from '@/utils/stages'

// One miniature (03-workbench, "03b-1 review changes"): Project › Kit › Miniature.
// Its stage (with history), name and scheme ("Edit miniature" in ⋯; removing it is
// done from the kit's selection), and only its own notes and photos as a
// timeline by stage, e.g. the champion's detail photos in a 20-miniature kit.
const props = defineProps<{ kitId: string; id: string }>()

const { t, locale } = useI18n()
const notify = useNotify()

// 0 = "same as the kit" (the Select shows nothing for a null value).
const SAME_AS_KIT = 0

const miniature = ref<MiniatureDetail | null>(null)
const notes = ref<Note[]>([])
const loadError = ref<unknown>(null)
const name = ref('')
const schemeId = ref<number>(SAME_AS_KIT)
const saving = ref(false)
const stageMenu = ref<InstanceType<typeof Menu> | null>(null)
const actionsMenu = ref<InstanceType<typeof Menu> | null>(null)
// "Edit miniature" (name and scheme) lives in the ⋯ menu, like "Edit kit".
const editing = ref(false)
const actionItems = computed(() => [
  { label: t('workbench.miniature.edit'), command: () => openEdit() },
])

function openEdit() {
  name.value = miniature.value?.name ?? ''
  schemeId.value = miniature.value?.scheme?.id ?? SAME_AS_KIT
  editing.value = true
}
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)

async function loadNotes() {
  try {
    notes.value = (
      await listNotes({ subject_type: 'miniature', subject_id: Number(props.id), per_page: 100 })
    ).data
  } catch {
    notes.value = []
  }
}

async function load() {
  try {
    const loaded = await api.getMiniature(Number(props.id))
    miniature.value = loaded
    name.value = loaded.name
    schemeId.value = loaded.scheme?.id ?? SAME_AS_KIT
  } catch (error) {
    loadError.value = error
  }
}

const title = computed(() =>
  miniature.value ? miniatureTitle(miniature.value.name, miniature.value.kit.name) : '',
)
const crumbs = computed(() =>
  miniature.value
    ? [
        ...(miniature.value.army
          ? [
              {
                label: miniature.value.army.name,
                to: { name: 'army', params: { id: miniature.value.army.id } },
              },
            ]
          : []),
        {
          label: miniature.value.project.name,
          to: { name: 'project', params: { id: miniature.value.project.id } },
        },
        { label: miniature.value.kit.name, to: { name: 'kit', params: { id: props.kitId } } },
      ]
    : [],
)
const schemeOptions = computed(() => [
  {
    id: SAME_AS_KIT,
    name: miniature.value?.kit.scheme
      ? t('workbench.miniature.sameAsKitNamed', { name: miniature.value.kit.scheme.name })
      : t('workbench.miniature.sameAsKit'),
  },
  ...(miniature.value?.available_schemes ?? []).map((s) => ({ id: s.id, name: s.name })),
])
const stageItems = computed(() =>
  MINIATURE_STATUSES.map((status) => ({
    key: status,
    label: t(`statuses.${status}`),
    current: miniature.value?.status === status,
    command: () => changeStage(status),
  })),
)
const statusLabel = (status: string | null) => (status ? t(`statuses.${status}`) : '—')

async function changeStage(status: MiniatureStatus) {
  if (!miniature.value || miniature.value.status === status) return
  try {
    await api.setMiniatureStatus([miniature.value.id], status)
    notify.success(t('workbench.miniature.stageChanged', { stage: t(`statuses.${status}`) }))
    await load()
  } catch (error) {
    notify.error(error)
  }
}

async function saveDetails() {
  saving.value = true
  try {
    await api.updateMiniature(Number(props.id), {
      name: name.value.trim(),
      scheme_id: schemeId.value || null,
    })
    notify.success(t('common.saved'))
    editing.value = false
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
  <PageHeader :title="title" :crumbs="crumbs" :back-to="{ name: 'kit', params: { id: kitId } }">
    <template v-if="miniature" #actions>
      <Button
        :aria-label="t('workbench.miniature.menu')"
        severity="secondary"
        text
        data-test="miniature-menu"
        @click="(event: Event) => actionsMenu?.toggle(event)"
      >
        <Ellipsis :size="20" aria-hidden="true" />
      </Button>
      <Menu ref="actionsMenu" :model="actionItems" popup />
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="miniature">
    <section class="section miniature__summary">
      <div class="miniature__stage">
        <Button
          :class="['miniature__stage-button', `miniature__stage-button--${miniature.status}`]"
          :aria-label="
            t('workbench.miniature.changeStage', { stage: t(`statuses.${miniature.status}`) })
          "
          aria-haspopup="menu"
          size="small"
          outlined
          data-test="stage-button"
          @click="stageMenu?.toggle($event)"
        >
          <span>{{ t(`statuses.${miniature.status}`) }}</span>
          <ChevronDown :size="14" aria-hidden="true" />
        </Button>
        <Menu ref="stageMenu" :model="stageItems" popup>
          <template #item="{ item, props: itemProps }">
            <a v-bind="itemProps.action" :data-test="`stage-${item.key}`">
              <Check
                :size="14"
                aria-hidden="true"
                :class="{ 'miniature__check--hidden': !item.current }"
              />
              <span>{{ item.label }}</span>
            </a>
          </template>
        </Menu>
        <Button
          :label="t('workbench.kit.photoNote')"
          size="small"
          data-test="miniature-add-note"
          @click="openNote(null)"
        >
          <template #icon><Camera :size="16" aria-hidden="true" /></template>
        </Button>
      </div>
      <ul
        v-if="miniature.history.length"
        class="list-reset muted miniature__history"
        data-test="history"
      >
        <li v-for="entry in miniature.history" :key="entry.changed_at">
          {{ formatDate(entry.changed_at, locale) }} ·
          {{
            t('workbench.miniature.historyLine', {
              from: statusLabel(entry.from_status),
              to: statusLabel(entry.to_status),
            })
          }}
        </li>
      </ul>
    </section>

    <section class="section" data-test="miniature-timeline">
      <h2 class="section__title">{{ t('workbench.miniature.notesAndPhotos') }}</h2>
      <MiniatureTimeline :notes="notes" :photos="miniature.photos" @edit="openNote" />
    </section>

    <Dialog
      v-model:visible="editing"
      :header="t('workbench.miniature.edit')"
      modal
      :style="{ width: '26rem' }"
    >
      <form class="form miniature__form" data-test="miniature-form" @submit.prevent="saveDetails">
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
        <div class="form-actions">
          <Button :label="t('common.cancel')" severity="secondary" text @click="editing = false" />
          <Button
            type="submit"
            :label="t('common.save')"
            :loading="saving"
            :disabled="!name.trim()"
          />
        </div>
      </form>
    </Dialog>
    <NoteEditor
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="{ type: 'miniature', id: miniature.id }"
      :default-stage="miniature.status"
      :place-label="title"
      @saved="afterNote"
      @deleted="afterNote"
    />
  </template>
</template>

<style scoped>
.miniature__summary {
  gap: 0.5rem;
}

.miniature__stage {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.miniature__stage-button {
  gap: 0.375rem;
}

.miniature__stage-button--done {
  color: var(--p-green-500);
  border-color: currentcolor;
}

.miniature__check--hidden {
  visibility: hidden;
}

.miniature__form {
  padding: 0;
}

.miniature__history {
  font-size: 0.8125rem;
}
</style>
