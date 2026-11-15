import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ApiError } from '@/api/client'
import * as notesApi from '@/api/notes'
import * as api from '@/api/workbench'
import type { MiniatureDetail } from '@/api/workbench'
import MiniatureView from '@/views/workbench/MiniatureView.vue'
import { type ConfirmOptions, DialogStub, makeRouter, mountWithPlugins } from '@/test/helpers'
import { earliestStage, miniatureTitle } from '@/utils/stages'
import { KIT, miniature, note, notePhoto, page } from './fixtures'

vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  getMiniature: vi.fn<(...args: unknown[]) => unknown>(),
  setMiniatureStatus: vi.fn<(...args: unknown[]) => unknown>(),
  updateMiniature: vi.fn<(...args: unknown[]) => unknown>(),
  removeMiniature: vi.fn<(...args: unknown[]) => unknown>(),
  getPaintingView: vi.fn<(...args: unknown[]) => unknown>(),
}))
vi.mock('@/api/notes', async (original) => ({
  ...(await original<typeof import('@/api/notes')>()),
  listNotes: vi.fn<(...args: unknown[]) => unknown>(),
}))
const toastAdd = vi.fn<(message: { severity: string; summary: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))
const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }

const detail = (overrides: Partial<MiniatureDetail> = {}): MiniatureDetail => ({
  ...miniature(2, 'primed', '#1'),
  photos: [notePhoto(9, 'primed')],
  history: [{ from_status: 'in_box', to_status: 'primed', changed_at: '2026-11-15T10:00:00Z' }],
  kit: { id: 20, name: 'Eldar dragon riders', scheme: { id: 3, name: 'Exodite colours' } },
  project: { id: 30, name: 'Exodite box' },
  available_schemes: [
    { id: 3, name: 'Exodite colours', version_number: 1, catalog_item: { id: 9, name: 'Rider' } },
    { id: 4, name: 'Champion', version_number: 1, catalog_item: { id: 9, name: 'Rider' } },
  ],
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getMiniature).mockResolvedValue(detail())
  vi.mocked(notesApi.listNotes).mockResolvedValue(page([note(1, { photos: [notePhoto(8)] })]))
})

async function mountPage() {
  const mounted = mountWithPlugins(MiniatureView, { props: { kitId: '20', id: '2' }, global })
  await flushPromises()
  return mounted
}

