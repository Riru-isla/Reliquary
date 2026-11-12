import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import AutoComplete from 'primevue/autocomplete'
import * as api from '@/api/collection'
import ModelPicker from '@/components/collection/ModelPicker.vue'
import ModelThumb from '@/components/collection/ModelThumb.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import SearchFilters from '@/components/collection/SearchFilters.vue'
import TagInput from '@/components/collection/TagInput.vue'
import { mountWithPlugins, emitFrom } from '@/test/helpers'

vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  listCatalogItems: vi.fn<(...args: unknown[]) => unknown>(),
  createCatalogItem: vi.fn<(...args: unknown[]) => unknown>(),
  searchTags: vi.fn<(...args: unknown[]) => unknown>(),
  listGames: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listFactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
  listSubfactions: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
}))

beforeEach(() => vi.clearAllMocks())
afterEach(() => vi.useRealTimers())

const page = <T>(data: T[]) => ({
  data,
  meta: { page: 1, per_page: 25, total: data.length, next: null },
})

describe('ModelPicker', () => {
  it('offers to create a new model when nothing matches exactly, as a stub', async () => {
    vi.mocked(api.listCatalogItems).mockResolvedValue(
      page([{ id: 1, name: 'Rider of the Plains' }]) as never,
    )
    vi.mocked(api.createCatalogItem).mockResolvedValue({ id: 9, name: 'Rider' } as never)
    const { wrapper } = mountWithPlugins(ModelPicker, {
      props: { inputId: 'p', label: 'Add model' },
    })
    const autocomplete = wrapper.getComponent(AutoComplete)

    autocomplete.vm.$emit('complete', { query: 'Rider' })
    await flushPromises()
    expect(autocomplete.props('suggestions')).toEqual([
      { id: 1, name: 'Rider of the Plains' },
      { id: null, name: 'Rider' },
    ])

    autocomplete.vm.$emit('option-select', { value: { id: null, name: 'Rider' } })
    await flushPromises()
    expect(api.createCatalogItem).toHaveBeenCalledWith({ name: 'Rider' })
    expect(wrapper.emitted('select')).toEqual([[{ id: 9, name: 'Rider' }]])
  })

  it('picks an existing model without creating anything', async () => {
    vi.mocked(api.listCatalogItems).mockResolvedValue(page([{ id: 1, name: 'Rider' }]) as never)
    const { wrapper } = mountWithPlugins(ModelPicker, {
      props: { inputId: 'p', label: 'Add model' },
    })
    const autocomplete = wrapper.getComponent(AutoComplete)

    autocomplete.vm.$emit('complete', { query: 'rider' })
    await flushPromises()
    expect(autocomplete.props('suggestions')).toEqual([{ id: 1, name: 'Rider' }])

    autocomplete.vm.$emit('option-select', { value: { id: 1, name: 'Rider' } })
    await flushPromises()
    expect(api.createCatalogItem).not.toHaveBeenCalled()
    expect(wrapper.emitted('select')).toEqual([[{ id: 1, name: 'Rider' }]])
  })

  it('reports a failed stub creation', async () => {
    vi.mocked(api.createCatalogItem).mockRejectedValue(new Error('down'))
    const { wrapper } = mountWithPlugins(ModelPicker, {
      props: { inputId: 'p', label: 'Add model' },
    })

    wrapper.getComponent(AutoComplete).vm.$emit('option-select', { value: { id: null, name: 'X' } })
    await flushPromises()

    expect(wrapper.emitted('select')).toBeUndefined()
  })
})

describe('TagInput', () => {
  it('suggests existing tags plus the typed text as a new tag, minus chosen ones', async () => {
    vi.mocked(api.searchTags).mockResolvedValue([
      { id: 1, name: 'kill-team' },
      { id: 2, name: 'killzone' },
    ])
    const { wrapper } = mountWithPlugins(TagInput, {
      props: { modelValue: ['killzone'], inputId: 'tags' },
    })
    const autocomplete = wrapper.getComponent(AutoComplete)

    autocomplete.vm.$emit('complete', { query: 'kill' })
    await flushPromises()
    expect(autocomplete.props('suggestions')).toEqual(['kill', 'kill-team'])

    autocomplete.vm.$emit('complete', { query: 'KILL-TEAM' })
    await flushPromises()
    expect(autocomplete.props('suggestions')).toEqual(['kill-team'])
  })
})

describe('SearchFilters', () => {
  it('sends the search after a short pause, and counts active filters', async () => {
    vi.useFakeTimers()
    const { wrapper } = mountWithPlugins(SearchFilters, { props: { idPrefix: 's' } })

    await wrapper.get('[data-test="search"]').setValue('  chaos ')
    expect(wrapper.emitted('change')).toBeUndefined()
    vi.advanceTimersByTime(300)
    expect(wrapper.emitted('change')).toEqual([[{ q: 'chaos' }]])

    await wrapper.get('[data-test="toggle-filters"]').trigger('click')
    wrapper
      .getComponent({ name: 'HierarchyFields' })
      .vm.$emit('update:modelValue', { game_id: 1, faction_id: 2, subfaction_id: 3 })
    await flushPromises()
    expect(wrapper.emitted('change')!.at(-1)).toEqual([
      { q: 'chaos', game_id: 1, faction_id: 2, subfaction_id: 3 },
    ])
    expect(wrapper.get('[data-test="filter-count"]').text()).toBe('3')

    await wrapper.get('[data-test="clear-filters"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('change')!.at(-1)).toEqual([{ q: 'chaos' }])
  })

  it('filters by kind and tag, and can hide the filters', async () => {
    vi.mocked(api.searchTags).mockResolvedValue([{ id: 4, name: 'hq' }])
    const { wrapper } = mountWithPlugins(SearchFilters, { props: { idPrefix: 's' } })
    await wrapper.get('[data-test="toggle-filters"]').trigger('click')
    emitFrom(wrapper, '[data-test="filter-kind"]', 'update:modelValue', 'character')
    const tag = wrapper.getComponent(AutoComplete)
    tag.vm.$emit('complete', { query: 'h' })
    await flushPromises()
    expect(tag.props('suggestions')).toEqual([{ id: 4, name: 'hq' }])
    tag.vm.$emit('update:modelValue', { id: 4, name: 'hq' })
    await flushPromises()

    expect(wrapper.emitted('change')!.at(-1)).toEqual([{ kind: 'character', tag: 4 }])

    const plain = mountWithPlugins(SearchFilters, {
      props: { idPrefix: 'b', withFilters: false },
    }).wrapper
    expect(plain.find('[data-test="toggle-filters"]').exists()).toBe(false)
  })
})

describe('PhotoUploadButton and ModelThumb', () => {
  it('opens the camera input and emits the chosen file', async () => {
    const { wrapper } = mountWithPlugins(PhotoUploadButton)
    const input = wrapper.get('[data-test="photo-input"]')
    expect(input.attributes()).toMatchObject({ accept: 'image/*', capture: 'environment' })

    const file = new File(['x'], 'mini.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input.element, 'files', { value: [file] })
    await input.trigger('change')

    expect(wrapper.emitted('selected')).toEqual([[file]])
  })

  it('shows the photo or a placeholder', () => {
    expect(
      mountWithPlugins(ModelThumb, { props: { src: '/x.jpg' } })
        .wrapper.get('img')
        .attributes('src'),
    ).toBe('/x.jpg')
    expect(
      mountWithPlugins(ModelThumb, { props: { src: null } })
        .wrapper.find('img')
        .exists(),
    ).toBe(false)
  })
})
