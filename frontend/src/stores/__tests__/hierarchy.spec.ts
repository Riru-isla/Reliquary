import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import * as api from '@/api/collection'
import { useHierarchyStore } from '@/stores/hierarchy'

vi.mock('@/api/collection')

const games = [
  { id: 2, name: 'Warcrow', aliases: [] },
  { id: 1, name: 'Infinity', aliases: [] },
]
const factions = [
  { id: 10, name: 'PanOceania', aliases: [], game_id: 1 },
  { id: 11, name: 'Aleph', aliases: [], game_id: 1 },
  { id: 12, name: 'Hegemony', aliases: [], game_id: 2 },
]
const subfactions = [{ id: 20, name: 'Military Orders', aliases: [], faction_id: 10, game_id: 1 }]

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
  vi.mocked(api.listGames).mockResolvedValue(games)
  vi.mocked(api.listFactions).mockResolvedValue(factions)
  vi.mocked(api.listSubfactions).mockResolvedValue(subfactions)
})

describe('hierarchy store', () => {
  it('loads once and filters each level by its parent, by name', async () => {
    const store = useHierarchyStore()

    await store.load()
    await store.load()

    expect(api.listGames).toHaveBeenCalledTimes(1)
    expect(store.games.map((g) => g.name)).toEqual(['Infinity', 'Warcrow'])
    expect(store.factionsOf(1).map((f) => f.name)).toEqual(['Aleph', 'PanOceania'])
    expect(store.subfactionsOf(10).map((s) => s.name)).toEqual(['Military Orders'])
    expect(store.factionsOf(null)).toEqual([])
  })

  it('adds new games and factions, and reloads after a subfaction', async () => {
    vi.mocked(api.createGame).mockResolvedValue({ id: 3, name: 'Kill Team', aliases: [] })
    vi.mocked(api.createFaction).mockResolvedValue({
      id: 13,
      name: 'Kommandos',
      aliases: [],
      game_id: 3,
    })
    vi.mocked(api.createSubfaction).mockResolvedValue({
      id: 21,
      name: 'Snakebites',
      aliases: [],
      faction_id: 13,
      game_id: 3,
    })
    const store = useHierarchyStore()

    await store.createGame('Kill Team')
    await store.createFaction('Kommandos', 3)
    expect(store.factionsOf(3).map((f) => f.name)).toEqual(['Kommandos'])

    await store.createSubfaction({ name: 'Snakebites', faction_id: 13 })
    expect(api.listGames).toHaveBeenCalledTimes(1)
    expect(store.loaded).toBe(true)
  })
})
