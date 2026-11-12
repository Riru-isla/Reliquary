<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import { useConfirm } from 'primevue/useconfirm'
import { Pencil, Trash2 } from 'lucide-vue-next'
import * as api from '@/api/collection'
import type { SubfactionInput } from '@/api/collection'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useNotify } from '@/composables/useNotify'
import { useHierarchyStore } from '@/stores/hierarchy'

type Level = 'game' | 'faction' | 'subfaction'
interface Editing {
  level: Level
  id: number
  name: string
  aliases: string
}

// Games & factions management (01-collection, screen 7): one form to create a
// subfaction with its game and faction picked or created inline; rename; aliases.
const { t } = useI18n()
const hierarchy = useHierarchyStore()
const notify = useNotify()
const confirm = useConfirm()

const modes = computed(() => [
  { value: 'existing', label: t('collection.hierarchy.existing') },
  { value: 'new', label: t('collection.hierarchy.new') },
])
const gameMode = ref<'existing' | 'new'>('existing')
const factionMode = ref<'existing' | 'new'>('existing')
const gameId = ref<number | null>(null)
const gameName = ref('')
const factionId = ref<number | null>(null)
const factionName = ref('')
const subfactionName = ref('')
const creating = ref(false)

// With nothing to pick from, "new" is the only choice, whatever the switch says.
const effectiveGameMode = computed(() => (hierarchy.games.length ? gameMode.value : 'new'))
const factionOptions = computed(() =>
  effectiveGameMode.value === 'existing' ? hierarchy.factionsOf(gameId.value) : [],
)
const effectiveFactionMode = computed(() =>
  effectiveGameMode.value === 'new' || !factionOptions.value.length ? 'new' : factionMode.value,
)
const canCreate = computed(() => {
  const hasGame = effectiveGameMode.value === 'new' ? gameName.value.trim() : gameId.value
  const hasFaction =
    effectiveFactionMode.value === 'new' ? factionName.value.trim() : factionId.value
  return Boolean(hasGame && hasFaction && subfactionName.value.trim())
})

function input(): SubfactionInput {
  const name = subfactionName.value.trim()
  if (effectiveFactionMode.value === 'existing') return { name, faction_id: factionId.value! }
  const game =
    effectiveGameMode.value === 'new'
      ? { game: { name: gameName.value.trim() } }
      : { game_id: gameId.value! }
  return { name, faction: { name: factionName.value.trim(), ...game } }
}

async function create() {
  creating.value = true
  try {
    const created = await hierarchy.createSubfaction(input())
    notify.success(t('collection.hierarchy.created', { name: created.name }))
    subfactionName.value = ''
  } catch (error) {
    notify.error(error)
  } finally {
    creating.value = false
  }
}

const editing = ref<Editing | null>(null)
const editVisible = computed({
  get: () => editing.value !== null,
  set: (open) => {
    if (!open) editing.value = null
  },
})

function edit(level: Level, record: { id: number; name: string; aliases: string[] }) {
  editing.value = { level, id: record.id, name: record.name, aliases: record.aliases.join(', ') }
}

const updaters = {
  game: api.updateGame,
  faction: api.updateFaction,
  subfaction: api.updateSubfaction,
}
const deleters = {
  game: api.deleteGame,
  faction: api.deleteFaction,
  subfaction: api.deleteSubfaction,
}

async function saveEdit() {
  const { level, id, name, aliases } = editing.value!
  try {
    await updaters[level](id, {
      name: name.trim(),
      aliases: aliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean),
    })
    editing.value = null
    notify.success(t('common.saved'))
    await hierarchy.load(true)
  } catch (error) {
    notify.error(error)
  }
}

