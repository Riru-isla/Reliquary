import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as client from '@/api/client'
import { ApiError } from '@/api/client'
import * as api from '@/api/paints'
import PaintsView from '@/views/PaintsView.vue'
import PaintSearchTab from '@/views/paints/PaintSearchTab.vue'
import WishlistTab from '@/views/paints/WishlistTab.vue'
import { emitFrom, mountWithPlugins } from '@/test/helpers'
import { PAINT, PLAIN, page, stock } from './fixtures'

vi.mock('@/api/paints', async (original) => ({
  ...(await original<typeof import('@/api/paints')>()),
  listPaints: vi.fn<(...args: unknown[]) => unknown>(),
  addStock: vi.fn<(...args: unknown[]) => unknown>(),
  markBought: vi.fn<(...args: unknown[]) => unknown>(),
  removeFromWishlist: vi.fn<(...args: unknown[]) => unknown>(),
  listBrands: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listRanges: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listTypes: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
}))

const toastAdd = vi.fn<(message: { severity: string; summary: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
})

describe('PaintsView', () => {
  it('switches between search and wishlist through the URL, and opens import and new paint', async () => {
    vi.mocked(api.listPaints).mockResolvedValue(page([]))
    vi.spyOn(client, 'fetchAll').mockResolvedValue([])
    const { wrapper, router } = mountWithPlugins(PaintsView)
    await router.push('/paints')
    await flushPromises()
    expect(wrapper.findComponent(PaintSearchTab).exists()).toBe(true)

    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', 'wishlist')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ view: 'wishlist' })
    expect(wrapper.findComponent(WishlistTab).exists()).toBe(true)

    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', null)
    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', 'search')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})

    expect(wrapper.get('[data-test="import"]').attributes('aria-label')).toBe('Import paints')
    await wrapper.get('[data-test="import"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('paint-import'))
    await router.push('/paints')
    await wrapper.get('[data-test="new"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('paint-new'))
  })
})

describe('PaintSearchTab', () => {
  it('searches after a pause, and filters by state', async () => {
    vi.useFakeTimers()
    vi.mocked(api.listPaints).mockResolvedValue(page([PAINT], 2))
    const { wrapper } = mountWithPlugins(PaintSearchTab)
    await vi.runAllTimersAsync()
    expect(wrapper.findAll('[data-test="paints-list"] li')).toHaveLength(1)

    await wrapper.get('[data-test="search"]').setValue(' ac-0 ')
    await vi.advanceTimersByTimeAsync(300)
    expect(api.listPaints).toHaveBeenLastCalledWith({ q: 'ac-0', page: 1 })

    await wrapper.get('[data-test="toggle-filters"]').trigger('click')
    emitFrom(wrapper, '[data-test="filter-state"]', 'update:modelValue', 'wishlist')
    wrapper
      .getComponent({ name: 'PaintCatalogFields' })
      .vm.$emit('update:modelValue', { brand_id: 10, range_id: 20, type_id: 30 })
    await vi.runAllTimersAsync()
    expect(api.listPaints).toHaveBeenLastCalledWith({
      q: 'ac-0',
      brand_id: 10,
      range_id: 20,
      type_id: 30,
      state: 'wishlist',
      page: 1,
    })
    expect(wrapper.get('[data-test="filter-count"]').text()).toBe('4')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    await wrapper.get('[data-test="clear-filters"]').trigger('click')
    await vi.runAllTimersAsync()
    expect(api.listPaints).toHaveBeenLastCalledWith({ q: 'ac-0', page: 1 })
  })

  it('adds owned bottles and updates the row', async () => {
    vi.mocked(api.listPaints).mockResolvedValue(page([PAINT, PLAIN]))
    vi.mocked(api.addStock).mockResolvedValue({
      data: stock({ ...PAINT, owned: { stock_id: 100, quantity: 3, notes: null } }, 100, 'owned'),
      meta: { already_owned: 3 },
    } as never)
    const { wrapper } = mountWithPlugins(PaintSearchTab)
    await flushPromises()

    await wrapper.findAll('[data-test="add-owned"]')[0]!.trigger('click')
    await flushPromises()

    expect(api.addStock).toHaveBeenCalledWith(1, 'owned')
    expect(wrapper.get('[data-test="owned-badge"]').text()).toBe('×3')
  })

  it('warns when wishlisting a paint I already own, and confirms otherwise', async () => {
    vi.mocked(api.listPaints).mockResolvedValue(page([PAINT]))
    vi.mocked(api.addStock)
      .mockResolvedValueOnce({
        data: stock({ ...PAINT, wishlist: { stock_id: 9, notes: null } }, 9),
        meta: { already_owned: 2 },
      } as never)
      .mockResolvedValueOnce({ data: stock(PAINT, 9), meta: { already_owned: 0 } } as never)
    const { wrapper } = mountWithPlugins(PaintSearchTab)
    await flushPromises()

    await wrapper.get('[data-test="add-wishlist"]').trigger('click')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'warn', summary: 'You already own 2 of Bone White' }),
    )

    // Once on the wishlist, the button goes away.
    expect(wrapper.find('[data-test="add-wishlist"]').exists()).toBe(false)

    vi.mocked(api.listPaints).mockResolvedValue(page([{ ...PAINT, owned: null }]))
    const notOwned = mountWithPlugins(PaintSearchTab).wrapper
    await flushPromises()
    await notOwned.get('[data-test="add-wishlist"]').trigger('click')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({
        severity: 'success',
        summary: 'Bone White added to your wishlist',
      }),
    )
  })

  it('reports failed actions, and explains empty results', async () => {
    vi.mocked(api.listPaints)
      .mockResolvedValueOnce(page([PAINT]))
      .mockResolvedValue(page([]))
    vi.mocked(api.addStock).mockRejectedValue(new ApiError(0, 'network_error', ''))
    const { wrapper } = mountWithPlugins(PaintSearchTab)
    await flushPromises()

    await wrapper.get('[data-test="add-owned"]').trigger('click')
    await wrapper.get('[data-test="add-wishlist"]').trigger('click')
    await flushPromises()
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))

    const empty = mountWithPlugins(PaintSearchTab).wrapper
    await flushPromises()
    expect(empty.text()).toContain('No paints yet')
  })
})

