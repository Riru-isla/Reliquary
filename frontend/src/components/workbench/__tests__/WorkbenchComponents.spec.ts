import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import * as paintsApi from '@/api/paints'
import * as notesApi from '@/api/notes'
import * as api from '@/api/workbench'
import MiniatureDialog from '@/components/workbench/MiniatureDialog.vue'
import MiniatureStrip from '@/components/workbench/MiniatureStrip.vue'
import MixLine from '@/components/workbench/MixLine.vue'
import PaintPicker from '@/components/workbench/PaintPicker.vue'
import PartsTree from '@/components/workbench/PartsTree.vue'
import StatusDialog from '@/components/workbench/StatusDialog.vue'
import { useWakeLock } from '@/composables/useWakeLock'
import { DialogStub, emitFrom, mountWithPlugins } from '@/test/helpers'
import { PAINT } from '@/views/paints/__tests__/fixtures'
import {
  RECIPE,
  SCHEME,
  miniature,
  note,
  notePhoto,
  page,
} from '@/views/workbench/__tests__/fixtures'

vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  getMiniature: vi.fn<(...args: unknown[]) => unknown>(),
}))
vi.mock('@/api/notes', async (original) => ({
  ...(await original<typeof import('@/api/notes')>()),
  listNotes: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue({
    data: [],
    meta: { page: 1, per_page: 100, total: 0, next: null },
  }),
}))
vi.mock('@/api/paints', async (original) => ({
  ...(await original<typeof import('@/api/paints')>()),
  listPaints: vi.fn<(...args: unknown[]) => unknown>(),
}))

const global = { stubs: { Dialog: DialogStub } }

afterEach(() => vi.unstubAllGlobals())

describe('MixLine', () => {
  const mix = RECIPE.steps[1]!.paints

  it('shows a single paint as a plain step', () => {
    const { wrapper } = mountWithPlugins(MixLine, {
      props: { paints: RECIPE.steps[0]!.paints, unit: null },
    })

    expect(wrapper.text()).toContain('Old Brass')
    expect(wrapper.find('[data-test="mix-amount"]').exists()).toBe(false)
  })

  it('shows a mix in its input unit, and converts on request', async () => {
    const { wrapper } = mountWithPlugins(MixLine, { props: { paints: mix, unit: 'drops' } })
    const amounts = () => wrapper.findAll('[data-test="mix-amount"]').map((a) => a.text())

    expect(amounts()).toEqual(['2 drops', '1 drop'])
    emitFrom(wrapper, '[data-test="mix-unit"]', 'update:modelValue', 'percent')
    await flushPromises()
    expect(amounts()).toEqual(['67%', '33%'])
    emitFrom(wrapper, '[data-test="mix-unit"]', 'update:modelValue', 'parts')
    await flushPromises()
    expect(amounts()).toEqual(['2', '1'])
    expect(wrapper.find('[data-test="mix-simple"]').exists()).toBe(false)
  })

  it('offers the nearest simple ratio when the exact one is awkward', () => {
    const awkward = [
      { ...mix[0]!, amount: 30 },
      { ...mix[1]!, amount: 70 },
    ]
    const { wrapper } = mountWithPlugins(MixLine, { props: { paints: awkward, unit: 'parts' } })

    expect(wrapper.get('[data-test="mix-simple"]').text()).toBe('3 : 7 exactly, or about 1 : 2')
  })
})

describe('MiniatureStrip', () => {
  it('shows each miniature with its status and toggles the selection', async () => {
    const { wrapper } = mountWithPlugins(MiniatureStrip, {
      props: {
        miniatures: [miniature(1, 'done', 'Sergeant'), miniature(2, 'primed')],
        selected: [],
      },
    })

    expect(wrapper.get('[data-test="miniature-1"]').text()).toContain('Sergeant')
    expect(wrapper.get('[data-test="miniature-1"]').text()).toContain('Done')
    await wrapper.get('[data-test="miniature-2"]').trigger('click')
    expect(wrapper.emitted('update:selected')).toEqual([[[2]]])

    await wrapper.setProps({ selected: [1, 2] })
    expect(wrapper.get('[data-test="miniature-1"]').attributes('aria-pressed')).toBe('true')
    await wrapper.get('[data-test="miniature-1"]').trigger('click')
    expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([[2]])
  })
})