function remove(level: Level, record: { id: number; name: string }) {
  confirm.require({
    message: t('collection.hierarchy.deleteConfirm', { name: record.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await deleters[level](record.id)
        await hierarchy.load(true)
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

onMounted(() => hierarchy.load(true).catch((error) => notify.error(error)))
</script>

<template>
  <PageHeader :title="t('collection.hierarchy.title')" :back-to="{ name: 'more' }" />

  <form class="form section" data-test="subfaction-form" @submit.prevent="create">
    <h2 class="section__title">{{ t('collection.hierarchy.newSubfaction') }}</h2>
    <p class="muted hierarchy__help">{{ t('collection.hierarchy.newSubfactionHelp') }}</p>

    <div class="form-field">
      <span id="hierarchy-game-label">{{ t('collection.hierarchy.game') }}</span>
      <SelectButton
        v-if="hierarchy.games.length"
        v-model="gameMode"
        :options="modes"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        aria-labelledby="hierarchy-game-label"
        data-test="game-mode"
      />
      <Select
        v-if="effectiveGameMode === 'existing'"
        v-model="gameId"
        :options="hierarchy.games"
        option-label="name"
        option-value="id"
        aria-labelledby="hierarchy-game-label"
        data-test="game-select"
        filter
        fluid
        @change="factionId = null"
      />
      <InputText
        v-else
        v-model="gameName"
        :placeholder="t('collection.hierarchy.newGame')"
        aria-labelledby="hierarchy-game-label"
        data-test="game-name"
        fluid
      />
    </div>

    <div class="form-field">
      <span id="hierarchy-faction-label">{{ t('collection.hierarchy.faction') }}</span>
      <SelectButton
        v-if="factionOptions.length"
        v-model="factionMode"
        :options="modes"
        option-label="label"
        option-value="value"
        :allow-empty="false"
        aria-labelledby="hierarchy-faction-label"
      />
      <Select
        v-if="effectiveFactionMode === 'existing'"
        v-model="factionId"
        :options="factionOptions"
        option-label="name"
        option-value="id"
        aria-labelledby="hierarchy-faction-label"
        data-test="faction-select"
        filter
        fluid
      />
      <InputText
        v-else
        v-model="factionName"
        :placeholder="t('collection.hierarchy.newFaction')"
        aria-labelledby="hierarchy-faction-label"
        data-test="faction-name"
        fluid
      />
    </div>

    <div class="form-field">
      <label for="hierarchy-subfaction">{{ t('collection.hierarchy.subfaction') }}</label>
      <InputText
        v-model="subfactionName"
        id="hierarchy-subfaction"
        data-test="subfaction-name"
        fluid
      />
    </div>

    <div class="form-actions">
      <Button
        type="submit"
        :label="t('common.create')"
        :loading="creating"
        :disabled="!canCreate"
      />
    </div>
  </form>

  <section class="section">
    <p v-if="!hierarchy.games.length" class="muted hierarchy__help">
      {{ t('collection.hierarchy.empty') }}
    </p>
    <ul class="list-reset hierarchy__tree" data-test="tree">
      <li v-for="game in hierarchy.games" :key="game.id">
        <div class="hierarchy__row hierarchy__row--game">
          <span>{{ game.name }}</span>
          <span v-if="game.aliases.length" class="muted">({{ game.aliases.join(', ') }})</span>
          <span class="hierarchy__actions">
            <Button
              :aria-label="t('common.edit')"
              text
              size="small"
              severity="secondary"
              @click="edit('game', game)"
            >
              <Pencil :size="16" aria-hidden="true" />
            </Button>
            <Button
              :aria-label="t('common.delete')"
              text
              size="small"
              severity="danger"
              @click="remove('game', game)"
            >
              <Trash2 :size="16" aria-hidden="true" />
            </Button>
          </span>
        </div>
        <ul class="list-reset hierarchy__children">
          <li v-for="faction in hierarchy.factionsOf(game.id)" :key="faction.id">
            <div class="hierarchy__row">
              <span>{{ faction.name }}</span>
              <span v-if="faction.aliases.length" class="muted"
                >({{ faction.aliases.join(', ') }})</span
              >
              <span class="hierarchy__actions">
                <Button
                  :aria-label="t('common.edit')"
                  text
                  size="small"
                  severity="secondary"
                  @click="edit('faction', faction)"
                >
                  <Pencil :size="16" aria-hidden="true" />
                </Button>
                <Button
                  :aria-label="t('common.delete')"
                  text
                  size="small"
                  severity="danger"
                  @click="remove('faction', faction)"
                >
                  <Trash2 :size="16" aria-hidden="true" />
                </Button>
              </span>
            </div>
            <ul class="list-reset hierarchy__children">
              <li
                v-for="subfaction in hierarchy.subfactionsOf(faction.id)"
                :key="subfaction.id"
                class="hierarchy__row"
              >
                <span>{{ subfaction.name }}</span>
                <span v-if="subfaction.aliases.length" class="muted"
                  >({{ subfaction.aliases.join(', ') }})</span
                >
                <span class="hierarchy__actions">
                  <Button
                    :aria-label="t('common.edit')"
                    text
                    size="small"
                    severity="secondary"
                    @click="edit('subfaction', subfaction)"
                  >
                    <Pencil :size="16" aria-hidden="true" />
                  </Button>
                  <Button
                    :aria-label="t('common.delete')"
                    text
                    size="small"
                    severity="danger"
                    @click="remove('subfaction', subfaction)"
                  >
                    <Trash2 :size="16" aria-hidden="true" />
                  </Button>
                </span>
              </li>
            </ul>
          </li>
        </ul>
      </li>
    </ul>
  </section>

  <Dialog
    v-model:visible="editVisible"
    :header="editing ? t('collection.hierarchy.editTitle', { name: editing.name }) : ''"
    modal
    :style="{ width: '24rem' }"
  >
    <form
      v-if="editing"
      class="form hierarchy__dialog"
      data-test="edit-form"
      @submit.prevent="saveEdit"
    >
      <div class="form-field">
        <label for="hierarchy-edit-name">{{ t('collection.form.name') }}</label>
        <InputText v-model="editing.name" id="hierarchy-edit-name" fluid />
      </div>
      <div class="form-field">
        <label for="hierarchy-edit-aliases">{{ t('collection.hierarchy.aliases') }}</label>
        <InputText v-model="editing.aliases" id="hierarchy-edit-aliases" fluid />
        <span class="form-field__hint">{{ t('collection.hierarchy.aliasesHint') }}</span>
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="editing = null" />
        <Button type="submit" :label="t('common.save')" :disabled="!editing.name.trim()" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.hierarchy__help {
  margin: 0;
}

.hierarchy__tree {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.hierarchy__children {
  padding-left: 1rem;
  border-left: 1px solid var(--app-border);
}

.hierarchy__row {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.5rem;
}

.hierarchy__row--game {
  font-weight: 600;
}

.hierarchy__actions {
  display: flex;
  margin-left: auto;
}

.hierarchy__dialog {
  padding: 0;
}
</style>
