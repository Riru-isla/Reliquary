<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import Menu from 'primevue/menu'
import Select from 'primevue/select'
import { useConfirm } from 'primevue/useconfirm'
import { Camera, CircleDot, Ellipsis, NotebookPen, ShoppingBag } from 'lucide-vue-next'
import { uploadPhoto } from '@/api/collection'
import { listNotes, type Note, type NoteSubject } from '@/api/notes'
import type { Paint } from '@/api/paints'
import * as api from '@/api/workbench'
import type { Miniature, MiniatureStatus, PaintingView } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import MiniatureDialog from '@/components/workbench/MiniatureDialog.vue'
import MiniatureStrip from '@/components/workbench/MiniatureStrip.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import PartsTree from '@/components/workbench/PartsTree.vue'
import PinEditor from '@/components/workbench/PinEditor.vue'
import StatusDialog from '@/components/workbench/StatusDialog.vue'
import { useNotify } from '@/composables/useNotify'
import { useWakeLock } from '@/composables/useWakeLock'

// THE painting screen (03-workbench, screen 3): one kit in a project, open on the desk.
// Reading comes first (parts → recipes in large text), big tap targets, the quick
// actions always at the bottom, and the screen kept awake.
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const route = useRoute()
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
const detail = ref<Miniature | null>(null)
const saving = ref(false)
const uploading = ref(false)
const menu = ref<InstanceType<typeof Menu> | null>(null)
const photoInput = ref<HTMLInputElement | null>(null)
// Notes (03b-1): the kit's open notes as chips; ✎ Note writes on the one selected
// miniature, or on the kit.
const notes = ref<Note[]>([])
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)
const selectedMiniature = computed(() =>
  selected.value.length === 1
    ? (kit.value?.miniatures.find((m) => m.id === selected.value[0]) ?? null)
    : null,
)
const noteSubject = computed<NoteSubject>(() =>
  selectedMiniature.value
    ? { type: 'miniature', id: selectedMiniature.value.id }
    : { type: 'kit', id: Number(props.id) },
)
const notePlace = computed(() =>
  [selectedMiniature.value?.name, kit.value?.catalog_item.name].filter(Boolean).join(' · '),
)

async function loadNotes() {
  try {
    notes.value = (await listNotes({ kit_id: Number(props.id), status: 'open' })).data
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
    // Opened from a miniature card on the project screen: start with it selected.
    const wanted = Number(route.query.miniature)
    if (!selected.value.length && kit.value.miniatures.some((m) => m.id === wanted)) {
      selected.value = [wanted]
    }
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
  selected.value.length ? selected.value : (kit.value?.miniatures.map((m) => m.id) ?? []),
)
const menuItems = computed(() => [
  ...(kit.value?.scheme
    ? [{ label: t('workbench.kit.editScheme'), command: () => openSchemeEditor() }]
    : []),
  { label: t('workbench.kit.addMiniatures'), command: () => addMiniatures() },
  ...(kit.value?.removable
    ? [{ label: t('workbench.kit.removeKit'), command: () => removeKit() }]
    : []),
])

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
    message: t('workbench.kit.removeKitConfirm', { name: kit.value!.catalog_item.name }),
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

async function onPhoto(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  uploading.value = true
  try {
    // With one miniature selected the photo is that miniature's, dated by its stage.
    const mini = selectedMiniature.value
    if (mini) await uploadPhoto('Miniature', mini.id, file, mini.status)
    else await uploadPhoto('ProjectItem', Number(props.id), file)
    notify.success(
      mini ? t('workbench.kit.photoAddedTo', { name: mini.name }) : t('workbench.kit.photoAdded'),
    )
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    uploading.value = false
  }
}

async function saveMiniature(input: { name: string; scheme_id: number | null }) {
  if (await act(() => api.updateMiniature(detail.value!.id, input))) detail.value = null
}

async function removeMiniature() {
  const id = detail.value!.id
  if (await act(() => api.removeMiniature(id))) {
    detail.value = null
    selected.value = selected.value.filter((s) => s !== id)
  }
}

const detailOpen = computed({
  get: () => detail.value !== null,
  set: (open) => {
    if (!open) detail.value = null
  },
})

onMounted(load)
</script>

<template>
  <PageHeader
    :title="kit ? `${kit.catalog_item.name} · ${kit.project.name}` : ''"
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
        <span v-if="selected.length" class="muted">{{
          t('workbench.kit.selected', { count: selected.length })
        }}</span>
        <Button
          v-if="selected.length === 1"
          :label="t('common.edit')"
          size="small"
          text
          data-test="miniature-details"
          @click="detail = kit.miniatures.find((m) => m.id === selected[0]) ?? null"
        />
        <Button
          :label="
            selected.length ? t('workbench.kit.clearSelection') : t('workbench.kit.selectAll')
          "
          size="small"
          text
          data-test="select-all"
          @click="selected = selected.length ? [] : kit.miniatures.map((m) => m.id)"
        />
      </div>
      <MiniatureStrip v-model:selected="selected" :miniatures="kit.miniatures" />
      <ul v-if="notes.length" class="list-reset painting__notes" data-test="note-chips">
        <li v-for="note in notes" :key="note.id">
          <button
            type="button"
            class="painting__note"
            :data-test="`note-chip-${note.id}`"
            @click="openNote(note)"
          >
            <NotebookPen :size="14" aria-hidden="true" />
            <span v-if="note.place.miniature" class="painting__note-who"
              >{{ note.place.miniature.name }}:</span
            >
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
        :alt="kit.catalog_item.name"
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
      <input
        ref="photoInput"
        type="file"
        accept="image/*"
        capture="environment"
        class="painting__file"
        data-test="kit-photo-input"
        @change="onPhoto"
      />
      <Button
        :label="t('workbench.kit.photo')"
        :loading="uploading"
        severity="secondary"
        size="large"
        @click="photoInput?.click()"
      >
        <template #icon><Camera :size="20" aria-hidden="true" /></template>
      </Button>
      <Button
        :label="t('workbench.kit.note')"
        severity="secondary"
        size="large"
        data-test="open-note"
        @click="openNote(null)"
      >
        <template #icon><NotebookPen :size="20" aria-hidden="true" /></template>
      </Button>
      <Button
        :label="t('workbench.kit.status')"
        size="large"
        data-test="open-status"
        @click="statusOpen = true"
      >
        <template #icon><CircleDot :size="20" aria-hidden="true" /></template>
      </Button>
    </div>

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
      :default-stage="selectedMiniature?.status ?? null"
      :place-label="notePlace"
      @saved="load"
      @deleted="loadNotes"
    />
    <MiniatureDialog
      v-model:visible="detailOpen"
      :miniature="detail"
      :schemes="kit.available_schemes"
      :saving="saving"
      @save="saveMiniature"
      @remove="removeMiniature"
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

.painting__note-who {
  font-weight: 600;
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

.painting__file {
  display: none;
}

@media (min-width: 768px) {
  .painting__bar {
    bottom: 0;
    left: var(--app-rail-width);
  }
}
</style>
