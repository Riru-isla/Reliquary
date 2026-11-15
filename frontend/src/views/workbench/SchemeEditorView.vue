<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { ArrowDown, ArrowUp, BookOpen, ChevronRight, Plus, Trash2, X } from 'lucide-vue-next'
import { fetchAll } from '@/api/client'
import { uploadPhoto } from '@/api/collection'
import { listNotes, type Note } from '@/api/notes'
import * as api from '@/api/workbench'
import type { Recipe, Scheme, SchemePart } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import PinEditor from '@/components/workbench/PinEditor.vue'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import { useNotify } from '@/composables/useNotify'

// The scheme editor (03-workbench, screen 4): build the parts tree (add, rename, nest,
// reorder), give each part a recipe (pick one or create it on the spot), add photos
// and pin the child parts on them.
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const scheme = ref<Scheme | null>(null)
const recipes = ref<Recipe[]>([])
const loadError = ref<unknown>(null)
const name = ref('')
const notes = ref('')
const openPart = ref<number | null>(null)
const newPartName = ref('')
const partName = ref('')
const pinTarget = ref<number | null>(null)
const busy = ref(false)
// Notes on the open part (03b-1).
const partNotes = ref<Note[]>([])
const noteEditing = ref<Note | null>(null)
const noteOpen = ref(false)

async function loadPartNotes(partId: number | null) {
  partNotes.value = []
  if (!partId) return
  try {
    partNotes.value = (
      await listNotes({ subject_type: 'scheme_part', subject_id: partId, per_page: 100 })
    ).data
  } catch {
    partNotes.value = []
  }
}
watch(openPart, loadPartNotes)

function openNote(note: Note | null) {
  noteEditing.value = note
  noteOpen.value = true
}

const kitId = computed(() => (typeof route.query.kit === 'string' ? route.query.kit : null))
const backTo = computed(() =>
  kitId.value ? { name: 'kit', params: { id: kitId.value } } : { name: 'workbench' },
)

async function load() {
  try {
    scheme.value = await api.getScheme(Number(props.id))
    // Opened from a note on a part: start with that part open.
    const wanted = Number(route.query.part)
    if (openPart.value === null && scheme.value.parts.some((part) => part.id === wanted)) {
      openPart.value = wanted
    }
    name.value = scheme.value.name
    notes.value = scheme.value.notes ?? ''
  } catch (error) {
    loadError.value = error
  }
}

async function loadRecipes() {
  recipes.value = await fetchAll<Recipe>('/recipes')
}

const childrenOf = (id: number | null) =>
  (scheme.value?.parts ?? [])
    .filter((part) => part.parent_id === id)
    .sort((a, b) => a.position - b.position || a.id - b.id)

// Parts in tree order, with their depth, for an indented list.
const rows = computed(() => {
  const result: { part: SchemePart; depth: number }[] = []
  const walk = (parentId: number | null, depth: number) => {
    for (const part of childrenOf(parentId)) {
      result.push({ part, depth })
      walk(part.id, depth + 1)
    }
  }
  walk(null, 0)
  return result
})
const selected = computed(
  () => scheme.value?.parts.find((part) => part.id === openPart.value) ?? null,
)
const moveTargets = computed(() => {
  if (!selected.value) return []
  const excluded = new Set<number>([selected.value.id])
  const collect = (id: number) =>
    childrenOf(id).forEach((child) => (excluded.add(child.id), collect(child.id)))
  collect(selected.value.id)
  return rows.value.filter(({ part }) => !excluded.has(part.id)).map(({ part }) => part)
})
const pinsOf = (part: SchemePart, photoIndex: number) =>
  (part.photos[photoIndex]?.pins ?? []).map((pin) => ({
    key: pin.scheme_part_id,
    label: String(childrenOf(part.id).findIndex((child) => child.id === pin.scheme_part_id) + 1),
    x: pin.x,
    y: pin.y,
  }))

async function act(action: () => Promise<unknown>) {
  busy.value = true
  try {
    await action()
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    busy.value = false
  }
}

function openPanel(part: SchemePart) {
  openPart.value = openPart.value === part.id ? null : part.id
  partName.value = part.name
  newPartName.value = ''
  pinTarget.value = null
  if (openPart.value && !recipes.value.length)
    void loadRecipes().catch((error) => notify.error(error))
}

const saveScheme = () =>
  act(async () => {
    await api.updateScheme(Number(props.id), {
      name: name.value.trim(),
      notes: notes.value.trim() || null,
    })
    notify.success(t('workbench.scheme.saved'))
  })
const addPart = (parentId: number) =>
  act(async () => {
    await api.createPart({
      scheme_id: Number(props.id),
      parent_id: parentId,
      name: newPartName.value.trim(),
    })
    newPartName.value = ''
  })
const renamePart = (part: SchemePart) =>
  act(() => api.updatePart(part.id, { name: partName.value.trim() }))
