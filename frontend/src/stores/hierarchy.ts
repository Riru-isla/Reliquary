import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '@/api/collection'
import type { Faction, Game, Subfaction, SubfactionInput } from '@/api/collection'

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

// Games → factions → subfactions, loaded once and shared by every picker.
export const useHierarchyStore = defineStore('hierarchy', () => {
  const games = ref<Game[]>([])
  const factions = ref<Faction[]>([])
  const subfactions = ref<Subfaction[]>([])
  const loaded = ref(false)

  async function load(force = false) {
    if (loaded.value && !force) return
    const [g, f, s] = await Promise.all([
      api.listGames(),
      api.listFactions(),
      api.listSubfactions(),
    ])
    games.value = g
    factions.value = f
    subfactions.value = s
    loaded.value = true
  }

  const factionsOf = (gameId: number | null | undefined) =>
    factions.value.filter((faction) => faction.game_id === gameId).sort(byName)
  const subfactionsOf = (factionId: number | null | undefined) =>
    subfactions.value.filter((subfaction) => subfaction.faction_id === factionId).sort(byName)
  const sortedGames = computed(() => [...games.value].sort(byName))

  async function createGame(name: string) {
    const game = await api.createGame({ name })
    games.value = [...games.value, game]
    return game
  }

  async function createFaction(name: string, gameId: number) {
    const faction = await api.createFaction({ name, game_id: gameId })
    factions.value = [...factions.value, faction]
    return faction
  }

  // May create the game and faction too; reload so every level is up to date.
  async function createSubfaction(input: SubfactionInput) {
    const subfaction = await api.createSubfaction(input)
    await load(true)
    return subfaction
  }

  return {
    games: sortedGames,
    factions,
    subfactions,
    loaded,
    load,
    factionsOf,
    subfactionsOf,
    createGame,
    createFaction,
    createSubfaction,
  }
})
