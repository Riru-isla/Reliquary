import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import Select from 'primevue/select'
import * as api from '@/api/collection'
import HierarchyFields, { type HierarchyValue } from '@/components/collection/HierarchyFields.vue'
import { defineComponent, h } from 'vue'
import { mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/collection')

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.listGames).mockResolvedValue([{ id: 1, name: 'Infinity', aliases: [] }])
  vi.mocked(api.listFactions).mockResolvedValue([
    { id: 10, name: 'PanOceania', aliases: [], game_id: 1 },
    { id: 11, name: 'Other game faction', aliases: [], game_id: 2 },
  ])
  vi.mocked(api.listSubfactions).mockResolvedValue([])
})

async function mountFields(
  modelValue: HierarchyValue = { game_id: null, faction_id: null, subfaction_id: null },
  allowCreate = false,
) {
  const mounted = mountWithPlugins(HierarchyFields, {
    props: { modelValue, idPrefix: 't', allowCreate, 'onUpdate:modelValue': () => {} },
  })
  await flushPromises()
  return mounted
}

describe('HierarchyFields', () => {
  it('loads the games and filters factions by the chosen game', async () => {
    const { wrapper } = await mountFields({ game_id: 1, faction_id: null, subfaction_id: null })
    const [game, faction, subfaction] = wrapper.findAllComponents(Select)

    expect(game!.props('options')).toHaveLength(1)
    const factionNames = (faction!.props('options') as { name: string }[]).map((f) => f.name)
    expect(factionNames).toEqual(['PanOceania'])
    expect(subfaction!.props('disabled')).toBe(true)
  })

  it('clears the levels below when a level changes', async () => {
    const { wrapper } = await mountFields({ game_id: 1, faction_id: 10, subfaction_id: 20 })
    const [game, faction] = wrapper.findAllComponents(Select)

    game!.vm.$emit('update:modelValue', null)
    faction!.vm.$emit('update:modelValue', 11)

    expect(wrapper.emitted('update:modelValue')).toEqual([
      [{ game_id: null, faction_id: null, subfaction_id: null }],
      [{ game_id: 1, faction_id: 11, subfaction_id: null }],
    ])
  })

  it('creates a new faction inline and selects it', async () => {
    vi.mocked(api.createFaction).mockResolvedValue({
      id: 12,
      name: 'Aleph',
      aliases: [],
      game_id: 1,
    })
    const { wrapper } = await mountFields(
      { game_id: 1, faction_id: null, subfaction_id: null },
      true,
    )

    await wrapper.get('[data-test="add-faction"]').trigger('click')
    await wrapper.get('[data-test="new-faction"] input').setValue('Aleph')
    await wrapper.get('[data-test="new-faction"]').trigger('submit')
    await flushPromises()

    expect(api.createFaction).toHaveBeenCalledWith({ name: 'Aleph', game_id: 1 })
    expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([
      { game_id: 1, faction_id: 12, subfaction_id: null },
    ])
    expect(wrapper.find('[data-test="new-faction"]').exists()).toBe(false)
  })

  it('creates a game and a subfaction inline, and ignores empty names', async () => {
    vi.mocked(api.createGame).mockResolvedValue({ id: 5, name: 'Warcrow', aliases: [] })
    vi.mocked(api.createSubfaction).mockResolvedValue({
      id: 30,
      name: 'Knights',
      aliases: [],
      faction_id: 10,
      game_id: 1,
    })
    const { wrapper } = await mountFields({ game_id: 1, faction_id: 10, subfaction_id: null }, true)

    await wrapper.get('[data-test="add-game"]').trigger('click')
    await wrapper.get('[data-test="new-game"]').trigger('submit')
    expect(api.createGame).not.toHaveBeenCalled()
    await wrapper.get('[data-test="new-game"] input').setValue('Warcrow')
    await wrapper.get('[data-test="new-game"]').trigger('submit')
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')!.at(-1)).toEqual([
      { game_id: 5, faction_id: null, subfaction_id: null },
    ])

    await wrapper.get('[data-test="add-subfaction"]').trigger('click')
    await wrapper.get('[data-test="new-subfaction"] input').setValue('Knights')
    await wrapper.get('[data-test="new-subfaction"]').trigger('submit')
    await flushPromises()
    expect(api.createSubfaction).toHaveBeenCalledWith({ name: 'Knights', faction_id: 10 })
  })

  it('shows an error and keeps the form when creating fails', async () => {
    vi.mocked(api.createGame).mockRejectedValue(new Error('down'))
    const { wrapper } = await mountFields(undefined, true)

    await wrapper.get('[data-test="add-game"]').trigger('click')
    await wrapper.get('[data-test="new-game"] input').setValue('Warcrow')
    await wrapper.get('[data-test="new-game"]').trigger('submit')
    await flushPromises()

    expect(wrapper.find('[data-test="new-game"]').exists()).toBe(true)
  })

  it("doesn't submit the form it sits in when adding a new entry", async () => {
    vi.mocked(api.createGame).mockResolvedValue({ id: 5, name: 'Warcrow', aliases: [] })
    const outerSubmit = vi.fn<() => void>()
    const Host = defineComponent(
      () => () =>
        h('form', { onSubmit: (event: Event) => (event.preventDefault(), outerSubmit()) }, [
          h(HierarchyFields, {
            modelValue: { game_id: null, faction_id: null, subfaction_id: null },
            idPrefix: 'host',
            allowCreate: true,
          }),
        ]),
    )
    const { wrapper } = mountWithPlugins(Host, { attachTo: document.body })
    await flushPromises()

    await wrapper.get('[data-test="add-game"]').trigger('click')
    await wrapper.get('[data-test="new-game"] input').setValue('Warcrow')
    await wrapper.get('[data-test="new-game"]').trigger('submit')
    await flushPromises()

    expect(api.createGame).toHaveBeenCalledWith({ name: 'Warcrow' })
    expect(outerSubmit).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
