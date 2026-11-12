import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import Select from 'primevue/select'
import * as api from '@/api/paints'
import PaintCatalogFields from '@/components/paints/PaintCatalogFields.vue'
import PaintRow from '@/components/paints/PaintRow.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import { usePaintCatalogStore } from '@/stores/paintCatalog'
import { mountWithPlugins } from '@/test/helpers'
import { PAINT, PLAIN } from '@/views/paints/__tests__/fixtures'

vi.mock('@/api/paints')

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.listBrands).mockResolvedValue([
    { id: 10, name: 'Acme Paints' },
    { id: 11, name: 'Northwind' },
  ])
  vi.mocked(api.listRanges).mockResolvedValue([
    { id: 20, name: 'Core', brand_id: 10 },
    { id: 21, name: 'Metallics', brand_id: 11 },
  ])
  vi.mocked(api.listTypes).mockResolvedValue([{ id: 30, name: 'Base' }])
})

describe('PaintSwatch', () => {
  it('shows a color only when the paint has one', () => {
    const { wrapper } = mountWithPlugins(PaintSwatch, { props: { hex: '#EDE6D6' } })
    expect(wrapper.get('.paint-swatch').attributes('style')).toContain('background')

    expect(
      mountWithPlugins(PaintSwatch, { props: { hex: null } })
        .wrapper.find('.paint-swatch')
        .exists(),
    ).toBe(false)
  })
})

describe('PaintRow', () => {
  it('shows brand › range · type · code, owned count, and both buttons', async () => {
    const { wrapper, router } = mountWithPlugins(PaintRow, { props: { paint: PAINT } })
    await router.isReady()

    expect(wrapper.text()).toContain('Acme Paints › Core · Base · AC-001')
    expect(wrapper.get('[data-test="owned-badge"]').text()).toBe('×2')
    expect(wrapper.find('[data-test="wishlist-badge"]').exists()).toBe(false)
    expect(wrapper.get('a').attributes('href')).toBe('/paints/1')

    await wrapper.get('[data-test="add-owned"]').trigger('click')
    await wrapper.get('[data-test="add-wishlist"]').trigger('click')
    expect(wrapper.emitted('add-owned')).toEqual([[PAINT]])
    expect(wrapper.emitted('add-wishlist')).toEqual([[PAINT]])
  })

  it('hides the wishlist button for wishlisted paints and shows the heart', () => {
    const { wrapper } = mountWithPlugins(PaintRow, { props: { paint: PLAIN } })

    expect(wrapper.text()).toContain('Acme Paints')
    expect(wrapper.find('[data-test="owned-badge"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="wishlist-badge"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="add-wishlist"]').exists()).toBe(false)
  })
})

describe('PaintCatalogFields', () => {
  async function mountFields(
    modelValue = { brand_id: null, range_id: null, type_id: null } as never,
    allowCreate = false,
  ) {
    const mounted = mountWithPlugins(PaintCatalogFields, {
      props: { modelValue, idPrefix: 'p', allowCreate },
    })
    await flushPromises()
    return mounted
  }

  it('filters ranges by brand, and clears the range when the brand changes', async () => {
    const { wrapper } = await mountFields({ brand_id: 10, range_id: 20, type_id: null } as never)
    const [brand, range, type] = wrapper.findAllComponents(Select)

    expect((range!.props('options') as { name: string }[]).map((r) => r.name)).toEqual(['Core'])
    brand!.vm.$emit('update:modelValue', 11)
    range!.vm.$emit('update:modelValue', 21)
    type!.vm.$emit('update:modelValue', null)

    expect(wrapper.emitted('update:modelValue')).toEqual([
      [{ brand_id: 11, range_id: null, type_id: null }],
      [{ brand_id: 10, range_id: 21, type_id: null }],
      [{ brand_id: 10, range_id: 20, type_id: null }],
    ])
  })

  it('disables the range until a brand is chosen', async () => {
    const { wrapper } = await mountFields()

    expect(wrapper.findAllComponents(Select)[1]!.props('disabled')).toBe(true)
  })

  it('creates a brand, a range and a type inline', async () => {
    vi.mocked(api.createBrand).mockResolvedValue({ id: 12, name: 'Heron' })
    vi.mocked(api.createRange).mockResolvedValue({ id: 22, name: 'Studio', brand_id: 10 })
    vi.mocked(api.createType).mockResolvedValue({ id: 31, name: 'Ink' })
    const { wrapper } = await mountFields(
      { brand_id: 10, range_id: null, type_id: null } as never,
      true,
    )

    for (const [kind, name] of [
      ['brand', 'Heron'],
      ['range', 'Studio'],
      ['type', 'Ink'],
    ] as const) {
      await wrapper.get(`[data-test="add-${kind}"]`).trigger('click')
      await wrapper.get(`[data-test="new-${kind}"] input`).setValue(name)
      await wrapper.get(`[data-test="new-${kind}"]`).trigger('submit')
      await flushPromises()
    }

    expect(api.createRange).toHaveBeenCalledWith('Studio', 10)
    expect(wrapper.emitted('update:modelValue')).toEqual([
      [{ brand_id: 12, range_id: null, type_id: null }],
      [{ brand_id: 10, range_id: 22, type_id: null }],
      [{ brand_id: 10, range_id: null, type_id: 31 }],
    ])
    expect(usePaintCatalogStore().types.map((t) => t.name)).toEqual(['Base', 'Ink'])
  })

  it('ignores empty names, toggles the form, and keeps it open when creating fails', async () => {
    vi.mocked(api.createType).mockRejectedValue(new Error('down'))
    const { wrapper } = await mountFields(undefined, true)

    await wrapper.get('[data-test="add-type"]').trigger('click')
    await wrapper.get('[data-test="new-type"]').trigger('submit')
    expect(api.createType).not.toHaveBeenCalled()
    await wrapper.get('[data-test="new-type"] input').setValue('Ink')
    await wrapper.get('[data-test="new-type"]').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-test="new-type"]').exists()).toBe(true)

    await wrapper.get('[data-test="add-type"]').trigger('click')
    expect(wrapper.find('[data-test="new-type"]').exists()).toBe(false)
  })
})

describe('paint catalog store', () => {
  it('loads once', async () => {
    const { pinia } = mountWithPlugins(PaintSwatch, { props: { hex: null } })
    void pinia
    const store = usePaintCatalogStore()

    await store.load()
    await store.load()

    expect(api.listBrands).toHaveBeenCalledTimes(1)
    expect(store.brands.map((b) => b.name)).toEqual(['Acme Paints', 'Northwind'])
    expect(store.rangesOf(11).map((r) => r.name)).toEqual(['Metallics'])
  })
})
