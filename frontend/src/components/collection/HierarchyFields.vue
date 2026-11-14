<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { Plus } from 'lucide-vue-next'
import AttentionDot from '@/components/ui/AttentionDot.vue'
import { useHierarchyStore } from '@/stores/hierarchy'
import { useNotify } from '@/composables/useNotify'

export interface HierarchyValue {
  game_id: number | null
  faction_id: number | null
  subfaction_id: number | null
}

// Game, faction and subfaction pickers, each filtered by the level above.
// With `allowCreate`, each level can add a new entry inline (01-collection, decision 8).
// `attention` puts a yellow dot with that hint on a level's label ("attention bell").
type Level = 'game' | 'faction' | 'subfaction'
const props = defineProps<{
  modelValue: HierarchyValue
  allowCreate?: boolean
  idPrefix: string
  attention?: Partial<Record<Level, string>>
}>()
const emit = defineEmits<{ 'update:modelValue': [HierarchyValue] }>()

const { t } = useI18n()
const hierarchy = useHierarchyStore()
const notify = useNotify()

// Loads games, factions and subfactions once (shared through the store).
onMounted(() => hierarchy.load().catch((error) => notify.error(error)))

const factions = computed(() => hierarchy.factionsOf(props.modelValue.game_id))
const subfactions = computed(() => hierarchy.subfactionsOf(props.modelValue.faction_id))

const creating = ref<Level | null>(null)
const newName = ref('')
const saving = ref(false)

function update(level: Level, id: number | null) {
  if (level === 'game')
    emit('update:modelValue', { game_id: id, faction_id: null, subfaction_id: null })
  if (level === 'faction')
    emit('update:modelValue', { ...props.modelValue, faction_id: id, subfaction_id: null })
  if (level === 'subfaction') emit('update:modelValue', { ...props.modelValue, subfaction_id: id })
}

function startCreating(level: Level) {
  creating.value = creating.value === level ? null : level
  newName.value = ''
}

async function create() {
  const name = newName.value.trim()
  if (!name || !creating.value) return
  saving.value = true
  try {
    const { game_id, faction_id } = props.modelValue
    if (creating.value === 'game') update('game', (await hierarchy.createGame(name)).id)
    if (creating.value === 'faction')
      update('faction', (await hierarchy.createFaction(name, game_id!)).id)
    if (creating.value === 'subfaction') {
      update('subfaction', (await hierarchy.createSubfaction({ name, faction_id: faction_id! })).id)
    }
    creating.value = null
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

const levels = computed(() => [
  {
    level: 'game' as const,
    options: hierarchy.games,
    value: props.modelValue.game_id,
    disabled: false,
    placeholder: '',
  },
  {
    level: 'faction' as const,
    options: factions.value,
    value: props.modelValue.faction_id,
    disabled: !props.modelValue.game_id,
    placeholder: props.modelValue.game_id ? '' : t('collection.form.chooseGameFirst'),
  },
  {
    level: 'subfaction' as const,
    options: subfactions.value,
    value: props.modelValue.subfaction_id,
    disabled: !props.modelValue.faction_id,
    placeholder: props.modelValue.faction_id ? '' : t('collection.form.chooseFactionFirst'),
  },
])
</script>

<template>
  <div class="hierarchy-fields">
    <div v-for="field in levels" :key="field.level" class="form-field">
      <label :for="`${idPrefix}-${field.level}`"
        >{{ t(`collection.form.${field.level}`) }}
        <AttentionDot v-if="attention?.[field.level]" :hint="attention[field.level]!"
      /></label>
      <div class="hierarchy-fields__row">
        <Select
          :input-id="`${idPrefix}-${field.level}`"
          :model-value="field.value"
          :options="field.options"
          option-label="name"
          option-value="id"
          :disabled="field.disabled"
          :placeholder="field.placeholder"
          :data-test="`select-${field.level}`"
          show-clear
          filter
          fluid
          @update:model-value="(id: number | null) => update(field.level, id ?? null)"
        />
        <Button
          v-if="allowCreate"
          :aria-label="t('collection.form.addNew')"
          :disabled="field.disabled"
          :data-test="`add-${field.level}`"
          severity="secondary"
          outlined
          @click="startCreating(field.level)"
        >
          <Plus :size="18" aria-hidden="true" />
        </Button>
      </div>
      <form
        v-if="creating === field.level"
        class="hierarchy-fields__new"
        :data-test="`new-${field.level}`"
        @submit.prevent.stop="create"
      >
        <InputText
          v-model="newName"
          :aria-label="
            t('collection.form.newName', { level: t(`collection.form.levels.${field.level}`) })
          "
          :placeholder="
            t('collection.form.newName', { level: t(`collection.form.levels.${field.level}`) })
          "
          autofocus
          fluid
        />
        <Button
          type="submit"
          :label="t('common.create')"
          :loading="saving"
          :disabled="!newName.trim()"
        />
      </form>
    </div>
  </div>
</template>

<style scoped>
.hierarchy-fields {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.hierarchy-fields__row,
.hierarchy-fields__new {
  display: flex;
  gap: 0.5rem;
}
</style>
