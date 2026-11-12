<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import { useConfirm } from 'primevue/useconfirm'
import { Pencil, Plus, Trash2 } from 'lucide-vue-next'
import * as api from '@/api/paints'
import type { CatalogKind } from '@/api/paints'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useNotify } from '@/composables/useNotify'
import { usePaintCatalogStore } from '@/stores/paintCatalog'

interface Entry {
  kind: CatalogKind
  id: number
  name: string
}

// Brands, ranges and types are created freely by imports and forms
// (02-paint-vault, decision 1); this screen tidies them up: add, rename, remove.
const { t } = useI18n()
const catalog = usePaintCatalogStore()
const notify = useNotify()
const confirm = useConfirm()

// Which "new" form is open: 'brand', 'type', or a brand id for a new range.
const adding = ref<'brand' | 'type' | number | null>(null)
const newName = ref('')
const renaming = ref<Entry | null>(null)
const renameVisible = computed({
  get: () => renaming.value !== null,
  set: (open) => {
    if (!open) renaming.value = null
  },
})

function startAdding(target: 'brand' | 'type' | number) {
  adding.value = adding.value === target ? null : target
  newName.value = ''
}

async function add() {
  const name = newName.value.trim()
  if (!name || adding.value === null) return
  try {
    if (adding.value === 'brand') await catalog.createBrand(name)
    else if (adding.value === 'type') await catalog.createType(name)
    else await catalog.createRange(name, adding.value)
    adding.value = null
  } catch (error) {
    notify.error(error)
  }
}

async function saveRename() {
  const { kind, id, name } = renaming.value!
  try {
    await api.renameCatalogEntry(kind, id, name.trim())
    renaming.value = null
    await catalog.load(true)
  } catch (error) {
    notify.error(error)
  }
}