describe('PartsTree', () => {
  it('lists the parts with recipe names and swatches, expanding to the steps and photos', async () => {
    const { wrapper } = mountWithPlugins(PartsTree, {
      props: { parts: SCHEME.parts, parentId: 100, expanded: [] },
    })

    expect(wrapper.get('[data-test="part-101"]').text()).toContain('Brass armour')
    expect(wrapper.get('[data-test="part-102"]').text()).not.toContain('No recipe yet')
    expect(wrapper.findAll('.paint-swatch').length).toBe(2)

    await wrapper.get('[data-test="part-101"] button').trigger('click')
    expect(wrapper.emitted('toggle')).toEqual([[101]])

    await wrapper.setProps({ expanded: [101, 102] })
    expect(wrapper.text()).toContain('Highlight mix')
    expect(wrapper.text()).toContain('Lining')
    expect(wrapper.text()).toContain('No recipe yet')
    expect(wrapper.find('[data-test="pin-frame"]').exists()).toBe(true)

    wrapper.findAllComponents(PartsTree).at(-1)!.vm.$emit('toggle', 103)
    wrapper.getComponent({ name: 'PinEditor' }).vm.$emit('select', 103)
    expect(wrapper.emitted('toggle')!.slice(1)).toEqual([[103], [103]])
  })
})

describe('StatusDialog and MiniatureDialog', () => {
  it('offers every status', async () => {
    const { wrapper } = mountWithPlugins(StatusDialog, {
      props: { visible: true, count: 2 },
      global,
    })

    expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('Status for 2 miniatures')
    await wrapper.get('[data-test="status-done"]').trigger('click')
    expect(wrapper.emitted('pick')).toEqual([['done']])
  })

  it("shows the miniature's notes and photos as a timeline by stage, and adds notes", async () => {
    const sergeant = { ...miniature(1, 'primed', 'Sergeant') }
    vi.mocked(api.getMiniature).mockResolvedValue({
      ...sergeant,
      photos: [notePhoto(8, 'assembled'), notePhoto(9, 'primed'), notePhoto(10, null)],
      history: [],
    })
    vi.mocked(notesApi.listNotes).mockResolvedValue(
      page([
        note(1, { photos: [notePhoto(8, 'assembled')] }),
        note(2, { stage: null, body: 'Loose' }),
      ]),
    )
    const { wrapper } = mountWithPlugins(MiniatureDialog, {
      props: { visible: false, miniature: sergeant, schemes: [] },
      global,
    })
    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(notesApi.listNotes).toHaveBeenCalledWith({
      subject_type: 'miniature',
      subject_id: 1,
      per_page: 100,
    })
    const stages = wrapper.findAll('[data-test^="stage-"]')
    expect(stages.map((s) => s.attributes('data-test'))).toEqual([
      'stage-assembled',
      'stage-primed',
      'stage-none',
    ])
    expect(stages[0]!.findAll('img').map((img) => img.attributes('src'))).toEqual(['/t8.jpg']) // once
    expect(stages[1]!.get('img').attributes('src')).toBe('/t9.jpg')
    expect(stages[2]!.text()).toContain('Loose')
    expect(stages[0]!.find('.status-badge').exists()).toBe(false) // the heading says the stage
    expect(stages[2]!.get('img').attributes('src')).toBe('/t10.jpg')

    await wrapper.get('[data-test="miniature-add-note"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props()).toMatchObject({
      note: null,
      subject: { type: 'miniature', id: 1 },
      defaultStage: 'primed',
      placeLabel: 'Sergeant',
    })
    await stages[0]!.get('[data-test="note-edit"]').trigger('click')
    expect(wrapper.getComponent({ name: 'NoteEditor' }).props('note')).toMatchObject({ id: 1 })

    vi.mocked(api.getMiniature).mockRejectedValue(new Error('down'))
    vi.mocked(notesApi.listNotes).mockRejectedValue(new Error('down'))
    editor.vm.$emit('saved', note(1))
    await flushPromises()
    expect(wrapper.text()).not.toContain('Loose') // notes gone, photos kept
  })

  it('renames, picks an own scheme, shows the history and removes in-box miniatures', async () => {
    vi.mocked(api.getMiniature)
      .mockResolvedValueOnce({
        ...miniature(3),
        history: [{ from_status: null, to_status: 'primed', changed_at: '2026-11-01T10:00:00Z' }],
      })
      .mockRejectedValueOnce(new Error('down'))
    const schemes = [
      {
        id: 4,
        name: 'Sergeant variant',
        version_number: 1,
        catalog_item: { id: 9, name: 'Pikeman' },
      },
    ]
    const { wrapper } = mountWithPlugins(MiniatureDialog, {
      props: { visible: false, miniature: miniature(3), schemes },
      global,
    })

    await wrapper.setProps({ visible: true })
    await flushPromises()
    expect(wrapper.get('[data-test="history"]').text()).toContain('— → Primed')
    // Using the kit's scheme shows "Same as the kit", and saves as no own scheme.
    expect(wrapper.getComponent({ name: 'Select' }).props('modelValue')).toBe(0)
    await wrapper.get('[data-test="miniature-form"]').trigger('submit')
    expect(wrapper.emitted('save')!.at(-1)).toEqual([{ name: '#3', scheme_id: null }])
    await wrapper.get('#miniature-name').setValue(' Champion ')
    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 4)
    await flushPromises()
    await wrapper.get('[data-test="miniature-form"]').trigger('submit')
    expect(wrapper.emitted('save')!.at(-1)).toEqual([{ name: 'Champion', scheme_id: 4 }])

    await wrapper.get('[data-test="remove-miniature"]').trigger('click')
    expect(wrapper.emitted('remove')).toHaveLength(1)

    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true, miniature: miniature(1, 'done') })
    await flushPromises()
    expect(wrapper.find('[data-test="history"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="remove-miniature"]').exists()).toBe(false)
  })
})

