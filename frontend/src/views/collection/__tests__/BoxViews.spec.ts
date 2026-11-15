import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as api from '@/api/collection'
import { ApiError } from '@/api/client'
import BoxDetailView from '@/views/collection/BoxDetailView.vue'
import BoxFormView from '@/views/collection/BoxFormView.vue'
import { type ConfirmOptions, DialogStub, makeRouter, mountWithPlugins } from '@/test/helpers'
import { BOX } from './fixtures'

vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  getProduct: vi.fn<(...args: unknown[]) => unknown>(),
  createProduct: vi.fn<(...args: unknown[]) => unknown>(),
  updateProduct: vi.fn<(...args: unknown[]) => unknown>(),
  deleteProduct: vi.fn<(...args: unknown[]) => unknown>(),
  acquireProduct: vi.fn<(...args: unknown[]) => unknown>(),
  listCatalogItems: vi.fn<(...args: unknown[]) => unknown>(),
  createCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  uploadPhoto: vi.fn<(...args: unknown[]) => unknown>(),
  deletePhoto: vi.fn<(...args: unknown[]) => unknown>(),
}))

const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getProduct).mockResolvedValue(structuredClone(BOX))
})

describe('BoxDetailView', () => {
  it('shows the contents and adds the box to the collection', async () => {
    vi.mocked(api.acquireProduct).mockResolvedValue([{ quantity: 2 }, { quantity: 1 }] as never)
    const { wrapper } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    const lines = wrapper.findAll('[data-test="contents"] li')
    expect(lines[0]!.text()).toContain('Rider')
    expect(lines[0]!.text()).toContain('Stub')
    expect(lines[1]!.text()).not.toContain('Stub')
    expect(wrapper.text()).toContain('ST-1')

    await wrapper.get('[data-test="acquire"]').trigger('click')
    wrapper.getComponent({ name: 'AcquireDialog' }).vm.$emit('submit', '2026-11-12')
    await flushPromises()

    expect(api.acquireProduct).toHaveBeenCalledWith(7, '2026-11-12')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('shows the box art large, adds and deletes photos', async () => {
    const photo = (id: number) => ({
      id,
      caption: null,
      stage: null,
      taken_at: null,
      urls: { thumb: `/t${id}.jpg`, medium: `/m${id}.jpg`, full: `/f${id}.jpg` },
    })
    vi.mocked(api.getProduct).mockResolvedValue({ ...BOX, photos: [photo(1), photo(2)] })
    vi.mocked(api.uploadPhoto).mockResolvedValue({} as never)
    vi.mocked(api.deletePhoto).mockResolvedValue()
    const { wrapper } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    const images = wrapper.findAll('[data-test="photos"] img').map((img) => img.attributes('src'))
    expect(images).toEqual(['/m1.jpg', '/t2.jpg']) // the first one large (box art)

    const file = new File(['x'], 'box.jpg', { type: 'image/jpeg' })
    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    await flushPromises()
    expect(api.uploadPhoto).toHaveBeenCalledWith('Product', 7, file)

    await wrapper.findAll('[data-test="photos"] button')[1]!.trigger('click')
    expect(confirmRequire.mock.calls.at(-1)![0].message).toBe('Delete this photo?')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(api.deletePhoto).toHaveBeenCalledWith(2)
  })

  it('reports failed photo uploads and deletes', async () => {
    vi.mocked(api.uploadPhoto).mockRejectedValue(new ApiError(422, 'invalid_file', ''))
    vi.mocked(api.deletePhoto).mockRejectedValue(new ApiError(0, 'network_error', ''))
    vi.mocked(api.getProduct).mockResolvedValue({
      ...BOX,
      photos: [
        {
          id: 3,
          caption: null,
          stage: null,
          taken_at: null,
          urls: { thumb: '/t.jpg', medium: '/m.jpg', full: '/f.jpg' },
        },
      ],
    })
    const { wrapper } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'a.txt'))
    await wrapper.get('[data-test="photos"] button').trigger('click')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(wrapper.findAll('[data-test="photos"] img')).toHaveLength(1)
    expect(api.getProduct).toHaveBeenCalledTimes(1) // nothing reloaded
  })

  it('keeps the dialog open when acquiring fails', async () => {
    vi.mocked(api.acquireProduct).mockRejectedValue(new ApiError(422, 'empty_box', ''))
    const { wrapper } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    await wrapper.get('[data-test="acquire"]').trigger('click')
    wrapper.getComponent({ name: 'AcquireDialog' }).vm.$emit('submit', '2026-11-12')
    await flushPromises()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })

  it('an empty box cannot be bought, and shows no extra info', async () => {
    vi.mocked(api.getProduct).mockResolvedValue({
      ...BOX,
      contents: [],
      sku: null,
      source_url: null,
    })
    const { wrapper } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    expect(wrapper.text()).toContain('This box has no contents yet.')
    expect(wrapper.get('[data-test="acquire"]').attributes('disabled')).toBeDefined()
  })

  it('edits, deletes after confirming, and reports load and delete errors', async () => {
    vi.mocked(api.deleteProduct).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce()
    const { wrapper, router } = mountWithPlugins(BoxDetailView, { props: { id: '7' }, global })
    await flushPromises()

    await wrapper.get('[data-test="edit"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('box-edit'))

    await wrapper.get('[data-test="delete"]').trigger('click')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await wrapper.get('[data-test="delete"]').trigger('click')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(api.deleteProduct).toHaveBeenCalledTimes(2)
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ view: 'boxes' }))

    vi.mocked(api.getProduct).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const missing = mountWithPlugins(BoxDetailView, { props: { id: '99' }, global }).wrapper
    await flushPromises()
    expect(missing.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('BoxFormView', () => {
  it('creates a box with model lines, rejecting a model twice', async () => {
    vi.mocked(api.createProduct).mockResolvedValue({ ...BOX, id: 30 })
    const { wrapper, router } = mountWithPlugins(BoxFormView)
    await flushPromises()

    await wrapper.get('#box-name').setValue('Battle box')
    const picker = wrapper.getComponent({ name: 'ModelPicker' })
    picker.vm.$emit('select', { id: 5, name: 'Rider' })
    picker.vm.$emit('select', { id: 6, name: 'Banner' })
    await flushPromises()
    picker.vm.$emit('select', { id: 5, name: 'Rider' })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Each model can appear only once in a box.')

    const lines = wrapper.findAll('[data-test="lines"] li')
    expect(lines.map((line) => line.text())).toEqual([
      expect.stringContaining('Rider'),
      expect.stringContaining('Banner'),
    ])
    await lines[1]!.get('button[aria-label="Remove line"]').trigger('click')
    await wrapper.get('#box-sku').setValue(' BB-1 ')
    await wrapper.get('[data-test="box-form"]').trigger('submit')
    await flushPromises()

    expect(api.createProduct).toHaveBeenCalledWith({
      name: 'Battle box',
      sku: 'BB-1',
      source_url: null,
      contents: [{ catalog_item_id: 5, quantity: 1 }],
    })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/boxes/30'))
  })

  it('goes back to the new project it was opened from, with the box selected', async () => {
    vi.mocked(api.createProduct).mockResolvedValue({ ...BOX, id: 31 })
    const router = makeRouter()
    await router.push({ name: 'box-new', query: { return: 'project-new', name: 'Eldar' } })
    const { wrapper } = mountWithPlugins(BoxFormView, { router })
    await flushPromises()

    expect(wrapper.getComponent({ name: 'PageHeader' }).props('backTo')).toEqual({
      name: 'project-new',
      query: { name: 'Eldar' },
    })
    await wrapper.get('#box-name').setValue('Kill Team box')
    await wrapper.get('[data-test="box-form"]').trigger('submit')
    await flushPromises()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/new?name=Eldar&box=31'),
    )
  })

  it('ignores any other return target', async () => {
    vi.mocked(api.createProduct).mockResolvedValue({ ...BOX, id: 32 })
    const router = makeRouter()
    await router.push({ name: 'box-new', query: { return: 'https://example.com' } })
    const { wrapper } = mountWithPlugins(BoxFormView, { router })
    await flushPromises()

    await wrapper.get('#box-name').setValue('Kill Team box')
    await wrapper.get('[data-test="box-form"]').trigger('submit')
    await flushPromises()
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/boxes/32'))
  })

  it('loads a box for editing and saves it', async () => {
    vi.mocked(api.updateProduct)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(BOX)
    const { wrapper } = mountWithPlugins(BoxFormView, { props: { id: '7' } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit box')
    expect((wrapper.get('#box-url').element as HTMLInputElement).value).toBe(
      'https://example.com/starter',
    )
    await wrapper.get('[data-test="box-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')

    await wrapper.get('[data-test="box-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateProduct).toHaveBeenLastCalledWith(
      7,
      expect.objectContaining({
        contents: [
          { catalog_item_id: 5, quantity: 2 },
          { catalog_item_id: 6, quantity: 1 },
        ],
      }),
    )
  })

  it('shows a load error, and cancel goes back', async () => {
    vi.mocked(api.getProduct).mockResolvedValueOnce({ ...BOX, sku: null, source_url: null })
    const ok = mountWithPlugins(BoxFormView, { props: { id: '7' } }).wrapper
    await flushPromises()
    expect((ok.get('#box-sku').element as HTMLInputElement).value).toBe('')

    vi.mocked(api.getProduct).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper, router } = mountWithPlugins(BoxFormView, { props: { id: '7' } })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/boxes/7'))
  })
})
