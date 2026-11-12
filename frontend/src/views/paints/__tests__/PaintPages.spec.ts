import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ApiError } from '@/api/client'
import * as api from '@/api/paints'
import PaintCatalogView from '@/views/paints/PaintCatalogView.vue'
import PaintDetailView from '@/views/paints/PaintDetailView.vue'
import PaintFormView from '@/views/paints/PaintFormView.vue'
import PaintImportView from '@/views/paints/PaintImportView.vue'
import { type ConfirmOptions, DialogStub, emitFrom, mountWithPlugins } from '@/test/helpers'
import { PAINT, PLAIN, stock } from './fixtures'

vi.mock('@/api/paints', async (original) => ({
  ...(await original<typeof import('@/api/paints')>()),
  getPaint: vi.fn<(...args: unknown[]) => unknown>(),
  createPaint: vi.fn<(...args: unknown[]) => unknown>(),
  updatePaint: vi.fn<(...args: unknown[]) => unknown>(),
  deletePaint: vi.fn<(...args: unknown[]) => unknown>(),
  addStock: vi.fn<(...args: unknown[]) => unknown>(),
  updateStock: vi.fn<(...args: unknown[]) => unknown>(),
  removeFromWishlist: vi.fn<(...args: unknown[]) => unknown>(),
  importPaints: vi.fn<(...args: unknown[]) => unknown>(),
  createBrand: vi.fn<(...args: unknown[]) => unknown>(),
  createRange: vi.fn<(...args: unknown[]) => unknown>(),
  createType: vi.fn<(...args: unknown[]) => unknown>(),
  renameCatalogEntry: vi.fn<(...args: unknown[]) => unknown>(),
  deleteCatalogEntry: vi.fn<(...args: unknown[]) => unknown>(),
  listBrands: vi.fn<(...args: unknown[]) => unknown>(),
  listRanges: vi.fn<(...args: unknown[]) => unknown>(),
  listTypes: vi.fn<(...args: unknown[]) => unknown>(),
}))

const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getPaint).mockResolvedValue(structuredClone(PAINT))
  vi.mocked(api.listBrands).mockResolvedValue([{ id: 10, name: 'Acme Paints' }])
  vi.mocked(api.listRanges).mockResolvedValue([{ id: 20, name: 'Core', brand_id: 10 }])
  vi.mocked(api.listTypes).mockResolvedValue([{ id: 30, name: 'Base' }])
})

