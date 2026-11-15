<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import SelectButton from 'primevue/selectbutton'
import Textarea from 'primevue/textarea'
import { useConfirm } from 'primevue/useconfirm'
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-vue-next'
import type { Paint } from '@/api/paints'
import { getNote, updateNote } from '@/api/notes'
import * as api from '@/api/workbench'
import type { MixUnit } from '@/api/workbench'
import PageHeader from '@/components/ui/PageHeader.vue'
import TagInput from '@/components/collection/TagInput.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import PaintPicker from '@/components/workbench/PaintPicker.vue'
import { useNotify } from '@/composables/useNotify'

interface EditablePaint {
  id: number
  name: string
  hex: string | null
  brand: string
  owned: number
  amount: number | null
}

interface EditableStep {
  key: number
  description: string
  notes: string
  mixUnit: MixUnit
  paints: EditablePaint[]
}

// Recipe editor (03-workbench, screens 4 and 5): steps of one paint, or several as a
// mix with amounts. Paints come from Paint Vault, owned and not owned alike; when
// saving, paints I don't own are offered for the wishlist in one confirmation.
// Opened from a scheme part (?part=), the new recipe is assigned to it. Opened from a
// note (?note=, "Turn into recipe"), it starts with one step per linked paint and
// the note's text; saving marks the note as converted (03b-1).
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const name = ref('')
const notes = ref('')
const tags = ref<string[]>([])
const steps = ref<EditableStep[]>([])
const saving = ref(false)
const error = ref<string | null>(null)
let nextKey = 1

const editing = computed(() => props.id !== undefined)
const partId = computed(() =>
  typeof route.query.part === 'string' ? Number(route.query.part) : null,
)
const units = computed(() =>
  (['drops', 'parts', 'percent'] as const).map((value) => ({
    value,
    label: t(`workbench.recipe.units.${value}`),
  })),
)
const backTo = computed(() =>
  typeof route.query.scheme === 'string'
    ? {
        name: 'scheme',
        params: { id: route.query.scheme },
        query: route.query.kit ? { kit: route.query.kit } : {},
      }
    : { name: 'workbench', query: { view: 'recipes' } },
)

function emptyStep(): EditableStep {
  return { key: nextKey++, description: '', notes: '', mixUnit: 'drops', paints: [] }
}

const noteId = computed(() =>
  !props.id && typeof route.query.note === 'string' ? Number(route.query.note) : null,
)

