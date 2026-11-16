<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import Textarea from 'primevue/textarea'
import { ArrowDown, ArrowUp, X } from 'lucide-vue-next'
import * as api from '@/api/armies'
import type { Paint } from '@/api/paints'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import PaintPicker from '@/components/workbench/PaintPicker.vue'
import { useNotify } from '@/composables/useNotify'

interface EditableEntry {
  key: number
  paint: { id: number; name: string; hex: string | null } | null
  label: string
  role: string
}

// Add or edit an army: name, concept (the idea in words) and palette: paints from
// Paint Vault or free colour names ("cream"), each with an optional role
// (03-workbench, "Phase 03c").
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const router = useRouter()
const notify = useNotify()

const name = ref('')
const concept = ref('')
const palette = ref<EditableEntry[]>([])
const saving = ref(false)
const error = ref<string | null>(null)
let nextKey = 1

const editing = computed(() => props.id !== undefined)
const backTo = computed(() =>
  props.id
    ? { name: 'army', params: { id: props.id } }
    : { name: 'workbench', query: { view: 'armies' } },
)

onMounted(async () => {
  if (!props.id) return
  try {
    const army = await api.getArmy(Number(props.id))
    name.value = army.name
    concept.value = army.concept ?? ''
    palette.value = army.palette.map((entry) => ({
      key: nextKey++,
      paint: entry.paint && { id: entry.paint.id, name: entry.paint.name, hex: entry.paint.hex },
      label: entry.label ?? '',
      role: entry.role ?? '',
    }))
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
})

function addPaint(paint: Paint) {
  palette.value = [
    ...palette.value,
    {
      key: nextKey++,
      paint: { id: paint.id, name: paint.name, hex: paint.hex },
      label: '',
      role: '',
    },
  ]
}

function addColourName() {
  palette.value = [...palette.value, { key: nextKey++, paint: null, label: '', role: '' }]
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= palette.value.length) return
  const copy = [...palette.value]
  ;[copy[index], copy[target]] = [copy[target]!, copy[index]!]
  palette.value = copy
}

async function save() {
  saving.value = true
  error.value = null
  try {
    const input: api.ArmyInput = {
      name: name.value.trim(),
      concept: concept.value.trim() || null,
      palette: palette.value
        .filter((entry) => entry.paint || entry.label.trim())
        .map((entry) => ({
          paint_id: entry.paint?.id ?? null,
          label: entry.paint ? null : entry.label.trim(),
          role: entry.role.trim() || null,
        })),
    }
    const saved = props.id
      ? await api.updateArmy(Number(props.id), input)
      : await api.createArmy(input)
    notify.success(t('common.saved'))
    await router.replace({ name: 'army', params: { id: saved.id } })
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <PageHeader
    :title="editing ? t('workbench.armies.editTitle') : t('workbench.armies.newTitle')"
    :back-to="backTo"
  />
  <form class="form" novalidate data-test="army-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>
    <div class="form-field">
      <label for="army-name">{{ t('workbench.armies.name') }}</label>
      <InputText
        v-model="name"
        id="army-name"
        :placeholder="t('workbench.armies.namePlaceholder')"
        autocomplete="off"
        fluid
      />
    </div>
    <div class="form-field">
      <label for="army-concept">{{ t('workbench.armies.concept') }}</label>
      <Textarea
        v-model="concept"
        id="army-concept"
        rows="4"
        auto-resize
        :placeholder="t('workbench.armies.conceptPlaceholder')"
        fluid
      />
    </div>
    <div class="form-field">
      <span>{{ t('workbench.armies.palette') }}</span>
      <ul v-if="palette.length" class="list-reset army-form__palette" data-test="palette-editor">
        <li v-for="(entry, index) in palette" :key="entry.key" class="army-form__entry">
          <span v-if="entry.paint" class="army-form__paint">
            <PaintSwatch :hex="entry.paint.hex" :size="20" />
            <span>{{ entry.paint.name }}</span>
          </span>
          <InputText
            v-else
            v-model="entry.label"
            :aria-label="t('workbench.armies.colourName')"
            :placeholder="t('workbench.armies.colourName')"
            class="army-form__label"
            data-test="palette-label"
          />
          <InputText
            v-model="entry.role"
            :aria-label="t('workbench.armies.role')"
            :placeholder="t('workbench.armies.rolePlaceholder')"
            class="army-form__role"
            data-test="palette-role"
          />
          <Button
            :aria-label="t('workbench.armies.moveUp')"
            :disabled="index === 0"
            severity="secondary"
            text
            size="small"
            @click="move(index, -1)"
          >
            <ArrowUp :size="16" aria-hidden="true" />
          </Button>
          <Button
            :aria-label="t('workbench.armies.moveDown')"
            :disabled="index === palette.length - 1"
            severity="secondary"
            text
            size="small"
            @click="move(index, 1)"
          >
            <ArrowDown :size="16" aria-hidden="true" />
          </Button>
          <Button
            :aria-label="t('workbench.armies.removeColour')"
            severity="secondary"
            text
            size="small"
            data-test="palette-remove"
            @click="palette = palette.filter((e) => e.key !== entry.key)"
          >
            <X :size="16" aria-hidden="true" />
          </Button>
        </li>
      </ul>
      <div class="army-form__add">
        <PaintPicker input-id="army-paint" @select="addPaint" />
        <Button
          :label="t('workbench.armies.addColourName')"
          severity="secondary"
          outlined
          data-test="add-colour-name"
          @click="addColourName"
        />
      </div>
      <span class="form-field__hint">{{ t('workbench.armies.paletteHint') }}</span>
    </div>
    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!name.trim()" />
    </div>
  </form>
</template>

<style scoped>
.army-form__palette {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.army-form__entry {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.army-form__paint {
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  font-weight: 600;
}

.army-form__label,
.army-form__role {
  flex: 1;
  min-width: 0;
}

.army-form__add {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.army-form__add > :first-child {
  flex: 1;
  min-width: 12rem;
}
</style>
