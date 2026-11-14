<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import * as api from '@/api/collection'
import { KINDS, type Kind } from '@/api/collection'
import AttentionDot from '@/components/ui/AttentionDot.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import HierarchyFields, { type HierarchyValue } from '@/components/collection/HierarchyFields.vue'
import TagInput from '@/components/collection/TagInput.vue'
import { useNotify } from '@/composables/useNotify'
import { useHierarchyStore } from '@/stores/hierarchy'

// Add or edit a model: name, kind, game › faction › subfaction, tags
// (01-collection, screen 6). Photos are added on the model's page.
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const router = useRouter()
const notify = useNotify()
const hierarchyStore = useHierarchyStore()

const name = ref('')
const kind = ref<Kind | null>(null)
const hierarchy = ref<HierarchyValue>({ game_id: null, faction_id: null, subfaction_id: null })
const tags = ref<string[]>([])
const saving = ref(false)
const error = ref<string | null>(null)
// A new model, or one still a stub: its missing fields get a yellow dot ("attention bell").
const stub = ref(true)
const photoMissing = ref(true)
// When editing, the fields appear once the model is loaded: picking a game before
// that would be overwritten by the loaded values.
const ready = ref(props.id === undefined)

const editing = computed(() => props.id !== undefined)
const dot = (field: 'name' | 'photo' | 'game' | 'faction') =>
  t('collection.missing.dot', { what: t(`collection.missing.what.${field}`) })
const attention = computed(() =>
  stub.value
    ? {
        ...(hierarchy.value.game_id ? {} : { game: dot('game') }),
        ...(hierarchy.value.faction_id ? {} : { faction: dot('faction') }),
      }
    : {},
)
const kindOptions = computed(() =>
  KINDS.map((value) => ({ value, label: t(`collection.kinds.${value}`) })),
)

onMounted(async () => {
  try {
    await hierarchyStore.load()
    if (!props.id) return
    const item = await api.getCatalogItem(Number(props.id))
    name.value = item.name
    kind.value = item.kind
    hierarchy.value = {
      game_id: item.game?.id ?? null,
      faction_id: item.faction?.id ?? null,
      subfaction_id: item.subfaction?.id ?? null,
    }
    tags.value = item.tags.map((tag) => tag.name)
    stub.value = item.status === 'stub'
    photoMissing.value = item.missing_fields.includes('photo')
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    ready.value = true
  }
})

async function save() {
  saving.value = true
  error.value = null
  try {
    const input = {
      name: name.value.trim(),
      kind: kind.value,
      ...hierarchy.value,
      tag_names: tags.value,
    }
    const saved = props.id
      ? await api.updateCatalogItem(Number(props.id), input)
      : await api.createCatalogItem(input)
    if (stub.value && editing.value && saved.status === 'reviewed') {
      notify.success(t('collection.missing.completed', { name: saved.name }))
    } else {
      notify.success(t('common.saved'))
    }
    await router.replace({ name: 'model', params: { id: saved.id } })
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}

const backTo = computed(() =>
  props.id
    ? { name: 'model', params: { id: props.id } }
    : { name: 'collection', query: { view: 'models' } },
)
</script>

<template>
  <PageHeader
    :title="editing ? t('collection.form.editTitle') : t('collection.form.newTitle')"
    :back-to="backTo"
  />
  <form v-if="ready" class="form" novalidate data-test="model-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>

    <div class="form-field">
      <label for="model-name">{{ t('collection.form.name') }}</label>
      <InputText v-model="name" id="model-name" name="name" autocomplete="off" required fluid />
    </div>

    <div class="form-field">
      <label for="model-kind">{{ t('collection.form.kind') }}</label>
      <Select
        v-model="kind"
        input-id="model-kind"
        :options="kindOptions"
        option-label="label"
        option-value="value"
        :placeholder="t('collection.form.noKind')"
        show-clear
        fluid
      />
    </div>

    <HierarchyFields v-model="hierarchy" id-prefix="model" allow-create :attention="attention" />
    <p v-if="stub && photoMissing" class="muted model-form__photo" data-test="photo-hint">
      <AttentionDot :hint="dot('photo')" />{{ t('collection.missing.photoOnPage') }}
    </p>

    <div class="form-field">
      <label for="model-tags">{{ t('collection.form.tags') }}</label>
      <TagInput v-model="tags" input-id="model-tags" />
    </div>

    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!name.trim()" />
    </div>
  </form>
</template>

<style scoped>
.model-form__photo {
  margin: 0;
  font-size: 0.875rem;
}
</style>
