import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as api from '@/api/collection'
import CollectionView from '@/views/CollectionView.vue'
import BoxesTab from '@/views/collection/BoxesTab.vue'
import ModelsTab from '@/views/collection/ModelsTab.vue'
import OwnedTab from '@/views/collection/OwnedTab.vue'
import { emitFrom, mountWithPlugins } from '@/test/helpers'
import { BOX, MODEL, OWNED_ROW, page } from './fixtures'

vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  listOwnedSummary: vi.fn<(...args: unknown[]) => unknown>(),
  listCatalogItems: vi.fn<(...args: unknown[]) => unknown>(),
  listProducts: vi.fn<(...args: unknown[]) => unknown>(),
  searchTags: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listGames: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listFactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listSubfactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
}))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('CollectionView', () => {
  it('switches between Owned, Boxes and Models through the URL', async () => {
    vi.mocked(api.listOwnedSummary).mockResolvedValue(page([]))
    vi.mocked(api.listProducts).mockResolvedValue(page([]))
    const { wrapper, router } = mountWithPlugins(CollectionView)
    await router.push('/collection')
    await flushPromises()

    expect(wrapper.findComponent(OwnedTab).exists()).toBe(true)
    expect(wrapper.get('[data-test="new"]').text()).toBe('New model')

    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', 'boxes')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ view: 'boxes' })
    expect(wrapper.findComponent(BoxesTab).exists()).toBe(true)

    await wrapper.get('[data-test="new"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('box-new'))
  })

  it('opens the model form from Owned, and ignores an empty switch', async () => {
    vi.mocked(api.listOwnedSummary).mockResolvedValue(page([]))
    const { wrapper, router } = mountWithPlugins(CollectionView)
    await router.push('/collection?view=nonsense')
    await flushPromises()

    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', null)
    await wrapper.get('[data-test="new"]').trigger('click')

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('model-new'))
  })
})

describe('OwnedTab', () => {
  it('lists owned models with totals, in list or grid', async () => {
    vi.mocked(api.listOwnedSummary).mockResolvedValue(
      page([OWNED_ROW, { ...OWNED_ROW, catalog_item_id: 6, faction: null, subfaction: null }]),
    )
    const { wrapper } = mountWithPlugins(OwnedTab)
    await flushPromises()

    const rows = wrapper.findAll('[data-test="owned-list"] li')
    expect(rows[0]!.text()).toContain('PanOceania › Military Orders')
    expect(rows[0]!.text()).toContain('×3')
    expect(rows[1]!.text()).toContain('Not classified yet')

    await wrapper.get('[data-test="layout-grid"]').trigger('click')
    expect(wrapper.find('[data-test="owned-grid"]').exists()).toBe(true)
    expect(localStorage.getItem('reliquary.ownedLayout')).toBe('grid')
    await wrapper.get('[data-test="layout-list"]').trigger('click')
    expect(wrapper.find('[data-test="owned-list"]').exists()).toBe(true)
  })

  it('reloads with the filters, loads more, and explains empty results', async () => {
    vi.mocked(api.listOwnedSummary)
      .mockResolvedValueOnce(page([OWNED_ROW], 2))
      .mockResolvedValueOnce(page([{ ...OWNED_ROW, catalog_item_id: 9 }]))
      .mockResolvedValueOnce(page([]))
    const { wrapper } = mountWithPlugins(OwnedTab)
    await flushPromises()

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="owned-list"] li')).toHaveLength(2)

    wrapper.getComponent({ name: 'SearchFilters' }).vm.$emit('change', { q: 'zzz' })
    await flushPromises()
    expect(api.listOwnedSummary).toHaveBeenLastCalledWith({ q: 'zzz', page: 1 })
    expect(wrapper.text()).toContain('Nothing matches your search or filters.')
  })

  it('shows the empty collection', async () => {
    vi.mocked(api.listOwnedSummary).mockResolvedValue(page([]))
    const { wrapper } = mountWithPlugins(OwnedTab)
    await flushPromises()

    expect(wrapper.text()).toContain('Nothing owned yet')
  })
})

describe('ModelsTab', () => {
  it('marks stubs and says what they are missing', async () => {
    vi.mocked(api.listCatalogItems).mockResolvedValue(
      page(
        [
          MODEL,
          {
            ...MODEL,
            id: 6,
            status: 'reviewed',
            missing_fields: [],
            subfaction: { id: 20, name: 'Orders' },
          },
        ],
        2,
      ),
    )
    const { wrapper } = mountWithPlugins(ModelsTab)
    await flushPromises()

    const [stub, complete] = wrapper.findAll('[data-test="models-list"] li')
    expect(stub!.text()).toContain('Missing: photo')
    expect(stub!.text()).toContain('Stub')
    expect(complete!.text()).toContain('PanOceania › Orders')
    expect(complete!.text()).not.toContain('Stub')

    vi.mocked(api.listCatalogItems).mockResolvedValue(page([]))
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    wrapper.getComponent({ name: 'SearchFilters' }).vm.$emit('change', { kind: 'monster' })
    await flushPromises()
    expect(wrapper.text()).toContain('Nothing matches')
  })

  it('shows the empty state, and models without classification', async () => {
    vi.mocked(api.listCatalogItems).mockResolvedValue(
      page([{ ...MODEL, status: 'stub', missing_fields: [], faction: null }]),
    )
    const { wrapper } = mountWithPlugins(ModelsTab)
    await flushPromises()
    expect(wrapper.text()).toContain('Not classified yet')

    vi.mocked(api.listCatalogItems).mockResolvedValue(page([]))
    const empty = mountWithPlugins(ModelsTab).wrapper
    await flushPromises()
    expect(empty.text()).toContain('No models yet')
  })
})

describe('BoxesTab', () => {
  it("shows a box's first photo as its thumbnail", async () => {
    vi.mocked(api.listProducts).mockResolvedValue(page([{ ...BOX, thumbnail_url: '/art.jpg' }]))
    const { wrapper } = mountWithPlugins(BoxesTab)
    await flushPromises()

    expect(wrapper.get('[data-test="boxes-list"] img').attributes('src')).toBe('/art.jpg')
  })

  it('lists boxes with their model count, searches, and loads more', async () => {
    vi.mocked(api.listProducts)
      .mockResolvedValueOnce(page([BOX], 2))
      .mockResolvedValueOnce(page([]))
      .mockResolvedValue(page([]))
    const { wrapper } = mountWithPlugins(BoxesTab)
    await flushPromises()
    expect(wrapper.get('[data-test="boxes-list"]').text()).toContain('3 models')
    expect(wrapper.find('[data-test="boxes-list"] img').exists()).toBe(false) // placeholder

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    wrapper.getComponent({ name: 'SearchFilters' }).vm.$emit('change', { q: 'patrol' })
    await flushPromises()

    expect(api.listProducts).toHaveBeenLastCalledWith('patrol', 1)
    expect(wrapper.text()).toContain('Nothing matches')
  })

  it('shows the empty state', async () => {
    vi.mocked(api.listProducts).mockResolvedValue(page([]))
    const { wrapper } = mountWithPlugins(BoxesTab)
    await flushPromises()

    expect(wrapper.text()).toContain('No boxes yet')
  })
})
