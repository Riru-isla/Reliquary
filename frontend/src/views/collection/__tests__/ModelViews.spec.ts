import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as api from '@/api/collection'
import * as attentionApi from '@/api/attention'
import { ApiError } from '@/api/client'
import ModelDetailView from '@/views/collection/ModelDetailView.vue'
import ModelFormView from '@/views/collection/ModelFormView.vue'
import { type ConfirmOptions, DialogStub, mountWithPlugins } from '@/test/helpers'
import { MODEL } from './fixtures'

vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  getCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  createCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  updateCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  deleteCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  uploadPhoto: vi.fn<(...args: unknown[]) => unknown>(),
  deletePhoto: vi.fn<(...args: unknown[]) => unknown>(),
  createOwnedItem: vi.fn<(...args: unknown[]) => unknown>(),
  removeOwnedItem: vi.fn<(...args: unknown[]) => unknown>(),
  searchTags: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listGames: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listFactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listSubfactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
}))

vi.mock('@/api/attention', () => ({
  getAttention: vi
    .fn<(...args: unknown[]) => unknown>()
    .mockResolvedValue({ total: 0, sections: [] }),
}))

const toastAdd = vi.fn<(message: { severity: string; summary: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))

const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }
const acceptConfirm = async () => {
  await confirmRequire.mock.calls.at(-1)![0].accept()
  await flushPromises()
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getCatalogItem).mockResolvedValue(structuredClone(MODEL))
})

async function mountDetail() {
  const mounted = mountWithPlugins(ModelDetailView, { props: { id: '5' }, global })
  await flushPromises()
  return mounted
}

