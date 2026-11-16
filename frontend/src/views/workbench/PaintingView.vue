<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Menu from 'primevue/menu'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { Camera, CircleDot, Ellipsis, NotebookPen, ShoppingBag, Trash2 } from 'lucide-vue-next'
import { listNotes, type Note, type NoteSubject } from '@/api/notes'
import type { Paint } from '@/api/paints'
import * as api from '@/api/workbench'
import type { MiniatureStatus, PaintingView } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import MiniatureStrip from '@/components/workbench/MiniatureStrip.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import PartsTree from '@/components/workbench/PartsTree.vue'
import PinEditor from '@/components/workbench/PinEditor.vue'
import StatusDialog from '@/components/workbench/StatusDialog.vue'
import { useNotify } from '@/composables/useNotify'
import { useWakeLock } from '@/composables/useWakeLock'
import { earliestStage, miniatureTitle } from '@/utils/stages'

// THE painting screen (03-workbench, screen 3): one kit in a project, open on the desk.
// Reading comes first (parts → recipes in large text), big tap targets, the quick
// actions always at the bottom, and the screen kept awake.
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()
useWakeLock()

const kit = ref<PaintingView | null>(null)
const loadError = ref<unknown>(null)
const selected = ref<number[]>([])
const expanded = ref<number[]>([])
const missing = ref<Paint[]>([])
const statusOpen = ref(false)
const saving = ref(false)
const menu = ref<InstanceType<typeof Menu> | null>(null)
// Cards open their miniature's page; "Select" turns them into a selection for bulk
// actions (03b-1 review changes).
const selecting = ref(false)
// Notes (03b-1): the kit's own open notes as chips; "Photo/Note" writes on the kit,
// or on the one selected miniature while selecting.
const notes = ref<Note[]>([])
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)
const selectedMiniature = computed(() =>
  selecting.value && selected.value.length === 1
    ? (kit.value?.miniatures.find((m) => m.id === selected.value[0]) ?? null)
    : null,
)
const noteSubject = computed<NoteSubject>(() =>
  selectedMiniature.value
    ? { type: 'miniature', id: selectedMiniature.value.id }
    : { type: 'kit', id: Number(props.id) },
)
const notePlace = computed(() =>
  selectedMiniature.value && kit.value
    ? miniatureTitle(selectedMiniature.value.name, kit.value.name)
    : (kit.value?.name ?? ''),
)
const noteStage = computed(() =>
  selectedMiniature.value
    ? selectedMiniature.value.status
    : earliestStage(kit.value?.miniatures.map((m) => m.status) ?? []),
)
const miniatureLink = (miniature: { id: number }) => ({
  name: 'miniature',
  params: { kitId: props.id, id: miniature.id },
})

// Removing works on miniatures still in the box, and never on the whole kit (the
// kit's own "Remove from project" does that).
const canRemoveSelected = computed(
  () =>
    selecting.value &&
    selected.value.length > 0 &&
    selected.value.length < (kit.value?.miniatures.length ?? 0) &&
    selected.value.every(
      (id) => kit.value?.miniatures.find((m) => m.id === id)?.status === 'in_box',
    ),
)
const removeHint = computed(() => {
  if (!selected.value.length || canRemoveSelected.value) return ''
  return selected.value.length === kit.value?.miniatures.length
    ? t('workbench.kit.removeNotAll')
    : t('workbench.kit.removeOnlyInBox')
})

function removeSelected() {
  const ids = [...selected.value]
  confirm.require({
    message: t('workbench.kit.removeSelectedConfirm', { count: ids.length }, ids.length),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      const done = await act(
        async () => {
          for (const id of ids) await api.removeMiniature(id)
        },
        t('workbench.kit.removedSelected', { count: ids.length }, ids.length),
      )
      if (done) {
        selected.value = []
        selecting.value = false
      }
    },
  })
}

function toggleSelecting() {
  selecting.value = !selecting.value
  selected.value = []
}

async function loadNotes() {
  try {
    notes.value = (
      await listNotes({ subject_type: 'kit', subject_id: Number(props.id), status: 'open' })
    ).data
  } catch {
    notes.value = []
  }
}

function openNote(note: Note | null) {
  noteEditing.value = note
  noteOpen.value = true
}

const chipText = (note: Note) =>
  note.body
    ? note.body.length > 40
      ? `${note.body.slice(0, 40)}…`
      : note.body
    : t('workbench.notes.photoCount', { count: note.photos.length }, note.photos.length)

