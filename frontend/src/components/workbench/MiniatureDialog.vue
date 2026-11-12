<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import * as api from '@/api/workbench'
import type { Miniature, MiniatureHistory, SchemeSummary } from '@/api/workbench'
import { formatDate } from '@/i18n/format'

// One miniature: rename it ("Sergeant"), give it its own scheme, see its history,
// or remove it while it's still in the box (03-workbench, "Decisions on screens").
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{
  miniature: Miniature | null
  schemes: SchemeSummary[]
  saving?: boolean
}>()
const emit = defineEmits<{ save: [{ name: string; scheme_id: number | null }]; remove: [] }>()

const { t, locale } = useI18n()
const name = ref('')
const schemeId = ref<number | null>(null)
const history = ref<MiniatureHistory[]>([])

const schemeOptions = computed(() => [
  { id: null, name: t('workbench.miniature.sameAsKit') },
  ...props.schemes.map((s) => ({ id: s.id, name: s.name })),
])

watch(visible, async (open) => {
  if (!open || !props.miniature) return
  name.value = props.miniature.name
  schemeId.value = props.miniature.scheme?.id ?? null
  history.value = []
  try {
    history.value = (await api.getMiniature(props.miniature.id)).history
  } catch {
    history.value = []
  }
})

const statusLabel = (status: string | null) => (status ? t(`statuses.${status}`) : '—')
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="miniature?.name ?? ''"
    modal
    :style="{ width: '24rem' }"
  >
    <form
      v-if="miniature"
      class="form miniature-dialog"
      data-test="miniature-form"
      @submit.prevent="emit('save', { name: name.trim(), scheme_id: schemeId })"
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
  </Dialog>
</template>

<style scoped>
.miniature-dialog {
  padding: 0;
}
</style>