const setRecipe = (part: SchemePart, recipeId: number | null) =>
  act(() => api.updatePart(part.id, { recipe_id: recipeId }))
const moveInto = (part: SchemePart, parentId: number) =>
  act(() =>
    api.updatePart(part.id, { parent_id: parentId, position: childrenOf(parentId).length + 1 }),
  )

// Swap positions with the sibling above or below.
function reorder(part: SchemePart, direction: -1 | 1) {
  const siblings = childrenOf(part.parent_id)
  const index = siblings.findIndex((s) => s.id === part.id)
  const other = siblings[index + direction]
  if (!other) return
  void act(async () => {
    await api.updatePart(part.id, { position: index + direction + 1 })
    await api.updatePart(other.id, { position: index + 1 })
  })
}

function deletePart(part: SchemePart) {
  confirm.require({
    message: t('workbench.scheme.deletePartConfirm', { name: part.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: () =>
      act(async () => {
        await api.deletePart(part.id)
        openPart.value = null
      }),
  })
}

const newRecipeForPart = (part: SchemePart) =>
  router.push({
    name: 'recipe-new',
    query: { part: part.id, scheme: props.id, ...(kitId.value ? { kit: kitId.value } : {}) },
  })
const addPhoto = (part: SchemePart, file: File) =>
  act(() => uploadPhoto('SchemePart', part.id, file))
const place = (photoId: number, pin: { key: number; x: number; y: number }) =>
  act(() => api.placePin({ photo_id: photoId, scheme_part_id: pin.key, x: pin.x, y: pin.y }))
// The selected child part's pin on this part's photos, if it has one.
const targetPin = (part: SchemePart) =>
  part.photos.flatMap((photo) => photo.pins).find((pin) => pin.scheme_part_id === pinTarget.value)
function removePin(part: SchemePart) {
  const pin = targetPin(part)
  if (pin) void act(() => api.deletePin(pin.id))
}

onMounted(load)
</script>

<template>
  <PageHeader :title="scheme?.name ?? ''" :back-to="backTo" />
  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="scheme">
    <form class="form section" data-test="scheme-form" @submit.prevent="saveScheme">
      <div class="form-field">
        <label for="scheme-name">{{ t('workbench.scheme.name') }}</label>
        <InputText
          v-model="name"
          id="scheme-name"
          :placeholder="t('workbench.scheme.namePlaceholder')"
          fluid
        />
      </div>
      <div class="form-field">
        <label for="scheme-notes">{{ t('workbench.scheme.notes') }}</label>
        <Textarea v-model="notes" id="scheme-notes" rows="2" auto-resize fluid />
      </div>
      <div class="form-actions">
        <Button type="submit" :label="t('common.save')" :loading="busy" :disabled="!name.trim()" />
      </div>
    </form>

    <section class="section">
      <h2 class="section__title">{{ t('workbench.scheme.parts') }}</h2>
      <ul class="list-reset scheme-tree" data-test="parts">
        <li v-for="{ part, depth } in rows" :key="part.id" :data-test="`part-row-${part.id}`">
          <button
            type="button"
            class="scheme-tree__row"
            :style="{ paddingLeft: `${depth * 1.25}rem` }"
            :aria-expanded="openPart === part.id"
            @click="openPanel(part)"
          >
            <ChevronRight
              :size="16"
              aria-hidden="true"
              :class="{ 'scheme-tree__open': openPart === part.id }"
            />
            <span class="scheme-tree__name">{{
              part.parent_id ? part.name : `${part.name} (${t('workbench.scheme.root')})`
            }}</span>
            <span class="muted scheme-tree__recipe">{{ part.recipe?.name ?? '' }}</span>
          </button>

          <div v-if="openPart === part.id" class="scheme-tree__panel" data-test="part-panel">
            <form
              v-if="part.parent_id"
              class="scheme-tree__line"
              @submit.prevent="renamePart(part)"
            >
              <InputText v-model="partName" :aria-label="t('workbench.scheme.rename')" fluid />
              <Button
                type="submit"
                :label="t('workbench.scheme.rename')"
                :disabled="!partName.trim()"
                severity="secondary"
              />
            </form>

            <div class="form-field">
              <label :for="`part-recipe-${part.id}`">{{ t('workbench.scheme.recipe') }}</label>
              <div class="scheme-tree__line">
                <Select
                  :model-value="part.recipe?.id ?? null"
                  :input-id="`part-recipe-${part.id}`"
                  :options="recipes"
                  option-label="name"
                  option-value="id"
                  :placeholder="t('workbench.scheme.chooseRecipe')"
                  data-test="part-recipe"
                  filter
                  show-clear
                  fluid
                  @update:model-value="(id: number | null) => setRecipe(part, id ?? null)"
                />
                <Button
                  :aria-label="t('workbench.scheme.createRecipe')"
                  severity="secondary"
                  outlined
                  data-test="new-recipe-for-part"
                  @click="newRecipeForPart(part)"
                >
                  <BookOpen :size="18" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <form class="scheme-tree__line" data-test="add-part" @submit.prevent="addPart(part.id)">
              <InputText
                v-model="newPartName"
                :aria-label="t('workbench.scheme.addInside', { name: part.name })"
                :placeholder="t('workbench.scheme.newPartPlaceholder')"
                fluid
              />
              <Button
                type="submit"
                :disabled="!newPartName.trim()"
                :aria-label="t('workbench.scheme.addInside', { name: part.name })"
              >
                <Plus :size="18" aria-hidden="true" />
              </Button>
            </form>

            <div v-if="part.parent_id" class="scheme-tree__line">
              <Button
                :aria-label="t('workbench.scheme.moveUp')"
                severity="secondary"
                text
                @click="reorder(part, -1)"
              >
                <ArrowUp :size="18" aria-hidden="true" />
              </Button>
              <Button
                :aria-label="t('workbench.scheme.moveDown')"
                severity="secondary"
                text
                @click="reorder(part, 1)"
              >
                <ArrowDown :size="18" aria-hidden="true" />
              </Button>
              <Select
                :options="moveTargets"
                option-label="name"
                option-value="id"
                :placeholder="t('workbench.scheme.moveInto')"
                data-test="move-into"
                fluid
                @update:model-value="(id: number) => moveInto(part, id)"
              />
              <Button
                :aria-label="t('workbench.scheme.deletePart')"
                severity="danger"
                text
                data-test="delete-part"
                @click="deletePart(part)"
              >
                <Trash2 :size="18" aria-hidden="true" />
              </Button>
            </div>

            <div class="form-field">
              <span>{{ t('workbench.scheme.photos') }}</span>
              <template v-if="part.photos.length">
                <p v-if="childrenOf(part.id).length" class="muted scheme-tree__help">
                  {{ t('workbench.scheme.pinsHelp') }}
                </p>
                <p v-else class="muted scheme-tree__help">{{ t('workbench.scheme.noChildren') }}</p>
                <div
                  v-if="childrenOf(part.id).length"
                  class="scheme-tree__targets"
                  data-test="pin-targets"
                >
                  <Button
                    v-for="(child, index) in childrenOf(part.id)"
                    :key="child.id"
                    :label="`${index + 1}. ${child.name}`"
                    :severity="pinTarget === child.id ? 'primary' : 'secondary'"
                    size="small"
                    outlined
                    @click="pinTarget = pinTarget === child.id ? null : child.id"
                  />
                  <Button
                    v-if="pinTarget && targetPin(part)"
                    :label="t('workbench.scheme.removePin')"
                    severity="danger"
                    size="small"
                    text
                    data-test="remove-pin"
                    @click="removePin(part)"
                  >
                    <template #icon><X :size="14" aria-hidden="true" /></template>
                  </Button>
                </div>
                <PinEditor
                  v-for="(photo, photoIndex) in part.photos"
                  :key="photo.id"
                  :src="photo.urls.medium"
                  :alt="part.name"
                  :pins="pinsOf(part, photoIndex)"
                  :selected-key="pinTarget"
                  editable
                  @place="(pin) => place(photo.id, pin)"
                  @select="(key) => (pinTarget = key)"
                />
              </template>
              <div>
                <PhotoUploadButton :loading="busy" @selected="(file) => addPhoto(part, file)" />
              </div>
            </div>

            <div class="form-field" data-test="part-notes">
              <div class="scheme-tree__notes-header">
                <span>{{ t('workbench.notes.title') }}</span>
                <Button
                  :label="t('workbench.notes.add')"
                  size="small"
                  text
                  data-test="part-add-note"
                  @click="openNote(null)"
                />
              </div>
              <NoteList v-if="partNotes.length" :notes="partNotes" @edit="openNote" />
            </div>
          </div>
        </li>
      </ul>
    </section>
    <NoteEditor
      v-if="selected"
      v-model:visible="noteOpen"
      :note="noteEditing"
      :subject="{ type: 'scheme_part', id: selected.id }"
      :place-label="selected.name"
      @saved="loadPartNotes(openPart)"
      @deleted="loadPartNotes(openPart)"
    />
  </template>
</template>

<style scoped>
.scheme-tree__notes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.scheme-tree__row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  width: 100%;
  min-height: 3rem;
  color: var(--app-text);
  font: inherit;
  text-align: left;
  background: none;
  border: none;
  border-bottom: 1px solid var(--app-border);
  cursor: pointer;
}

.scheme-tree__open {
  transform: rotate(90deg);
}

.scheme-tree__name {
  font-weight: 600;
}

.scheme-tree__recipe {
  margin-left: auto;
  font-size: 0.875rem;
}

.scheme-tree__panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.75rem 0 1rem;
  border-bottom: 1px solid var(--app-border);
}

.scheme-tree__line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.scheme-tree__targets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.scheme-tree__help {
  margin: 0;
  font-size: 0.8125rem;
}
</style>