async function load() {
  try {
    kit.value = await api.getPaintingView(Number(props.id))
    missing.value = kit.value.scheme ? await api.schemeMissingPaints(kit.value.scheme.id) : []
    void loadNotes()
  } catch (error) {
    loadError.value = error
  }
}

const root = computed(() =>
  kit.value?.scheme?.parts.find((part) => part.id === kit.value?.scheme?.root_part_id),
)
const rootPins = (photoIndex: number) => {
  const scheme = kit.value!.scheme!
  const children = scheme.parts.filter((part) => part.parent_id === scheme.root_part_id)
  return (root.value?.photos[photoIndex]?.pins ?? []).map((pin) => ({
    key: pin.scheme_part_id,
    label: String(children.findIndex((c) => c.id === pin.scheme_part_id) + 1),
    x: pin.x,
    y: pin.y,
  }))
}
const statusTargets = computed(() =>
  selecting.value && selected.value.length
    ? selected.value
    : (kit.value?.miniatures.map((m) => m.id) ?? []),
)
const menuItems = computed(() => [
  { label: t('workbench.kit.editKit'), command: () => openEditKit() },
  ...(kit.value?.scheme
    ? [{ label: t('workbench.kit.editScheme'), command: () => openSchemeEditor() }]
    : []),
  { label: t('workbench.kit.addMiniatures'), command: () => addMiniatures() },
  ...(kit.value?.removable
    ? [{ label: t('workbench.kit.removeKit'), command: () => removeKit() }]
    : []),
])

// "Edit kit": its own name, or back to the model's.
const editingKit = ref(false)
const kitName = ref('')

function openEditKit() {
  kitName.value = kit.value?.own_name ?? ''
  editingKit.value = true
}

async function saveKit() {
  if (await act(() => api.renameKit(Number(props.id), kitName.value.trim() || null))) {
    editingKit.value = false
  }
}

function toggle(partId: number) {
  expanded.value = expanded.value.includes(partId)
    ? expanded.value.filter((id) => id !== partId)
    : [...expanded.value, partId]
}

async function act(action: () => Promise<unknown>, success?: string) {
  saving.value = true
  try {
    await action()
    if (success) notify.success(success)
    await load()
    return true
  } catch (error) {
    notify.error(error)
    return false
  } finally {
    saving.value = false
  }
}

async function pickStatus(status: MiniatureStatus) {
  if (
    await act(
      () => api.setMiniatureStatus(statusTargets.value, status),
      t('workbench.kit.statusChanged'),
    )
  ) {
    statusOpen.value = false
    selected.value = []
    selecting.value = false
  }
}

async function useScheme(schemeId: number | null) {
  await act(() => api.setKitScheme(Number(props.id), schemeId))
}