describe('WishlistTab', () => {
  it('groups by brand › range and moves bought paints out', async () => {
    vi.spyOn(client, 'fetchAll').mockResolvedValue([stock(PAINT, 1), stock(PLAIN, 2)])
    vi.mocked(api.markBought).mockResolvedValue(stock(PAINT, 1, 'owned'))
    vi.mocked(api.removeFromWishlist).mockResolvedValue()
    const { wrapper } = mountWithPlugins(WishlistTab)
    await flushPromises()

    expect(client.fetchAll).toHaveBeenCalledWith('/paint_stock', { state: 'wishlist' })
    expect(wrapper.findAll('[data-test="wishlist-group"] h2').map((h) => h.text())).toEqual([
      'Acme Paints › Core',
      'Acme Paints › No range',
    ])
    expect(wrapper.text()).toContain('2 paints')

    await wrapper.findAll('[data-test="bought"]')[0]!.trigger('click')
    await flushPromises()
    expect(api.markBought).toHaveBeenCalledWith(1)
    expect(toastAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({ summary: 'Bone White moved to your paints' }),
    )

    await wrapper.get('[data-test="remove"]').trigger('click')
    await flushPromises()
    expect(api.removeFromWishlist).toHaveBeenCalledWith(2)
    expect(wrapper.text()).toContain('Your wishlist is empty')
  })

  it('keeps the paint when buying fails, and shows load errors', async () => {
    vi.spyOn(client, 'fetchAll').mockResolvedValueOnce([stock(PAINT, 1)])
    vi.mocked(api.markBought).mockRejectedValue(new ApiError(422, 'not_on_wishlist', ''))
    const { wrapper } = mountWithPlugins(WishlistTab)
    await flushPromises()

    await wrapper.get('[data-test="bought"]').trigger('click')
    await flushPromises()
    expect(wrapper.findAll('[data-test="wishlist-item"]')).toHaveLength(1)

    vi.spyOn(client, 'fetchAll').mockRejectedValueOnce(new ApiError(0, 'network_error', ''))
    const broken = mountWithPlugins(WishlistTab).wrapper
    await flushPromises()
    expect(broken.get('[role="alert"]').text()).toBe(
      "Can't reach the server. Check your connection.",
    )
  })
})