function remove(entry: Entry) {
  confirm.require({
    message: t('paints.catalog.deleteConfirm', { name: entry.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteCatalogEntry(entry.kind, entry.id)
        await catalog.load(true)
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

onMounted(() => catalog.load(true).catch((error) => notify.error(error)))
</script>

<template>
  <PageHeader :title="t('paints.catalog.title')" :back-to="{ name: 'more' }" />
  <p class="section muted catalog__subtitle">{{ t('paints.catalog.subtitle') }}</p>

  <section class="section">
    <div class="catalog__heading">
      <h2 class="section__title">{{ t('paints.catalog.brands') }}</h2>
      <Button
        :label="t('paints.catalog.newBrand')"
        size="small"
        text
        data-test="add-brand"
        @click="startAdding('brand')"
      >
        <template #icon><Plus :size="16" aria-hidden="true" /></template>
      </Button>
    </div>
    <form
      v-if="adding === 'brand'"
      class="catalog__new"
      data-test="new-brand"
      @submit.prevent="add"
    >
      <InputText v-model="newName" :aria-label="t('paints.catalog.newBrand')" autofocus fluid />
      <Button type="submit" :label="t('common.create')" :disabled="!newName.trim()" />
    </form>
    <p v-if="!catalog.brands.length" class="muted catalog__empty">
      {{ t('paints.catalog.empty') }}
    </p>
    <ul class="list-reset catalog__tree" data-test="brands">
      <li v-for="brand in catalog.brands" :key="brand.id">
        <div class="catalog__row catalog__row--brand">
          <span>{{ brand.name }}</span>
          <span class="catalog__actions">
            <Button
              :aria-label="t('paints.catalog.newRange', { brand: brand.name })"
              text
              size="small"
              severity="secondary"
              @click="startAdding(brand.id)"
            >
              <Plus :size="16" aria-hidden="true" />
            </Button>
            <Button
              :aria-label="t('common.edit')"
              text
              size="small"
              severity="secondary"
              @click="renaming = { kind: 'brand', ...brand }"
            >
              <Pencil :size="16" aria-hidden="true" />
            </Button>
            <Button
              :aria-label="t('common.delete')"
              text
              size="small"
              severity="danger"
              @click="remove({ kind: 'brand', ...brand })"
            >
              <Trash2 :size="16" aria-hidden="true" />
            </Button>
          </span>
        </div>
        <form
          v-if="adding === brand.id"
          class="catalog__new catalog__children"
          data-test="new-range"
          @submit.prevent="add"
        >
          <InputText
            v-model="newName"
            :aria-label="t('paints.catalog.newRange', { brand: brand.name })"
            autofocus
            fluid
          />
          <Button type="submit" :label="t('common.create')" :disabled="!newName.trim()" />
        </form>
        <ul class="list-reset catalog__children">
          <li v-for="range in catalog.rangesOf(brand.id)" :key="range.id" class="catalog__row">
            <span>{{ range.name }}</span>
            <span class="catalog__actions">
              <Button
                :aria-label="t('common.edit')"
                text
                size="small"
                severity="secondary"
                @click="renaming = { kind: 'range', id: range.id, name: range.name }"
              >
                <Pencil :size="16" aria-hidden="true" />
              </Button>
              <Button
                :aria-label="t('common.delete')"
                text
                size="small"
                severity="danger"
                @click="remove({ kind: 'range', id: range.id, name: range.name })"
              >
                <Trash2 :size="16" aria-hidden="true" />
              </Button>
            </span>
          </li>
          <li v-if="!catalog.rangesOf(brand.id).length" class="muted catalog__none">
            {{ t('paints.catalog.noRanges') }}
          </li>
        </ul>
      </li>
    </ul>
  </section>

  <section class="section">
    <div class="catalog__heading">
      <h2 class="section__title">{{ t('paints.catalog.types') }}</h2>
      <Button
        :label="t('paints.catalog.newType')"
        size="small"
        text
        data-test="add-type"
        @click="startAdding('type')"
      >
        <template #icon><Plus :size="16" aria-hidden="true" /></template>
      </Button>
    </div>
    <form v-if="adding === 'type'" class="catalog__new" data-test="new-type" @submit.prevent="add">
      <InputText v-model="newName" :aria-label="t('paints.catalog.newType')" autofocus fluid />
      <Button type="submit" :label="t('common.create')" :disabled="!newName.trim()" />
    </form>
    <ul class="list-reset" data-test="types">
      <li v-for="type in catalog.types" :key="type.id" class="catalog__row">
        <span>{{ type.name }}</span>
        <span class="catalog__actions">
          <Button
            :aria-label="t('common.edit')"
            text
            size="small"
            severity="secondary"
            @click="renaming = { kind: 'type', ...type }"
          >
            <Pencil :size="16" aria-hidden="true" />
          </Button>
          <Button
            :aria-label="t('common.delete')"
            text
            size="small"
            severity="danger"
            @click="remove({ kind: 'type', ...type })"
          >
            <Trash2 :size="16" aria-hidden="true" />
          </Button>
        </span>
      </li>
    </ul>
  </section>

  <Dialog
    v-model:visible="renameVisible"
    :header="renaming ? t('paints.catalog.renameTitle', { name: renaming.name }) : ''"
    modal
    :style="{ width: '24rem' }"
  >
    <form
      v-if="renaming"
      class="form catalog__dialog"
      data-test="rename-form"
      @submit.prevent="saveRename"
    >
      <div class="form-field">
        <label for="catalog-rename">{{ t('paints.form.name') }}</label>
        <InputText v-model="renaming.name" id="catalog-rename" fluid />
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="renaming = null" />
        <Button type="submit" :label="t('common.save')" :disabled="!renaming.name.trim()" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.catalog__subtitle {
  margin: 0;
  border-bottom: none;
}

.catalog__heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.catalog__new {
  display: flex;
  gap: 0.5rem;
}

.catalog__empty,
.catalog__none {
  margin: 0;
  font-size: 0.875rem;
}

.catalog__tree {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.catalog__children {
  padding-left: 1rem;
  border-left: 1px solid var(--app-border);
}

.catalog__row {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.5rem;
}

.catalog__row--brand {
  font-weight: 600;
}

.catalog__actions {
  display: flex;
  margin-left: auto;
}

.catalog__dialog {
  padding: 0;
}
</style>