async function createScheme() {
  const item = kit.value!
  saving.value = true
  try {
    const scheme = await api.createScheme({
      catalog_item_id: item.catalog_item.id,
      name: item.catalog_item.name,
    })
    await api.setKitScheme(item.id, scheme.id)
    await router.push({ name: 'scheme', params: { id: scheme.id }, query: { kit: item.id } })
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

function openSchemeEditor() {
  void router.push({
    name: 'scheme',
    params: { id: kit.value!.scheme!.id },
    query: { kit: props.id },
  })
}

function addMiniatures() {
  void act(() => api.addMiniatures(Number(props.id), 1))
}

function removeKit() {
  confirm.require({
    message: t('workbench.kit.removeKitConfirm', { name: kit.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.removeKit(Number(props.id))
        notify.success(t('workbench.kit.removed'))
        await router.replace({ name: 'project', params: { id: kit.value!.project.id } })
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

// Reports what really happened: paints already on the wishlist aren't added twice.
async function addMissingToWishlist() {
  await act(async () => {
    const { added } = await api.addPaintsToWishlist(missing.value.map((paint) => paint.id))
    notify.success(
      added
        ? t('workbench.kit.addedMissing', { count: added }, added)
        : t('workbench.kit.alreadyOnWishlist'),
    )
  })
}

onMounted(load)
</script>

<template>
  <PageHeader
    :title="kit?.name ?? ''"
    :crumbs="
      kit
        ? [
            ...(kit.army
              ? [{ label: kit.army.name, to: { name: 'army', params: { id: kit.army.id } } }]
              : []),
            { label: kit.project.name, to: { name: 'project', params: { id: kit.project.id } } },
          ]
        : []
    "
    :back-to="kit ? { name: 'project', params: { id: kit.project.id } } : { name: 'workbench' }"
  >
    <template v-if="kit" #actions>
      <Button
        :aria-label="t('workbench.kit.menu')"
        severity="secondary"
        text
        data-test="kit-menu"
        @click="(event: Event) => menu?.toggle(event)"
      >
        <Ellipsis :size="20" aria-hidden="true" />
      </Button>
      <Menu ref="menu" :model="menuItems" popup />
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <div v-if="kit" class="painting">
    <section class="section">
      <div v-if="kit.scheme" class="painting__scheme">
        <span class="muted">{{ t('workbench.kit.scheme') }}</span>
        <Select
          :model-value="kit.scheme.id"
          :options="kit.available_schemes"
          option-label="name"
          option-value="id"
          :aria-label="t('workbench.kit.chooseScheme')"
          data-test="scheme-select"
          @update:model-value="useScheme"
        />
      </div>
      <div v-else class="painting__no-scheme" data-test="no-scheme">
        <p class="muted painting__help">{{ t('workbench.kit.noSchemeHelp') }}</p>
        <Button
          :label="t('workbench.kit.createScheme')"
          :loading="saving"
          data-test="create-scheme"
          @click="createScheme"
        />
        <Select
          v-if="kit.available_schemes.length"
          :options="kit.available_schemes"
          option-label="name"
          option-value="id"
          :placeholder="t('workbench.kit.chooseScheme')"
          data-test="use-scheme"
          @update:model-value="useScheme"
        />
      </div>
      <div v-if="missing.length" class="painting__missing" data-test="missing">
        <ShoppingBag :size="18" aria-hidden="true" />
        <span>{{ t('workbench.kit.missingPaints', missing.length) }}</span>
        <Button
          :label="t('workbench.kit.addMissing')"
          size="small"
          outlined
          data-test="add-missing"
          @click="addMissingToWishlist"
        />
      </div>
    </section>

    <section class="section">
      <div class="painting__strip-header">
        <h2 class="section__title">{{ t('workbench.kit.miniatures') }}</h2>
        <template v-if="selecting">
          <span class="muted">{{ t('workbench.kit.selected', { count: selected.length }) }}</span>
          <Button
            :label="
              selected.length ? t('workbench.kit.clearSelection') : t('workbench.kit.selectAll')
            "
            size="small"
            text
            data-test="select-all"
            @click="selected = selected.length ? [] : kit.miniatures.map((m) => m.id)"
          />
        </template>
        <Button
          :label="selecting ? t('workbench.kit.doneSelecting') : t('workbench.kit.select')"
          :severity="selecting ? 'primary' : 'secondary'"
          size="small"
          :outlined="!selecting"
          data-test="select-mode"
          @click="toggleSelecting"
        />
      </div>
      <MiniatureStrip v-if="selecting" v-model:selected="selected" :miniatures="kit.miniatures" />
      <MiniatureStrip v-else :miniatures="kit.miniatures" :link-to="miniatureLink" />
      <ul v-if="notes.length" class="list-reset painting__notes" data-test="note-chips">
        <li v-for="note in notes" :key="note.id">
          <button
            type="button"
            class="painting__note"
            :data-test="`note-chip-${note.id}`"
            @click="openNote(note)"
          >
            <NotebookPen :size="14" aria-hidden="true" />
            <span>{{ chipText(note) }}</span>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="kit.scheme" class="section">
      <h2 class="section__title">{{ t('workbench.kit.parts') }}</h2>
      <PinEditor
        v-for="(photo, index) in root?.photos ?? []"
        :key="photo.id"
        :src="photo.urls.medium"
        :alt="kit.name"
        :pins="rootPins(index)"
        @select="toggle"
      />
      <PartsTree
        :parts="kit.scheme.parts"
        :parent-id="kit.scheme.root_part_id"
        :expanded="expanded"
        @toggle="toggle"
      />
    </section>

    <section v-if="kit.photos.length" class="section">
      <h2 class="section__title">{{ t('workbench.kit.photos') }}</h2>
      <ul class="list-reset painting__photos">
        <li v-for="photo in kit.photos" :key="photo.id">
          <a :href="photo.urls.full" target="_blank" rel="noopener"
            ><img :src="photo.urls.thumb" alt="" loading="lazy"
          /></a>
        </li>
      </ul>
    </section>

    <div class="painting__bar" data-test="quick-actions">
      <template v-if="selecting">
        <span v-tooltip.top="selected.length > 1 ? t('workbench.kit.noteOneOnly') : ''">
          <Button
            :label="t('workbench.kit.photoNote')"
            :disabled="selected.length !== 1"
            severity="secondary"
            size="large"
            data-test="open-note"
            @click="openNote(null)"
          >
            <template #icon><Camera :size="20" aria-hidden="true" /></template>
          </Button>
        </span>
        <Button
          :label="t('workbench.kit.stageCount', { count: selected.length })"
          :disabled="!selected.length"
          size="large"
          data-test="open-status"
          @click="statusOpen = true"
        >
          <template #icon><CircleDot :size="20" aria-hidden="true" /></template>
        </Button>
        <span v-tooltip.top="removeHint">
          <Button
            :label="t('workbench.kit.removeSelected')"
            :disabled="!canRemoveSelected"
            severity="danger"
            size="large"
            outlined
            data-test="remove-selected"
            @click="removeSelected"
          >
            <template #icon><Trash2 :size="20" aria-hidden="true" /></template>
          </Button>
        </span>
      </template>
      <template v-else>
        <Button
          :label="t('workbench.kit.photoNote')"
          severity="secondary"
          size="large"
          data-test="open-note"
          @click="openNote(null)"
        >
          <template #icon><Camera :size="20" aria-hidden="true" /></template>
        </Button>
        <Button
          :label="t('workbench.kit.stage')"
          size="large"
          data-test="open-status"
          @click="statusOpen = true"
        >
          <template #icon><CircleDot :size="20" aria-hidden="true" /></template>
        </Button>
      </template>
    </div>

    <Dialog
      v-model:visible="editingKit"
      :header="t('workbench.kit.editKit')"
      modal
      :style="{ width: '26rem' }"
    >
      <form class="form painting__kit-form" data-test="kit-form" @submit.prevent="saveKit">
        <div class="form-field">
          <label for="kit-name">{{ t('workbench.kit.name') }}</label>
          <InputText
            v-model="kitName"
            id="kit-name"
            :placeholder="kit.catalog_item.name"
            autocomplete="off"
            fluid
          />
          <span class="form-field__hint">{{
            t('workbench.kit.nameHint', { model: kit.catalog_item.name })
          }}</span>
        </div>
        <div class="form-actions">
          <Button
            :label="t('common.cancel')"
            severity="secondary"
            text
            @click="editingKit = false"
          />
          <Button type="submit" :label="t('common.save')" :loading="saving" />
        </div>
      </form>
    </Dialog>
    <StatusDialog
      v-model:visible="statusOpen"
      :count="statusTargets.length"
      :saving="saving"
      @pick="pickStatus"
    />
    <NoteEditor
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="noteSubject"
      :default-stage="noteStage"
      :place-label="notePlace"
      @saved="load"
      @deleted="loadNotes"
    />
  </div>
</template>

<style scoped>
.painting {
  padding-bottom: 5rem;
}

.painting__scheme,
.painting__no-scheme,
.painting__missing,
.painting__strip-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.painting__help {
  flex-basis: 100%;
  margin: 0;
}

.painting__missing {
  padding: 0.5rem 0.75rem;
  border: 1px solid var(--app-accent);
  border-radius: 0.75rem;
}

.painting__strip-header .section__title {
  flex: 1;
}

.painting__kit-form {
  padding: 0;
}

.painting__notes {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.painting__note {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  max-width: 100%;
  padding: 0.25rem 0.625rem;
  color: var(--app-text);
  font: inherit;
  font-size: 0.8125rem;
  background: var(--app-nav-background);
  border: 1px solid var(--app-attention);
  border-radius: 999px;
  cursor: pointer;
}

.painting__photos {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
}

.painting__photos img {
  display: block;
  width: 6rem;
  height: 6rem;
  object-fit: cover;
  border-radius: 0.5rem;
}

.painting__bar {
  position: fixed;
  right: 0;
  bottom: calc(var(--app-nav-height) + env(safe-area-inset-bottom));
  left: 0;
  z-index: 5;
  display: flex;
  justify-content: center;
  gap: 0.75rem;
  padding: 0.5rem 1rem;
  background: var(--app-nav-background);
  border-top: 1px solid var(--app-border);
}

@media (min-width: 768px) {
  .painting__bar {
    bottom: 0;
    left: var(--app-rail-width);
  }
}
</style>