async function fromNote(id: number) {
  try {
    const note = await getNote(id)
    notes.value = note.body ?? ''
    steps.value = note.paints.map((paint) => ({
      ...emptyStep(),
      paints: [
        {
          id: paint.id,
          name: paint.name,
          hex: paint.hex,
          brand: paint.brand,
          owned: paint.owned_quantity,
          amount: null,
        },
      ],
    }))
    if (!steps.value.length) steps.value = [emptyStep()]
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
}

onMounted(async () => {
  if (!props.id) {
    steps.value = [emptyStep()]
    if (noteId.value) await fromNote(noteId.value)
    return
  }
  try {
    const recipe = await api.getRecipe(Number(props.id))
    name.value = recipe.name
    notes.value = recipe.notes ?? ''
    tags.value = recipe.tags.map((tag) => tag.name)
    steps.value = recipe.steps.map((step) => ({
      key: nextKey++,
      description: step.description ?? '',
      notes: step.notes ?? '',
      mixUnit: step.mix_unit ?? 'drops',
      paints: step.paints.map(({ paint, amount }) => ({
        id: paint.id,
        name: paint.name,
        hex: paint.hex,
        brand: paint.brand,
        owned: paint.owned_quantity,
        amount,
      })),
    }))
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
})

function addPaint(step: EditableStep, paint: Paint) {
  step.paints.push({
    id: paint.id,
    name: paint.name,
    hex: paint.hex,
    brand: paint.brand.name,
    owned: paint.owned?.quantity ?? 0,
    amount: step.paints.length ? 1 : null,
  })
  if (step.paints.length === 2 && step.paints[0]!.amount === null) step.paints[0]!.amount = 1
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= steps.value.length) return
  const copy = [...steps.value]
  ;[copy[index], copy[target]] = [copy[target]!, copy[index]!]
  steps.value = copy
}

function payload(): api.RecipeInput {
  return {
    name: name.value.trim(),
    notes: notes.value.trim() || null,
    tag_names: tags.value,
    steps: steps.value.map((step) => {
      const isMix = step.paints.length > 1
      return {
        description: step.description.trim() || null,
        notes: step.notes.trim() || null,
        mix_unit: isMix ? step.mixUnit : null,
        paints: step.paints.map((paint) => ({
          paint_id: paint.id,
          amount: isMix ? paint.amount : null,
        })),
      }
    }),
  }
}

async function save() {
  saving.value = true
  error.value = null
  try {
    const saved = props.id
      ? await api.updateRecipe(Number(props.id), payload())
      : await api.createRecipe(payload())
    if (partId.value) await api.updatePart(partId.value, { recipe_id: saved.id })
    if (noteId.value) await updateNote(noteId.value, { status: 'converted', recipe_id: saved.id })
    notify.success(t('workbench.recipe.saved'))
    const missing = await api.recipeMissingPaints(saved.id)
    if (missing.length) {
      confirm.require({
        message: t('workbench.recipe.missingMessage', missing.length),
        acceptLabel: t('workbench.recipe.addToWishlist'),
        rejectLabel: t('workbench.recipe.notNow'),
        accept: async () => {
          await api
            .addPaintsToWishlist(missing.map((paint) => paint.id))
            .catch((caught) => notify.error(caught))
          await leave(saved.id)
        },
        reject: () => leave(saved.id),
      })
    } else {
      await leave(saved.id)
    }
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}

// Back to the scheme when editing a part's recipe; otherwise stay on the saved recipe.
function leave(recipeId: number) {
  return partId.value
    ? router.push(backTo.value)
    : router.replace({ name: 'recipe', params: { id: recipeId } })
}

function deleteRecipe() {
  confirm.require({
    message: t('workbench.recipe.deleteConfirm', { name: name.value }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteRecipe(Number(props.id))
        notify.success(t('workbench.recipe.deleted'))
        await router.replace({ name: 'workbench', query: { view: 'recipes' } })
      } catch (caught) {
        notify.error(caught)
      }
    },
  })
}
</script>

<template>
  <PageHeader
    :title="editing ? t('workbench.recipe.editTitle') : t('workbench.recipe.newTitle')"
    :back-to="backTo"
  >
    <template v-if="editing" #actions>
      <Button
        :aria-label="t('common.delete')"
        severity="danger"
        text
        data-test="delete"
        @click="deleteRecipe"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </Button>
    </template>
  </PageHeader>
  <form class="form" novalidate data-test="recipe-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>
    <div class="form-field">
      <label for="recipe-name">{{ t('workbench.recipe.name') }}</label>
      <InputText
        v-model="name"
        id="recipe-name"
        :placeholder="t('workbench.recipe.namePlaceholder')"
        fluid
      />
    </div>

    <fieldset class="recipe__steps">
      <legend class="section__title">{{ t('workbench.recipe.steps') }}</legend>
      <div v-for="(step, index) in steps" :key="step.key" class="recipe__step" data-test="step">
        <div class="recipe__step-header">
          <strong>{{ t('workbench.recipe.step', { n: index + 1 }) }}</strong>
          <Button
            :aria-label="t('workbench.recipe.moveUp')"
            severity="secondary"
            text
            size="small"
            @click="move(index, -1)"
          >
            <ArrowUp :size="16" aria-hidden="true" />
          </Button>
          <Button
            :aria-label="t('workbench.recipe.moveDown')"
            severity="secondary"
            text
            size="small"
            @click="move(index, 1)"
          >
            <ArrowDown :size="16" aria-hidden="true" />
          </Button>
          <Button
            :aria-label="t('workbench.recipe.removeStep')"
            severity="danger"
            text
            size="small"
            data-test="remove-step"
            @click="steps.splice(index, 1)"
          >
            <Trash2 :size="16" aria-hidden="true" />
          </Button>
        </div>
        <InputText
          v-model="step.description"
          :aria-label="t('workbench.recipe.description')"
          :placeholder="t('workbench.recipe.descriptionPlaceholder')"
          fluid
        />
        <ul class="list-reset recipe__paints">
          <li v-for="(paint, paintIndex) in step.paints" :key="paint.id" class="recipe__paint">
            <PaintSwatch :hex="paint.hex" :size="20" />
            <span class="recipe__paint-name"
              >{{ paint.name }} <span class="muted">{{ paint.brand }}</span></span
            >
            <span class="recipe__owned" :class="{ muted: !paint.owned }">
              {{
                paint.owned
                  ? t('workbench.recipe.owned', { count: paint.owned })
                  : t('workbench.recipe.notOwned')
              }}
            </span>
            <InputNumber
              v-if="step.paints.length > 1"
              v-model="paint.amount"
              :aria-label="t('workbench.recipe.amount')"
              :min="0.1"
              :max-fraction-digits="2"
              input-class="recipe__amount"
            />
            <Button
              :aria-label="t('workbench.recipe.removePaint')"
              severity="secondary"
              text
              size="small"
              @click="step.paints.splice(paintIndex, 1)"
            >
              <X :size="16" aria-hidden="true" />
            </Button>
          </li>
        </ul>
        <div v-if="step.paints.length > 1" class="recipe__unit">
          <span id="mix-unit-label">{{ t('workbench.recipe.mixUnit') }}</span>
          <SelectButton
            v-model="step.mixUnit"
            :options="units"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            aria-labelledby="mix-unit-label"
            size="small"
          />
        </div>
        <PaintPicker
          :input-id="`step-paint-${step.key}`"
          @select="(paint) => addPaint(step, paint)"
        />
      </div>
      <Button
        :label="t('workbench.recipe.addStep')"
        severity="secondary"
        outlined
        data-test="add-step"
        @click="steps.push(emptyStep())"
      >
        <template #icon><Plus :size="16" aria-hidden="true" /></template>
      </Button>
    </fieldset>

    <div class="form-field">
      <label for="recipe-notes">{{ t('workbench.recipe.notes') }}</label>
      <Textarea v-model="notes" id="recipe-notes" rows="2" auto-resize fluid />
    </div>
    <div class="form-field">
      <label for="recipe-tags">{{ t('workbench.recipe.tags') }}</label>
      <TagInput v-model="tags" input-id="recipe-tags" />
    </div>
    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!name.trim()" />
    </div>
  </form>
</template>

<style scoped>
.recipe__steps {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 0;
  padding: 0;
  border: none;
}

.recipe__step {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  border: 1px solid var(--app-border);
  border-radius: 0.75rem;
}

.recipe__step-header {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.recipe__step-header strong {
  flex: 1;
}

.recipe__paints {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.recipe__paint {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.recipe__paint-name {
  flex: 1;
  min-width: 0;
}

.recipe__owned {
  font-size: 0.75rem;
}

.recipe__paint :deep(.recipe__amount) {
  width: 4rem;
}

.recipe__unit {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.875rem;
}
</style>
