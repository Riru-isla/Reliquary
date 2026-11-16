<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Select from 'primevue/select'
import Textarea from 'primevue/textarea'
import { fetchAll } from '@/api/client'
import type { ArmySummary } from '@/api/armies'
import type { Product } from '@/api/collection'
import * as api from '@/api/workbench'
import { PROJECT_STATUSES, type ProjectStatus } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import TagInput from '@/components/collection/TagInput.vue'
import { useNotify } from '@/composables/useNotify'
import { fromIsoDate, toIsoDate } from '@/utils/dates'

// Add or edit a project. A new one can start from a box: its contents become the
// kits, with no link to the box (03-workbench, "Also decided").
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const notify = useNotify()

const name = ref('')
const notes = ref('')
const status = ref<ProjectStatus>('planned')
const startedAt = ref<Date | null>(null)
const finishedAt = ref<Date | null>(null)
const tags = ref<string[]>([])
const boxId = ref<number | null>(null)
// The army it belongs to (03c), optional; preset from an army's "New project".
const armyId = ref<number | null>(null)
const armies = ref<ArmySummary[]>([])
const boxes = ref<Product[]>([])
const saving = ref(false)
const error = ref<string | null>(null)

const editing = computed(() => props.id !== undefined)
const statusOptions = computed(() =>
  PROJECT_STATUSES.map((value) => ({ value, label: t(`workbench.projectStatus.${value}`) })),
)

onMounted(async () => {
  // Started from an army's "New project": in that army from the first moment, so a
  // quick Save can't miss it while the list of armies is still loading.
  const presetArmy = !props.id && route.query.army ? Number(route.query.army) : null
  if (presetArmy) armyId.value = presetArmy
  try {
    armies.value = await fetchAll<ArmySummary>('/armies')
    if (!props.id) {
      if (presetArmy && !armies.value.some((candidate) => candidate.id === presetArmy)) {
        armyId.value = null
      }
      // Back from "New box…": the typed name and the new box come in the URL.
      if (typeof route.query.name === 'string') name.value = route.query.name
      boxes.value = await fetchAll<Product>('/products')
      const box = Number(route.query.box)
      if (boxes.value.some((candidate) => candidate.id === box)) boxId.value = box
      return
    }
    const project = await api.getProject(Number(props.id))
    name.value = project.name
    armyId.value = project.army?.id ?? null
    notes.value = project.notes ?? ''
    status.value = project.status
    startedAt.value = project.started_at ? fromIsoDate(project.started_at) : null
    finishedAt.value = project.finished_at ? fromIsoDate(project.finished_at) : null
    tags.value = project.tags.map((tag) => tag.name)
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
})

function newBox() {
  const typed = name.value.trim()
  router.push({
    name: 'box-new',
    query: { return: 'project-new', ...(typed ? { name: typed } : {}) },
  })
}

async function save() {
  saving.value = true
  error.value = null
  try {
    const input: api.ProjectInput = {
      name: name.value.trim(),
      notes: notes.value.trim() || null,
      status: status.value,
      army_id: armyId.value,
      tag_names: tags.value,
    }
    if (editing.value) {
      input.started_at = startedAt.value ? toIsoDate(startedAt.value) : null
      input.finished_at = finishedAt.value ? toIsoDate(finishedAt.value) : null
    }
    const saved = props.id
      ? await api.updateProject(Number(props.id), input)
      : await api.createProject(input, boxId.value)
    notify.success(t('common.saved'))
    await router.replace({ name: 'project', params: { id: saved.id } })
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}

const backTo = computed(() =>
  props.id ? { name: 'project', params: { id: props.id } } : { name: 'workbench' },
)
</script>

<template>
  <PageHeader
    :title="editing ? t('workbench.projectForm.editTitle') : t('workbench.projectForm.newTitle')"
    :back-to="backTo"
  />
  <form class="form" novalidate data-test="project-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>
    <div class="form-field">
      <label for="project-name">{{ t('workbench.projectForm.name') }}</label>
      <InputText
        v-model="name"
        id="project-name"
        :placeholder="t('workbench.projectForm.namePlaceholder')"
        autocomplete="off"
        fluid
      />
    </div>
    <div class="form-field">
      <label for="project-army">{{ t('workbench.projectForm.army') }}</label>
      <Select
        v-model="armyId"
        input-id="project-army"
        :options="armies"
        option-label="name"
        option-value="id"
        :placeholder="t('workbench.projectForm.noArmy')"
        data-test="project-army"
        show-clear
        fluid
      />
    </div>
    <div class="form-field">
      <label for="project-status">{{ t('workbench.projectForm.status') }}</label>
      <Select
        v-model="status"
        input-id="project-status"
        :options="statusOptions"
        option-label="label"
        option-value="value"
        fluid
      />
    </div>
    <template v-if="editing">
      <div class="form-field">
        <label for="project-started">{{ t('workbench.projectForm.startedAt') }}</label>
        <DatePicker v-model="startedAt" input-id="project-started" show-clear fluid />
      </div>
      <div class="form-field">
        <label for="project-finished">{{ t('workbench.projectForm.finishedAt') }}</label>
        <DatePicker v-model="finishedAt" input-id="project-finished" show-clear fluid />
      </div>
    </template>
    <div v-else class="form-field">
      <label for="project-box">{{ t('workbench.projectForm.fromBox') }}</label>
      <Select
        v-model="boxId"
        input-id="project-box"
        :options="boxes"
        option-label="name"
        option-value="id"
        data-test="from-box"
        show-clear
        filter
        fluid
      />
      <span class="form-field__hint">{{ t('workbench.projectForm.fromBoxHint') }}</span>
      <Button
        :label="t('workbench.projectForm.newBox')"
        class="project-form__new-box"
        severity="secondary"
        size="small"
        text
        data-test="new-box"
        @click="newBox"
      />
    </div>
    <div class="form-field">
      <label for="project-notes">{{ t('workbench.projectForm.notes') }}</label>
      <Textarea v-model="notes" id="project-notes" rows="3" auto-resize fluid />
    </div>
    <div class="form-field">
      <label for="project-tags">{{ t('workbench.projectForm.tags') }}</label>
      <TagInput v-model="tags" input-id="project-tags" />
    </div>
    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!name.trim()" />
    </div>
  </form>
</template>

<style scoped>
.project-form__new-box {
  align-self: flex-start;
}
</style>
