import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as api from '@/api/collection'
import GamesFactionsView from '@/views/collection/GamesFactionsView.vue'
import { type ConfirmOptions, DialogStub, mountWithPlugins, emitFrom } from '@/test/helpers'

vi.mock('@/api/collection')

const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }
const GAME = { id: 1, name: 'Infinity', aliases: ['N5'] }
const FACTION = { id: 10, name: 'PanOceania', aliases: [], game_id: 1 }
const SUBFACTION = { id: 20, name: 'Military Orders', aliases: ['MO'], faction_id: 10, game_id: 1 }

function withHierarchy(games = [GAME], factions = [FACTION], subfactions = [SUBFACTION]) {
  vi.mocked(api.listGames).mockResolvedValue(games)
  vi.mocked(api.listFactions).mockResolvedValue(factions)
  vi.mocked(api.listSubfactions).mockResolvedValue(subfactions)
}

beforeEach(() => vi.resetAllMocks())

describe('GamesFactionsView', () => {
  it('starting empty, creates a game, faction and subfaction in one go', async () => {
    withHierarchy([], [], [])
    vi.mocked(api.createSubfaction).mockResolvedValue({ ...SUBFACTION, name: 'Knights' })
    const { wrapper } = mountWithPlugins(GamesFactionsView, { global })
    await flushPromises()

    expect(wrapper.text()).toContain('No games yet.')
    expect(wrapper.find('[data-test="game-mode"]').exists()).toBe(false)
    const submit = () => wrapper.get('[data-test="subfaction-form"] button[type="submit"]')
    expect(submit().attributes('disabled')).toBeDefined()

    await wrapper.get('[data-test="game-name"]').setValue('Infinity')
    await wrapper.get('[data-test="faction-name"]').setValue('PanOceania')
    await wrapper.get('[data-test="subfaction-name"]').setValue('Knights')
    expect(submit().attributes('disabled')).toBeUndefined()
    await wrapper.get('[data-test="subfaction-form"]').trigger('submit')
    await flushPromises()

    expect(api.createSubfaction).toHaveBeenCalledWith({
      name: 'Knights',
      faction: { name: 'PanOceania', game: { name: 'Infinity' } },
    })
    expect((wrapper.get('[data-test="subfaction-name"]').element as HTMLInputElement).value).toBe(
      '',
    )
  })

  it('uses an existing game and faction, or a new faction in an existing game', async () => {
    withHierarchy()
    vi.mocked(api.createSubfaction).mockResolvedValue(SUBFACTION)
    const { wrapper } = mountWithPlugins(GamesFactionsView, { global })
    await flushPromises()

    expect(wrapper.get('[data-test="tree"]').text()).toContain('Military Orders')
    expect(wrapper.get('[data-test="tree"]').text()).toContain('(N5)')
    emitFrom(wrapper, '[data-test="game-select"]', 'update:modelValue', 1)
    await flushPromises()
    emitFrom(wrapper, '[data-test="faction-select"]', 'update:modelValue', 10)
    await wrapper.get('[data-test="subfaction-name"]').setValue('Hospitallers')
    await wrapper.get('[data-test="subfaction-form"]').trigger('submit')
    await flushPromises()
    expect(api.createSubfaction).toHaveBeenLastCalledWith({ name: 'Hospitallers', faction_id: 10 })

    wrapper.findAllComponents({ name: 'SelectButton' })[1]!.vm.$emit('update:modelValue', 'new')
    await flushPromises()
    await wrapper.get('[data-test="faction-name"]').setValue('Aleph')
    await wrapper.get('[data-test="subfaction-name"]').setValue('Steel Phalanx')
    await wrapper.get('[data-test="subfaction-form"]').trigger('submit')
    await flushPromises()
    expect(api.createSubfaction).toHaveBeenLastCalledWith({
      name: 'Steel Phalanx',
      faction: { name: 'Aleph', game_id: 1 },
    })
  })

  it('reports a failed creation', async () => {
    withHierarchy([], [], [])
    vi.mocked(api.createSubfaction).mockRejectedValue(new Error('down'))
    const { wrapper } = mountWithPlugins(GamesFactionsView, { global })
    await flushPromises()

    await wrapper.get('[data-test="game-name"]').setValue('G')
    await wrapper.get('[data-test="faction-name"]').setValue('F')
    await wrapper.get('[data-test="subfaction-name"]').setValue('S')
    await wrapper.get('[data-test="subfaction-form"]').trigger('submit')
    await flushPromises()

    expect((wrapper.get('[data-test="subfaction-name"]').element as HTMLInputElement).value).toBe(
      'S',
    )
  })

  it('renames with aliases, and deletes after confirming', async () => {
    withHierarchy()
    vi.mocked(api.updateSubfaction)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValueOnce(SUBFACTION)
    vi.mocked(api.deleteGame).mockRejectedValueOnce(new Error('in use')).mockResolvedValueOnce()
    vi.mocked(api.updateGame).mockResolvedValue(GAME)
    vi.mocked(api.updateFaction).mockResolvedValue(FACTION)
    vi.mocked(api.deleteFaction).mockResolvedValue()
    vi.mocked(api.deleteSubfaction).mockResolvedValue()
    const { wrapper } = mountWithPlugins(GamesFactionsView, { global })
    await flushPromises()

    const editButtons = () => wrapper.findAll('[data-test="tree"] button[aria-label="Edit"]')
    const deleteButtons = () => wrapper.findAll('[data-test="tree"] button[aria-label="Delete"]')

    await editButtons()[2]!.trigger('click')
    expect((wrapper.get('#hierarchy-edit-aliases').element as HTMLInputElement).value).toBe('MO')
    await wrapper.get('#hierarchy-edit-aliases').setValue('MO, , Orders')
    await wrapper.get('[data-test="edit-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-test="edit-form"]').exists()).toBe(true)
    await wrapper.get('[data-test="edit-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateSubfaction).toHaveBeenLastCalledWith(20, {
      name: 'Military Orders',
      aliases: ['MO', 'Orders'],
    })
    expect(wrapper.find('[data-test="edit-form"]').exists()).toBe(false)

    await editButtons()[0]!.trigger('click')
    await wrapper.get('[data-test="edit-form"]').trigger('submit')
    await editButtons()[1]!.trigger('click')
    await wrapper
      .findAll('[data-test="edit-form"] button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await flushPromises()
    expect(api.updateGame).toHaveBeenCalledWith(1, { name: 'Infinity', aliases: ['N5'] })

    for (const index of [0, 0, 1, 2]) {
      await deleteButtons()[index]!.trigger('click')
      await confirmRequire.mock.calls.at(-1)![0].accept()
      await flushPromises()
    }
    expect(api.deleteGame).toHaveBeenCalledTimes(2)
    expect(api.deleteFaction).toHaveBeenCalledWith(10)
    expect(api.deleteSubfaction).toHaveBeenCalledWith(20)
  })

  it('reports a failed load', async () => {
    vi.mocked(api.listGames).mockRejectedValue(new Error('down'))
    vi.mocked(api.listFactions).mockResolvedValue([])
    vi.mocked(api.listSubfactions).mockResolvedValue([])
    const { wrapper } = mountWithPlugins(GamesFactionsView, { global })
    await flushPromises()

    expect(wrapper.text()).toContain('No games yet.')
  })
})