describe('MiniatureView', () => {
  it('shows Project › Kit › Miniature, its stage, history, and only its notes and photos', async () => {
    const { wrapper } = await mountPage()

    expect(wrapper.get('h1').text()).toBe('Eldar dragon riders #1')
    const links = wrapper.findAll('nav[aria-label="Where you are"] a')
    expect(links.map((a) => [a.text(), a.attributes('href')])).toEqual([
      ['Exodite box', '/workbench/projects/30'],
      ['Eldar dragon riders', '/workbench/kits/20'],
    ])
    expect(wrapper.get('[data-test="stage-button"]').text()).toBe('Primed')
    expect(wrapper.get('[data-test="history"]').text()).toContain('In the box → Primed')
    expect(notesApi.listNotes).toHaveBeenCalledWith({
      subject_type: 'miniature',
      subject_id: 2,
      per_page: 100,
    })
    const timeline = wrapper.get('[data-test="miniature-timeline"]')
    expect(timeline.text()).toContain('Head 45')
    expect(timeline.get('[data-test="stage-primed"] img').attributes('src')).toBe('/t9.jpg')
    expect(wrapper.find('[data-test="remove-miniature"]').exists()).toBe(false) // not in the box
  })

  it('changes the stage of this one miniature', async () => {
    vi.mocked(api.setMiniatureStatus)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountPage()

    const items = wrapper.getComponent({ name: 'Menu' }).props('model') as {
      key: string
      current: boolean
      command: () => Promise<void>
    }[]
    expect(items.filter((item) => item.current).map((item) => item.key)).toEqual(['primed'])
    await items[3]!.command() // already primed? no: wip
    expect(api.setMiniatureStatus).toHaveBeenCalledWith([2], 'wip')
    expect(toastAdd).toHaveBeenLastCalledWith(
      expect.objectContaining({ summary: 'Marked as Work in progress' }),
    )
    await items[2]!.command() // primed: unchanged, nothing sent
    expect(api.setMiniatureStatus).toHaveBeenCalledTimes(1)
    await items[4]!.command()
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('renames and picks its own scheme or the kit one', async () => {
    vi.mocked(api.updateMiniature)
      .mockResolvedValueOnce({} as never)
      .mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountPage()

    const scheme = wrapper.getComponent({ name: 'Select' })
    expect(scheme.props('modelValue')).toBe(0)
    expect((scheme.props('options') as { name: string }[])[0]!.name).toBe(
      'Same as the kit (Exodite colours)',
    )
    await wrapper.get('#miniature-name').setValue(' Champion ')
    scheme.vm.$emit('update:modelValue', 4)
    await wrapper.get('[data-test="miniature-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateMiniature).toHaveBeenCalledWith(2, { name: 'Champion', scheme_id: 4 })

    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 0)
    await wrapper.get('[data-test="miniature-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateMiniature).toHaveBeenLastCalledWith(2, { name: '#1', scheme_id: null })
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('adds a photo/note on the miniature with its stage, and edits one', async () => {
    const { wrapper } = await mountPage()

    await wrapper.get('[data-test="miniature-add-note"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props()).toMatchObject({
      note: null,
      subject: { type: 'miniature', id: 2 },
      defaultStage: 'primed',
      placeLabel: 'Eldar dragon riders #1',
    })
    await wrapper.get('[data-test="note-edit"]').trigger('click')
    expect(wrapper.getComponent({ name: 'NoteEditor' }).props('note')).toMatchObject({ id: 1 })

    vi.mocked(notesApi.listNotes).mockRejectedValue(new Error('down'))
    editor.vm.$emit('saved', note(1))
    await flushPromises()
    expect(api.getMiniature).toHaveBeenCalledTimes(2)
    expect(wrapper.get('[data-test="miniature-timeline"]').text()).not.toContain('Head 45')
    editor.vm.$emit('deleted', 1)
  })

  it('removes a miniature still in the box, back to its kit, or to the project when the kit went too', async () => {
    vi.mocked(api.getMiniature).mockResolvedValue(detail({ status: 'in_box', name: 'Champion' }))
    vi.mocked(api.removeMiniature).mockResolvedValue()
    vi.mocked(api.getPaintingView)
      .mockResolvedValueOnce(structuredClone(KIT))
      .mockRejectedValueOnce(new ApiError(404, 'not_found', ''))
    const router = makeRouter()
    await router.push('/workbench/kits/20/miniatures/2')
    const { wrapper } = mountWithPlugins(MiniatureView, {
      props: { kitId: '20', id: '2' },
      global,
      router,
    })
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Champion')

    await wrapper.get('[data-test="remove-miniature"]').trigger('click')
    expect(confirmRequire.mock.calls.at(-1)![0].message).toContain('Remove Champion?')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/workbench/kits/20'))

    await router.push('/workbench/kits/20/miniatures/2')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/30'),
    )

    vi.mocked(api.removeMiniature).mockRejectedValue(new Error('down'))
    await confirmRequire.mock.calls.at(-1)![0].accept()
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error' }))
  })

  it('says when the miniature cannot be loaded', async () => {
    vi.mocked(api.getMiniature).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper } = await mountPage()
    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('stage helpers', () => {
  it('finds the earliest stage, and names a "#n" miniature after its kit', () => {
    expect(earliestStage(['done', 'primed', 'done'])).toBe('primed')
    expect(earliestStage(['done', 'in_box'])).toBe('in_box')
    expect(earliestStage([])).toBeNull()
    expect(miniatureTitle('#3', 'Eldar dragon riders')).toBe('Eldar dragon riders #3')
    expect(miniatureTitle('Champion', 'Eldar dragon riders')).toBe('Champion')
  })
})
