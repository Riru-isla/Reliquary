import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import AutoComplete from 'primevue/autocomplete'
import * as collectionApi from '@/api/collection'
import { ApiError } from '@/api/client'
import * as api from '@/api/workbench'
import AddKitDialog, { type KitInput } from '@/components/workbench/AddKitDialog.vue'
import HierarchyFields from '@/components/collection/HierarchyFields.vue'
import { DialogStub, mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  listCatalogItems: vi.fn<(...args: unknown[]) => unknown>(),
  createCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
}))
vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  listSchemes: vi.fn<(...args: unknown[]) => unknown>(),
}))

const toastAdd = vi.fn<(message: { severity: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))

const LEADER = { id: 5, name: 'Dragon Rider Leader' }
const global = { stubs: { Dialog: DialogStub, HierarchyFields: true } }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(collectionApi.listCatalogItems).mockResolvedValue({ data: [LEADER] } as never)
  vi.mocked(api.listSchemes).mockResolvedValue([{ id: 9, name: 'Ghost Warriors' }] as never)
})

async function mountDialog() {
  const { wrapper } = mountWithPlugins(AddKitDialog, { props: { visible: false }, global })
  await wrapper.setProps({ visible: true }) // opening resets the form
  return wrapper
}

async function search(wrapper: VueWrapper, query: string) {
  wrapper.getComponent(AutoComplete).vm.$emit('complete', { query })
  await flushPromises()
  return wrapper.getComponent(AutoComplete).props('suggestions') as { id: number | null }[]
}

async function pick(wrapper: VueWrapper, option: { id: number | null; name: string }) {
  wrapper.getComponent(AutoComplete).vm.$emit('update:modelValue', option)
  await flushPromises()
}

async function submit(wrapper: VueWrapper) {
  await wrapper.get('[data-test="add-kit-form"]').trigger('submit')
  await flushPromises()
}

describe('AddKitDialog', () => {
  it('adds a model from the collection, with one of its schemes', async () => {
    const wrapper = await mountDialog()

    expect(await search(wrapper, 'dragon rider leader')).toEqual([LEADER]) // exact: nothing new
    await pick(wrapper, LEADER)
    expect(api.listSchemes).toHaveBeenCalledWith(5)
    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 9)
    await submit(wrapper)

    expect(collectionApi.createCatalogItem).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="new-model"]').exists()).toBe(false)
    expect(wrapper.emitted('submit')).toEqual([
      [{ catalog_item_id: 5, name: LEADER.name, quantity: 1, mode: 'squad', scheme_id: 9 }],
    ])
  })

  it('offers a new model when nothing matches, and creates it only when adding', async () => {
    vi.mocked(collectionApi.createCatalogItem).mockResolvedValue({
      id: 77,
      name: 'Dragon rider',
    } as never)
    const wrapper = await mountDialog()

    const suggestions = await search(wrapper, ' Dragon rider ')
    expect(suggestions).toEqual([LEADER, { id: null, name: 'Dragon rider' }])
    expect(await search(wrapper, '  ')).toEqual([LEADER]) // no "new" option for an empty search

    await pick(wrapper, { id: null, name: 'Dragon rider' })
    expect(wrapper.get('[data-test="new-model"]').text()).toContain(
      'It will be added to your collection as a new model.',
    )
    expect(api.listSchemes).not.toHaveBeenCalled()
    expect(collectionApi.createCatalogItem).not.toHaveBeenCalled()

    await submit(wrapper)
    expect(collectionApi.createCatalogItem).toHaveBeenCalledWith({ name: 'Dragon rider' })
    expect(wrapper.emitted('submit')![0]).toEqual([
      { catalog_item_id: 77, name: 'Dragon rider', quantity: 1, mode: 'squad', scheme_id: null },
    ])
  })

  it('creates the new model with its game, faction and subfaction when given', async () => {
    vi.mocked(collectionApi.createCatalogItem).mockResolvedValue({
      id: 78,
      name: 'Dragon rider',
    } as never)
    const wrapper = await mountDialog()
    await pick(wrapper, { id: null, name: 'Dragon rider' })

    expect(wrapper.findComponent(HierarchyFields).exists()).toBe(false)
    await wrapper.get('[data-test="add-details"]').trigger('click')
    wrapper
      .getComponent(HierarchyFields)
      .vm.$emit('update:modelValue', { game_id: 1, faction_id: 2, subfaction_id: 3 })
    await submit(wrapper)

    expect(collectionApi.createCatalogItem).toHaveBeenCalledWith({
      name: 'Dragon rider',
      game_id: 1,
      faction_id: 2,
      subfaction_id: 3,
    })
    expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ catalog_item_id: 78 })
  })

  it('reports a failed creation, and never creates the same model twice', async () => {
    vi.mocked(collectionApi.createCatalogItem)
      .mockRejectedValueOnce(new ApiError(0, 'network_error', ''))
      .mockResolvedValueOnce({ id: 79, name: 'Dragon rider' } as never)
    const wrapper = await mountDialog()
    await pick(wrapper, { id: null, name: 'Dragon rider' })

    await submit(wrapper)
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
    expect(wrapper.emitted('submit')).toBeUndefined()

    await submit(wrapper) // works now
    await submit(wrapper) // e.g. adding the kit failed and I try again
    expect(collectionApi.createCatalogItem).toHaveBeenCalledTimes(2)
    expect(
      wrapper.emitted('submit')!.map(([input]) => (input as KitInput).catalog_item_id),
    ).toEqual([79, 79])
  })

  it('does nothing without a model, and starts empty each time it opens', async () => {
    const wrapper = await mountDialog()
    await submit(wrapper)
    expect(wrapper.emitted('submit')).toBeUndefined()

    await pick(wrapper, { id: null, name: 'Dragon rider' })
    await wrapper.get('[data-test="add-details"]').trigger('click')
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    expect(wrapper.find('[data-test="new-model"]').exists()).toBe(false)
  })
})