describe('PaintDetailView', () => {
  async function mountDetail() {
    const mounted = mountWithPlugins(PaintDetailView, { props: { id: '1' } })
    await flushPromises()
    return mounted
  }

  it('shows the fields and the approximate color', async () => {
    const { wrapper } = await mountDetail()

    expect(wrapper.get('h1').text()).toBe('Bone White')
    for (const text of [
      'Acme Paints',
      'Core',
      'Base',
      'AC-001',
      '8400001',
      '#EDE6D6',
      'Approximate',
    ]) {
      expect(wrapper.text()).toContain(text)
    }
  })

  it('says when there is no color', async () => {
    vi.mocked(api.getPaint).mockResolvedValue(PLAIN)
    const { wrapper } = await mountDetail()

    expect(wrapper.text()).toContain('No color set')
  })

  it('sets owned bottles exactly, creating the owned row when needed', async () => {
    vi.mocked(api.updateStock).mockResolvedValue(
      stock({ ...PAINT, owned: { stock_id: 100, quantity: 5, notes: null } }, 100, 'owned'),
    )
    const { wrapper } = await mountDetail()

    emitFrom(wrapper, '[data-test="owned-quantity"]', 'update:modelValue', 5)
    await flushPromises()
    expect(api.updateStock).toHaveBeenCalledWith(100, { quantity: 5 })

    vi.mocked(api.getPaint).mockResolvedValue(PLAIN)
    vi.mocked(api.addStock).mockResolvedValue({
      data: stock(PLAIN, 300, 'owned'),
      meta: { already_owned: 0 },
    } as never)
    const plain = (await mountDetail()).wrapper
    emitFrom(plain, '[data-test="owned-quantity"]', 'update:modelValue', null)
    await flushPromises()
    expect(api.addStock).toHaveBeenCalledWith(2, 'owned', 0)
  })

  it('adds to and removes from the wishlist', async () => {
    vi.mocked(api.addStock).mockResolvedValue({
      data: stock({ ...PAINT, wishlist: { stock_id: 9, notes: null } }, 9),
      meta: { already_owned: 2 },
    } as never)
    vi.mocked(api.removeFromWishlist).mockResolvedValue()
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-test="toggle-wishlist"]').trigger('click')
    await flushPromises()
    expect(api.addStock).toHaveBeenCalledWith(1, 'wishlist')
    expect(wrapper.get('[data-test="toggle-wishlist"]').text()).toBe('Remove from wishlist')

    await wrapper.get('[data-test="toggle-wishlist"]').trigger('click')
    await flushPromises()
    expect(api.removeFromWishlist).toHaveBeenCalledWith(9)
  })

  it('reports failed changes', async () => {
    vi.mocked(api.removeFromWishlist).mockRejectedValue(new Error('down'))
    vi.mocked(api.getPaint).mockResolvedValue(PLAIN)
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-test="toggle-wishlist"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-test="toggle-wishlist"]').text()).toBe('Remove from wishlist')
  })

  it('edits, and deletes after confirming', async () => {
    vi.mocked(api.deletePaint).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce()
    const { wrapper, router } = await mountDetail()

    await wrapper.get('[data-test="edit"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('paint-edit'))
    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(confirmRequire.mock.calls.at(-1)![0].message).toBe('Delete the paint “Bone White”?')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(api.deletePaint).toHaveBeenCalledTimes(2)
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('paints'))
  })

  it('says when the paint cannot be loaded', async () => {
    vi.mocked(api.getPaint).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper } = await mountDetail()

    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('PaintFormView', () => {
  it('creates a paint, previewing only valid colors', async () => {
    vi.mocked(api.createPaint).mockResolvedValue({ ...PAINT, id: 7 })
    const { wrapper, router } = mountWithPlugins(PaintFormView)
    await flushPromises()

    const submit = () => wrapper.get('button[type="submit"]')
    expect(submit().attributes('disabled')).toBeDefined()
    wrapper
      .getComponent({ name: 'PaintCatalogFields' })
      .vm.$emit('update:modelValue', { brand_id: 10, range_id: null, type_id: 30 })
    await wrapper.get('#paint-name').setValue(' Heron Grey ')
    await wrapper.get('#paint-hex').setValue('8a9b')
    expect(wrapper.find('[data-test="hex-preview"]').exists()).toBe(false)
    await wrapper.get('#paint-hex').setValue('8a9ba8')
    expect(wrapper.find('[data-test="hex-preview"]').exists()).toBe(true)

    await wrapper.get('[data-test="paint-form"]').trigger('submit')
    await flushPromises()
    expect(api.createPaint).toHaveBeenCalledWith({
      name: 'Heron Grey',
      manufacturer_code: null,
      barcode: null,
      hex: '8a9ba8',
      paint_brand_id: 10,
      paint_range_id: null,
      paint_type_id: 30,
    })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/paints/7'))
  })

  it('edits an existing paint and shows errors', async () => {
    vi.mocked(api.updatePaint)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(PAINT)
    const { wrapper } = mountWithPlugins(PaintFormView, { props: { id: '1' } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit paint')
    expect((wrapper.get('#paint-code').element as HTMLInputElement).value).toBe('AC-001')
    await wrapper.get('[data-test="paint-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')
    await wrapper.get('[data-test="paint-form"]').trigger('submit')
    await flushPromises()
    expect(api.updatePaint).toHaveBeenLastCalledWith(
      1,
      expect.objectContaining({ paint_brand_id: 10, paint_range_id: 20 }),
    )
  })

  it('handles a paint with empty fields, load errors, and cancel', async () => {
    vi.mocked(api.getPaint).mockResolvedValueOnce(PLAIN)
    const plain = mountWithPlugins(PaintFormView, { props: { id: '2' } }).wrapper
    await flushPromises()
    expect((plain.get('#paint-hex').element as HTMLInputElement).value).toBe('')

    vi.mocked(api.getPaint).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper, router } = mountWithPlugins(PaintFormView, { props: { id: '1' } })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/paints/1'))
  })
})

describe('PaintImportView', () => {
  function choose(wrapper: ReturnType<typeof mountWithPlugins>['wrapper'], file?: File) {
    const input = wrapper.get('[data-test="file-input"]')
    Object.defineProperty(input.element, 'files', { value: file ? [file] : [], configurable: true })
    return input.trigger('change')
  }

  it('imports a file and shows the report with translated row errors', async () => {
    vi.mocked(api.importPaints).mockResolvedValue({
      id: 1,
      filename: 'export.csv',
      rows_total: 4,
      paints_created: 2,
      paints_updated: 1,
      owned_set: 1,
      created_at: '2026-11-12T10:00:00Z',
      row_errors: [
        { line: 3, code: 'missing_brand' },
        { line: 6, code: 'validation_failed', details: { hex: [] } },
        { line: 7, code: 'something_new' },
      ],
    })
    const { wrapper } = mountWithPlugins(PaintImportView)
    expect(wrapper.get('[data-test="sample"]').attributes('href')).toBe(
      '/api/v1/paint_imports/sample.csv',
    )

    await choose(wrapper)
    expect(api.importPaints).not.toHaveBeenCalled()
    await choose(wrapper, new File(['brand,name'], 'export.csv', { type: 'text/csv' }))
    await flushPromises()

    const report = wrapper.get('[data-test="report"]').text()
    expect(report).toContain('Import finished: export.csv')
    expect(report).toContain('Line 3 The brand is empty')
    expect(report).toContain("Line 6 Some values aren't valid: hex")
    expect(report).toContain("Line 7 This row couldn't be imported")
  })

  it('explains why a file was rejected', async () => {
    vi.mocked(api.importPaints)
      .mockRejectedValueOnce(
        new ApiError(422, 'invalid_csv', '', {
          reason: 'missing_columns',
          missing: ['brand', 'name'],
        }),
      )
      .mockRejectedValueOnce(
        new ApiError(422, 'invalid_csv', '', { reason: 'malformed', line: 12 }),
      )
      .mockRejectedValueOnce(new ApiError(422, 'invalid_csv', '', { reason: 'weird' }))
      .mockRejectedValueOnce(new ApiError(0, 'network_error', ''))
    const { wrapper } = mountWithPlugins(PaintImportView)
    const file = new File(['x'], 'x.csv')

    const messages = []
    for (let i = 0; i < 4; i++) {
      await choose(wrapper, file)
      await flushPromises()
      messages.push(wrapper.get('[role="alert"]').text())
    }
    expect(messages).toEqual([
      'The file is missing these columns: brand, name',
      "The file couldn't be read. Check the quotes near line 12.",
      "That file can't be imported.",
      "Can't reach the server. Check your connection.",
    ])
  })
})

describe('PaintCatalogView', () => {
  it('lists brands with ranges and types, and adds new ones', async () => {
    vi.mocked(api.createBrand).mockResolvedValue({ id: 11, name: 'Heron' })
    vi.mocked(api.createRange).mockResolvedValue({ id: 21, name: 'Wash', brand_id: 10 })
    vi.mocked(api.createType).mockResolvedValue({ id: 31, name: 'Ink' })
    const { wrapper } = mountWithPlugins(PaintCatalogView, { global })
    await flushPromises()

    expect(wrapper.get('[data-test="brands"]').text()).toContain('Acme Paints')
    expect(wrapper.get('[data-test="brands"]').text()).toContain('Core')
    expect(wrapper.get('[data-test="types"]').text()).toContain('Base')

    await wrapper.get('[data-test="add-brand"]').trigger('click')
    await wrapper.get('[data-test="new-brand"]').trigger('submit')
    expect(api.createBrand).not.toHaveBeenCalled()
    await wrapper.get('[data-test="new-brand"] input').setValue('Heron')
    await wrapper.get('[data-test="new-brand"]').trigger('submit')
    await flushPromises()

    await wrapper.get('button[aria-label="New range for Acme Paints"]').trigger('click')
    await wrapper.get('[data-test="new-range"] input').setValue('Wash')
    await wrapper.get('[data-test="new-range"]').trigger('submit')
    await flushPromises()
    expect(api.createRange).toHaveBeenCalledWith('Wash', 10)

    await wrapper.get('[data-test="add-type"]').trigger('click')
    await wrapper.get('[data-test="new-type"] input').setValue('Ink')
    await wrapper.get('[data-test="new-type"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[data-test="types"]').text()).toContain('Ink')
    expect(wrapper.get('[data-test="brands"]').text()).toContain('No ranges')
  })

  it('renames and deletes brands, ranges and types', async () => {
    vi.mocked(api.renameCatalogEntry)
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue({ id: 30, name: 'Bases' })
    vi.mocked(api.deleteCatalogEntry)
      .mockRejectedValueOnce(new ApiError(422, 'in_use', ''))
      .mockResolvedValue()
    const { wrapper } = mountWithPlugins(PaintCatalogView, { global })
    await flushPromises()

    await wrapper.get('[data-test="types"] button[aria-label="Edit"]').trigger('click')
    await wrapper.get('#catalog-rename').setValue('Bases')
    await wrapper.get('[data-test="rename-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-test="rename-form"]').exists()).toBe(true)
    await wrapper.get('[data-test="rename-form"]').trigger('submit')
    await flushPromises()
    expect(api.renameCatalogEntry).toHaveBeenLastCalledWith('type', 30, 'Bases')

    const edits = wrapper.findAll('[data-test="brands"] button[aria-label="Edit"]')
    await edits[0]!.trigger('click')
    await wrapper
      .findAll('[data-test="rename-form"] button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await edits[1]!.trigger('click')
    expect((wrapper.get('#catalog-rename').element as HTMLInputElement).value).toBe('Core')

    for (const selector of [
      '[data-test="brands"] button[aria-label="Delete"]',
      '[data-test="types"] button[aria-label="Delete"]',
    ]) {
      for (const button of wrapper.findAll(selector)) {
        await button.trigger('click')
        await confirmRequire.mock.calls.at(-1)![0].accept()
        await flushPromises()
      }
    }
    expect(api.deleteCatalogEntry).toHaveBeenCalledWith('brand', 10)
    expect(api.deleteCatalogEntry).toHaveBeenCalledWith('range', 20)
    expect(api.deleteCatalogEntry).toHaveBeenCalledWith('type', 30)
  })

  it('shows the empty state and survives a failed load or create', async () => {
    vi.mocked(api.listBrands).mockResolvedValue([])
    vi.mocked(api.listRanges).mockResolvedValue([])
    vi.mocked(api.listTypes).mockRejectedValueOnce(new Error('down')).mockResolvedValue([])
    vi.mocked(api.createType).mockRejectedValue(new Error('down'))
    const { wrapper } = mountWithPlugins(PaintCatalogView, { global })
    await flushPromises()
    expect(wrapper.text()).toContain('Nothing here yet.')

    await wrapper.get('[data-test="add-type"]').trigger('click')
    await wrapper.get('[data-test="new-type"] input').setValue('Ink')
    await wrapper.get('[data-test="new-type"]').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-test="new-type"]').exists()).toBe(true)
  })
})