describe('PaintPicker', () => {
  it('searches paints and marks owned ones', async () => {
    vi.mocked(paintsApi.listPaints).mockResolvedValue({
      data: [PAINT],
      meta: { page: 1, per_page: 25, total: 1, next: null },
    })
    const { wrapper } = mountWithPlugins(PaintPicker, { props: { inputId: 'p' } })
    const autocomplete = wrapper.getComponent({ name: 'AutoComplete' })

    autocomplete.vm.$emit('complete', { query: ' bone ' })
    await flushPromises()
    expect(paintsApi.listPaints).toHaveBeenCalledWith({ q: 'bone' })
    expect(autocomplete.props('suggestions')).toEqual([PAINT])

    autocomplete.vm.$emit('option-select', { value: PAINT })
    expect(wrapper.emitted('select')).toEqual([[PAINT]])
  })
})

describe('useWakeLock', () => {
  it('keeps the screen awake while mounted, asking again when the page comes back', async () => {
    const release = vi.fn<() => Promise<void>>().mockResolvedValue()
    const request = vi
      .fn<(type: string) => Promise<{ release: typeof release }>>()
      .mockResolvedValue({ release })
    vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } })
    const Host = defineComponent({ setup: () => (useWakeLock(), () => h('div')) })

    const { wrapper } = mountWithPlugins(Host)
    await flushPromises()
    expect(request).toHaveBeenCalledWith('screen')

    document.dispatchEvent(new Event('visibilitychange'))
    await flushPromises()
    expect(request).toHaveBeenCalledTimes(2)

    wrapper.unmount()
    expect(release).toHaveBeenCalled()
  })

  it('does nothing where Wake Lock is missing or refused', async () => {
    const Host = defineComponent({ setup: () => (useWakeLock(), () => h('div')) })
    vi.stubGlobal('navigator', {
      ...navigator,
      wakeLock: { request: vi.fn<() => Promise<never>>().mockRejectedValue(new Error('no')) },
    })

    const { wrapper } = mountWithPlugins(Host)
    await flushPromises()
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    expect(() => wrapper.unmount()).not.toThrow()
  })
})