describe('ModelDetailView', () => {
  it('shows the model, what is missing, its purchases and boxes', async () => {
    const { wrapper } = await mountDetail()

    expect(wrapper.get('h1').text()).toBe('Rider')
    expect(wrapper.text()).toContain('Missing: photo')
    expect(wrapper.get('[data-test="classification"]').text()).toBe('Infinity › PanOceania')
    expect(wrapper.text()).toContain('Cavalry')
    expect(wrapper.text()).toContain('display')
    expect(wrapper.get('[data-test="owned-total"]').text()).toBe('You own 3')
    const purchases = wrapper.findAll('[data-test="purchases"] li')
    expect(purchases[0]!.text()).toContain('From Starter')
    expect(purchases[0]!.text()).toContain('Nov 1, 2026')
    expect(purchases[1]!.text()).toContain('Bought separately')
    expect(purchases[1]!.text()).toContain('Gift')
    expect(wrapper.get('[data-test="boxes"]').text()).toContain('Starter')
  })

  it('shows a complete model without photos, purchases or boxes', async () => {
    vi.mocked(api.getCatalogItem).mockResolvedValue({
      ...MODEL,
      status: 'reviewed',
      missing_fields: [],
      kind: null,
      tags: [],
      game: null,
      faction: null,
      owned_total: 0,
      purchases: [],
      boxes: [],
    })
    const { wrapper } = await mountDetail()

    expect(wrapper.text()).toContain('Complete')
    expect(wrapper.text()).toContain('Not classified yet')
    expect(wrapper.text()).toContain("You don't own this model yet.")
    expect(wrapper.text()).toContain('Not in any box yet.')
    expect(wrapper.text()).toContain('No photos yet')
  })

  it('removes part of a purchase', async () => {
    vi.mocked(api.removeOwnedItem).mockResolvedValue({} as never)
    const { wrapper } = await mountDetail()

    await wrapper.findAll('[data-test="remove-purchase"]')[0]!.trigger('click')
    expect(wrapper.get('[role="dialog"]').text()).toContain('This purchase has 2.')
    wrapper
      .getComponent({ name: 'RemovePurchaseDialog' })
      .vm.$emit('submit', { quantity: 1, reason: 'Sold' })
    await flushPromises()

    expect(api.removeOwnedItem).toHaveBeenCalledWith(41, 1, 'Sold')
    expect(api.getCatalogItem).toHaveBeenCalledTimes(2)
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('adds a purchase without a box', async () => {
    vi.mocked(api.createOwnedItem).mockResolvedValue({} as never)
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-test="add-purchase"]').trigger('click')
    wrapper
      .getComponent({ name: 'AddPurchaseDialog' })
      .vm.$emit('submit', { quantity: 2, acquired_at: '2026-11-12' })
    await flushPromises()

    expect(api.createOwnedItem).toHaveBeenCalledWith({
      catalog_item_id: 5,
      quantity: 2,
      acquired_at: '2026-11-12',
    })
  })

  it('shows API errors without leaving the screen', async () => {
    vi.mocked(api.createOwnedItem).mockRejectedValue(new ApiError(422, 'validation_failed', ''))
    const { wrapper } = await mountDetail()

    await wrapper.get('[data-test="add-purchase"]').trigger('click')
    wrapper
      .getComponent({ name: 'AddPurchaseDialog' })
      .vm.$emit('submit', { quantity: 2, acquired_at: '2026-11-12' })
    await flushPromises()

    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
  })

  it('uploads a photo and deletes one after confirming', async () => {
    vi.mocked(api.uploadPhoto).mockResolvedValue({} as never)
    vi.mocked(api.getCatalogItem).mockResolvedValue({
      ...MODEL,
      photos: [
        {
          id: 8,
          caption: null,
          stage: null,
          taken_at: null,
          urls: { thumb: '/t.jpg', medium: '/m.jpg', full: '/f.jpg' },
        },
      ],
    })
    const { wrapper } = await mountDetail()
    const file = new File(['x'], 'mini.jpg', { type: 'image/jpeg' })

    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    await flushPromises()
    expect(api.uploadPhoto).toHaveBeenCalledWith('CatalogItem', 5, file)

    await wrapper.get('[data-test="photos"] button').trigger('click')
    await acceptConfirm()
    expect(api.deletePhoto).toHaveBeenCalledWith(8)
  })

  it('reports a failed upload', async () => {
    vi.mocked(api.uploadPhoto).mockRejectedValue(new ApiError(422, 'invalid_file', ''))
    const { wrapper } = await mountDetail()

    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'x.txt'))
    await flushPromises()

    expect(wrapper.getComponent({ name: 'PhotoUploadButton' }).props('loading')).toBe(false)
  })

  it('edits, and deletes the model after confirming', async () => {
    vi.mocked(api.deleteCatalogItem).mockResolvedValue()
    const { wrapper, router } = await mountDetail()

    await wrapper.get('[data-test="edit"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('model-edit'))

    await wrapper.get('[data-test="delete"]').trigger('click')
    expect(confirmRequire.mock.calls.at(-1)![0].message).toContain('Delete “Rider”?')
    await acceptConfirm()
    expect(api.deleteCatalogItem).toHaveBeenCalledWith(5)
    await vi.waitFor(() => expect(router.currentRoute.value.query).toEqual({ view: 'models' }))
  })

  it('says when the model cannot be loaded', async () => {
    vi.mocked(api.getCatalogItem).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper } = await mountDetail()

    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('ModelFormView', () => {
  it('creates a model with kind, classification and tags', async () => {
    vi.mocked(api.createCatalogItem).mockResolvedValue({ ...MODEL, id: 12 })
    const { wrapper, router } = mountWithPlugins(ModelFormView)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('New model')
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.get('#model-name').setValue('  Banner bearer ')
    wrapper
      .getComponent({ name: 'HierarchyFields' })
      .vm.$emit('update:modelValue', { game_id: 1, faction_id: 10, subfaction_id: null })
    wrapper.getComponent({ name: 'TagInput' }).vm.$emit('update:modelValue', ['display'])
    await wrapper.get('[data-test="model-form"]').trigger('submit')
    await flushPromises()

    expect(api.createCatalogItem).toHaveBeenCalledWith({
      name: 'Banner bearer',
      kind: null,
      game_id: 1,
      faction_id: 10,
      subfaction_id: null,
      tag_names: ['display'],
    })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/models/12'))
  })

  it('loads an existing model, saves changes, and shows errors', async () => {
    vi.mocked(api.updateCatalogItem)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(MODEL)
    const { wrapper } = mountWithPlugins(ModelFormView, { props: { id: '5' } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit model')
    expect((wrapper.get('#model-name').element as HTMLInputElement).value).toBe('Rider')
    await wrapper.get('[data-test="model-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')

    await wrapper.get('[data-test="model-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateCatalogItem).toHaveBeenLastCalledWith(
      5,
      expect.objectContaining({ name: 'Rider', kind: 'cavalry', tag_names: ['display'] }),
    )
  })

  it('shows the fields only once the model is loaded, so nothing typed is overwritten', async () => {
    let resolve!: (item: typeof MODEL) => void
    vi.mocked(api.getCatalogItem).mockReturnValue(new Promise((done) => (resolve = done)))
    const { wrapper } = mountWithPlugins(ModelFormView, { props: { id: '5' } })
    await flushPromises()
    expect(wrapper.find('[data-test="model-form"]').exists()).toBe(false)

    resolve(structuredClone(MODEL))
    await flushPromises()
    expect((wrapper.get('#model-name').element as HTMLInputElement).value).toBe('Rider')
  })

  it('shows a load error, and cancel goes back', async () => {
    vi.mocked(api.getCatalogItem).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper, router } = mountWithPlugins(ModelFormView, { props: { id: '5' } })
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/models/5'))
  })
})

describe('attention dots on a stub', () => {
  const PHOTO = {
    id: 8,
    caption: null,
    stage: null,
    taken_at: null,
    urls: { thumb: '/t.jpg', medium: '/m.jpg', full: '/f.jpg' },
  }
  const STUB = {
    ...MODEL,
    game: null,
    faction: null,
    missing_fields: ['photo', 'game', 'faction'] as api.MissingField[],
  }
  const dots = (wrapper: {
    findAll: (s: string) => { attributes: (a: string) => string | undefined }[]
  }) => wrapper.findAll('[data-test="attention-dot"]').map((dot) => dot.attributes('aria-label'))

  it('marks the missing fields on the page, explaining what completes the model', async () => {
    vi.mocked(api.getCatalogItem).mockResolvedValue(structuredClone(STUB))
    const { wrapper } = await mountDetail()

    expect(dots(wrapper)).toEqual([
      "Add its game and faction to complete this model. Once it has a photo, a game and a faction, it's no longer a stub and leaves your alerts.",
      "Add a photo to complete this model. Once it has a photo, a game and a faction, it's no longer a stub and leaves your alerts.",
    ])
  })

  it('names only the missing level, and shows no dots on a complete model', async () => {
    vi.mocked(api.getCatalogItem).mockResolvedValueOnce({
      ...STUB,
      game: { id: 1, name: 'Infinity' },
      missing_fields: ['faction'],
    })
    const { wrapper } = await mountDetail()
    expect(dots(wrapper)).toEqual([expect.stringMatching(/^Add its faction to complete/)])

    // A reviewed model that lost its photo stays reviewed (decision 13): no dots.
    vi.mocked(api.getCatalogItem).mockResolvedValueOnce({ ...STUB, status: 'reviewed' })
    const reviewed = (await mountDetail()).wrapper
    expect(dots(reviewed)).toEqual([])
  })

  it('says so when a photo completes the model, and refreshes the bell', async () => {
    vi.mocked(api.uploadPhoto).mockResolvedValue({} as never)
    vi.mocked(api.getCatalogItem)
      .mockResolvedValueOnce(structuredClone(MODEL))
      .mockResolvedValueOnce({ ...MODEL, status: 'reviewed', missing_fields: [], photos: [PHOTO] })
    const { wrapper } = await mountDetail()
    vi.mocked(attentionApi.getAttention).mockClear()

    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'a.jpg'))
    await flushPromises()

    expect(toastAdd).toHaveBeenCalledWith(
      expect.objectContaining({ summary: 'Rider is complete and left your alerts' }),
    )
    expect(attentionApi.getAttention).toHaveBeenCalled()
    expect(dots(wrapper)).toEqual([])
  })

  it('marks game, faction and photo on the form until they are filled in', async () => {
    vi.mocked(api.getCatalogItem).mockResolvedValue(structuredClone(STUB))
    vi.mocked(api.updateCatalogItem).mockResolvedValue({ ...STUB, status: 'stub' })
    const { wrapper } = mountWithPlugins(ModelFormView, { props: { id: '5' } })
    await flushPromises()

    expect(dots(wrapper)).toEqual([
      expect.stringMatching(/^Add its game to complete/),
      expect.stringMatching(/^Add its faction to complete/),
      expect.stringMatching(/^Add a photo to complete/),
    ])
    expect(wrapper.get('[data-test="photo-hint"]').text()).toBe(
      "Photos are added on the model's page.",
    )

    wrapper
      .getComponent({ name: 'HierarchyFields' })
      .vm.$emit('update:modelValue', { game_id: 1, faction_id: 10, subfaction_id: null })
    await flushPromises()
    expect(dots(wrapper)).toEqual([expect.stringMatching(/^Add a photo to complete/)])

    // Still a stub (no photo): a plain "Saved".
    await wrapper.get('[data-test="model-form"]').trigger('submit')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Saved' }))
  })

  it('says so when saving the form completes the model, and has no dots once reviewed', async () => {
    vi.mocked(api.getCatalogItem).mockResolvedValueOnce({
      ...STUB,
      photos: [PHOTO],
      missing_fields: ['game', 'faction'],
    })
    vi.mocked(api.updateCatalogItem).mockResolvedValue({ ...MODEL, status: 'reviewed' })
    const { wrapper } = mountWithPlugins(ModelFormView, { props: { id: '5' } })
    await flushPromises()
    expect(wrapper.find('[data-test="photo-hint"]').exists()).toBe(false)

    await wrapper.get('[data-test="model-form"]').trigger('submit')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({ summary: 'Rider is complete and left your alerts' }),
    )

    vi.mocked(api.getCatalogItem).mockResolvedValueOnce({ ...MODEL, status: 'reviewed' })
    const reviewed = mountWithPlugins(ModelFormView, { props: { id: '5' } }).wrapper
    await flushPromises()
    expect(dots(reviewed)).toEqual([])
  })
})
