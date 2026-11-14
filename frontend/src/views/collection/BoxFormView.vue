<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { Trash2 } from 'lucide-vue-next'
import * as api from '@/api/collection'
import PageHeader from '@/components/ui/PageHeader.vue'
import ModelPicker from '@/components/collection/ModelPicker.vue'
import { useNotify } from '@/composables/useNotify'

interface Line {
  catalog_item_id: number
  name: string
  quantity: number
}

// Add or edit a box with its contents (01-collection, screen 5). Each content
// line is one model × quantity; a new name becomes a stub on the spot.
// Opened from a new Workbench project ("New box…"), it goes back there with the box
// selected (03-workbench, "03a review changes"). Only that fixed route is accepted.
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const notify = useNotify()

const name = ref('')
const sku = ref('')
const sourceUrl = ref('')
const lines = ref<Line[]>([])
const saving = ref(false)
const error = ref<string | null>(null)

const editing = computed(() => props.id !== undefined)
const projectName = typeof route.query.name === 'string' ? route.query.name : undefined
const fromProject = !props.id && route.query.return === 'project-new'
const backToProject = (box?: number) => ({
  name: 'project-new',
  query: { ...(projectName ? { name: projectName } : {}), ...(box ? { box: String(box) } : {}) },
})

onMounted(async () => {
  if (!props.id) return
  try {
    const box = await api.getProduct(Number(props.id))
    name.value = box.name
    sku.value = box.sku ?? ''
    sourceUrl.value = box.source_url ?? ''
    lines.value = box.contents.map((line) => ({
      catalog_item_id: line.catalog_item.id,
      name: line.catalog_item.name,
      quantity: line.quantity,
    }))
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
})

function addLine(model: { id: number; name: string }) {
  if (lines.value.some((line) => line.catalog_item_id === model.id)) {
    error.value = t('collection.box.duplicateLine')
    return
  }
  error.value = null
  lines.value = [...lines.value, { catalog_item_id: model.id, name: model.name, quantity: 1 }]
}

function removeLine(index: number) {
  lines.value = lines.value.filter((_, i) => i !== index)
}

async function save() {
  saving.value = true
  error.value = null
  try {
    const input = {
      name: name.value.trim(),
      sku: sku.value.trim() || null,
      source_url: sourceUrl.value.trim() || null,
      contents: lines.value.map(({ catalog_item_id, quantity }) => ({ catalog_item_id, quantity })),
    }
    const saved = props.id
      ? await api.updateProduct(Number(props.id), input)
      : await api.createProduct(input)
    notify.success(t('common.saved'))
    await router.replace(
      fromProject ? backToProject(saved.id) : { name: 'box', params: { id: saved.id } },
    )
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}

const backTo = computed(() => {
  if (props.id) return { name: 'box', params: { id: props.id } }
  return fromProject ? backToProject() : { name: 'collection', query: { view: 'boxes' } }
})
</script>

<template>
  <PageHeader
    :title="editing ? t('collection.box.editTitle') : t('collection.box.newTitle')"
    :back-to="backTo"
  />
  <form class="form" novalidate data-test="box-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>

    <div class="form-field">
      <label for="box-name">{{ t('collection.box.name') }}</label>
      <InputText v-model="name" id="box-name" name="name" autocomplete="off" required fluid />
    </div>

    <fieldset class="box-form__contents">
      <legend class="section__title">{{ t('collection.box.contents') }}</legend>
      <ul class="list-reset box-form__lines" data-test="lines">
        <li v-for="(line, index) in lines" :key="line.catalog_item_id" class="box-form__line">
          <span class="box-form__line-name">{{ line.name }}</span>
          <InputNumber
            v-model="line.quantity"
            :aria-label="t('collection.box.quantity')"
            :min="1"
            input-class="box-form__qty"
            show-buttons
            button-layout="horizontal"
          />
          <Button
            :aria-label="t('collection.box.removeLine')"
            severity="secondary"
            text
            @click="removeLine(index)"
          >
            <Trash2 :size="18" aria-hidden="true" />
          </Button>
        </li>
      </ul>
      <ModelPicker
        input-id="box-add-model"
        :label="t('collection.box.addLine')"
        @select="addLine"
      />
    </fieldset>

    <div class="form-field">
      <label for="box-sku"
        >{{ t('collection.box.sku') }}
        <span class="muted">({{ t('common.optional') }})</span></label
      >
      <InputText v-model="sku" id="box-sku" autocomplete="off" fluid />
    </div>
    <div class="form-field">
      <label for="box-url"
        >{{ t('collection.box.sourceUrl') }}
        <span class="muted">({{ t('common.optional') }})</span></label
      >
      <InputText
        v-model="sourceUrl"
        id="box-url"
        type="url"
        inputmode="url"
        autocomplete="off"
        fluid
      />
    </div>

    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!name.trim()" />
    </div>
  </form>
</template>

<style scoped>
.box-form__contents {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin: 0;
  padding: 0;
  border: none;
}

.box-form__lines {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.box-form__line {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.box-form__line-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.box-form__line :deep(.box-form__qty) {
  width: 3rem;
  text-align: center;
}
</style>
