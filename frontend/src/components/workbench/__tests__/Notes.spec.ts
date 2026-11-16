import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import * as collectionApi from '@/api/collection'
import { ApiError } from '@/api/client'
import * as api from '@/api/notes'
import { notePlaceParts, notePlaceRoute } from '@/api/notes'
import NoteEditor from '@/components/workbench/NoteEditor.vue'
import NoteList from '@/components/workbench/NoteList.vue'
import { type ConfirmOptions, DialogStub, mountWithPlugins } from '@/test/helpers'
import { PAINT } from '@/views/paints/__tests__/fixtures'
import { note, notePhoto } from '@/views/workbench/__tests__/fixtures'

vi.mock('@/api/notes', async (original) => ({
  ...(await original<typeof import('@/api/notes')>()),
  createNote: vi.fn<(...args: unknown[]) => unknown>(),
  updateNote: vi.fn<(...args: unknown[]) => unknown>(),
  deleteNote: vi.fn<(...args: unknown[]) => unknown>(),
}))
vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  uploadPhoto: vi.fn<(...args: unknown[]) => unknown>(),
}))
const toastAdd = vi.fn<(message: { severity: string; summary: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))
const confirmRequire = vi.fn<(options: ConfirmOptions) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }

beforeEach(() => vi.clearAllMocks())

async function openEditor(props: Record<string, unknown>) {
  const mounted = mountWithPlugins(NoteEditor, { props: { visible: false, ...props }, global })
  await mounted.wrapper.setProps({ visible: true })
  return mounted
}

const save = async (wrapper: VueWrapper) => {
  await wrapper.get('[data-test="note-editor"]').trigger('submit')
  await flushPromises()
}

describe('NoteEditor', () => {
  it('writes a note on a miniature: text, its stage, paints and a photo uploaded to it', async () => {
    vi.mocked(collectionApi.uploadPhoto).mockResolvedValue(notePhoto(8, 'assembled'))
    vi.mocked(api.createNote).mockResolvedValue(note(5))
    const { wrapper } = await openEditor({
      subject: { type: 'miniature', id: 1 },
      defaultStage: 'assembled',
      placeLabel: 'Sergeant · Pikeman',
    })

    expect(wrapper.get('[data-test="note-place"]').text()).toBe('For Sergeant · Pikeman')
    expect(wrapper.get('[data-test="note-save"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Write something or add a photo.')

    await wrapper.get('#note-body').setValue('  Head 45 ')
    wrapper.getComponent({ name: 'PaintPicker' }).vm.$emit('select', PAINT)
    wrapper.getComponent({ name: 'PaintPicker' }).vm.$emit('select', PAINT) // once only
    const file = new File(['x'], 'bits.jpg')
    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    await flushPromises()
    expect(collectionApi.uploadPhoto).toHaveBeenCalledWith('Miniature', 1, file, 'assembled')
    expect(wrapper.findAll('[data-test="note-paints"] li')).toHaveLength(1)

    await save(wrapper)
    expect(api.createNote).toHaveBeenCalledWith(
      { type: 'miniature', id: 1 },
      { body: 'Head 45', stage: 'assembled', paint_ids: [1], photo_ids: [8] },
    )
    expect(wrapper.emitted('saved')).toEqual([[note(5)]])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('saves a photo-only note on a kit, and a note on any kind of record', async () => {
    vi.mocked(collectionApi.uploadPhoto).mockResolvedValue(notePhoto(9))
    vi.mocked(api.createNote).mockResolvedValue(note(6))
    for (const [type, photoSubject] of [
      ['kit', 'ProjectItem'],
      ['project', 'Project'],
      ['scheme_part', 'SchemePart'],
    ] as const) {
      const { wrapper } = await openEditor({ subject: { type, id: 3 } })
      wrapper
        .getComponent({ name: 'PhotoUploadButton' })
        .vm.$emit('selected', new File(['x'], 'a.jpg'))
      await flushPromises()
      expect(collectionApi.uploadPhoto).toHaveBeenLastCalledWith(
        photoSubject,
        3,
        expect.any(File),
        null,
      )
      await save(wrapper)
      expect(api.createNote).toHaveBeenLastCalledWith(
        { type, id: 3 },
        { body: null, stage: null, paint_ids: [], photo_ids: [9] },
      )
    }
  })

  it('edits a note: removes a paint and a photo, changes the stage', async () => {
    const existing = note(5, {
      paints: [
        { id: 1, name: 'Bone White', hex: null, brand: 'Acme', range: null, owned_quantity: 0 },
      ],
      photos: [notePhoto(8)],
    })
    vi.mocked(api.updateNote).mockResolvedValue(existing)
    const { wrapper } = await openEditor({ note: existing })

    expect(wrapper.find('[data-test="note-place"]').exists()).toBe(false)
    expect((wrapper.get('#note-body').element as HTMLTextAreaElement).value).toBe(existing.body)
    await wrapper.get('[data-test="note-paints"] button').trigger('click')
    await wrapper.get('[data-test="note-photos"] button').trigger('click')
    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 'wip')
    await save(wrapper)

    expect(api.updateNote).toHaveBeenCalledWith(5, {
      body: existing.body,
      stage: 'wip',
      paint_ids: [],
      photo_ids: [],
    })
  })

  it('archives, reopens, deletes after confirming, and turns into a recipe', async () => {
    const withPaint = note(5, {
      paints: [
        { id: 1, name: 'Bone White', hex: null, brand: 'Acme', range: null, owned_quantity: 0 },
      ],
    })
    vi.mocked(api.updateNote).mockResolvedValue(withPaint)
    vi.mocked(api.deleteNote).mockResolvedValue()
    const { wrapper, router } = await openEditor({ note: withPaint })

    await wrapper.get('[data-test="note-archive"]').trigger('click')
    await flushPromises()
    expect(api.updateNote).toHaveBeenLastCalledWith(5, { status: 'archived' })
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Note archived' }))

    const reopen = async (props: Record<string, unknown>) => {
      await wrapper.setProps({ ...props, visible: false })
      await wrapper.setProps({ visible: true })
    }
    await reopen({ note: { ...withPaint, status: 'archived' } })
    expect(wrapper.find('[data-test="note-to-recipe"]').exists()).toBe(false)
    await wrapper.get('[data-test="note-archive"]').trigger('click')
    await flushPromises()
    expect(api.updateNote).toHaveBeenLastCalledWith(5, { status: 'open' })

    await reopen({ note: withPaint })
    await wrapper.get('[data-test="note-delete"]').trigger('click')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(api.deleteNote).toHaveBeenCalledWith(5)
    expect(wrapper.emitted('deleted')).toEqual([[5]])

    await reopen({ note: withPaint })
    await wrapper.get('[data-test="note-to-recipe"]').trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/recipes/new?note=5'),
    )
  })

  it('reports failures and keeps the dialog open', async () => {
    vi.mocked(collectionApi.uploadPhoto).mockRejectedValue(new ApiError(422, 'invalid_file', ''))
    vi.mocked(api.createNote).mockRejectedValue(new ApiError(0, 'network_error', ''))
    vi.mocked(api.updateNote).mockRejectedValue(new ApiError(0, 'network_error', ''))
    vi.mocked(api.deleteNote).mockRejectedValue(new ApiError(0, 'network_error', ''))
    const { wrapper } = await openEditor({ subject: { type: 'kit', id: 3 } })

    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'a.txt'))
    await wrapper.get('#note-body').setValue('Try')
    await save(wrapper)
    expect(toastAdd).toHaveBeenCalledTimes(2)
    expect(wrapper.emitted('saved')).toBeUndefined()

    const edit = (await openEditor({ note: note(5) })).wrapper
    await edit.get('[data-test="note-archive"]').trigger('click')
    await edit.get('[data-test="note-delete"]').trigger('click')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await flushPromises()
    expect(edit.emitted('saved')).toBeUndefined()
    expect(edit.emitted('deleted')).toBeUndefined()
    expect(toastAdd).toHaveBeenCalledTimes(4)
  })

  it('does nothing without a record to write on', async () => {
    const { wrapper } = await openEditor({})
    await wrapper.get('#note-body').setValue('x')
    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'a.jpg'))
    await save(wrapper)
    expect(api.createNote).not.toHaveBeenCalled()
    expect(collectionApi.uploadPhoto).not.toHaveBeenCalled()
  })
})

describe('NoteList', () => {
  it('shows stage, status, place, text, paints and photos, and asks to edit', async () => {
    const notes = [
      note(1, {
        paints: [
          { id: 1, name: 'Agrax', hex: '#333', brand: 'Acme', range: null, owned_quantity: 1 },
        ],
        photos: [notePhoto(8)],
      }),
      note(2, {
        stage: null,
        status: 'archived',
        body: null,
        photos: [notePhoto(9), notePhoto(10), notePhoto(11)],
      }),
    ]
    const { wrapper } = mountWithPlugins(NoteList, { props: { notes, showPlace: true } })

    const first = wrapper.get('[data-test="note-1"]')
    expect(first.text()).toContain('Assembled')
    expect(first.get('[data-test="note-place-link"]').text()).toBe(
      'Sergeant · Pikeman · Brass Legion',
    )
    expect(first.get('[data-test="note-place-link"]').attributes('href')).toBe(
      '/workbench/kits/20/miniatures/1',
    )
    expect(first.text()).toContain('Head 45, plasma pistol and power fist')
    expect(first.text()).toContain('Agrax')
    expect(first.get('img').attributes('src')).toBe('/m8.jpg') // the first photo leads the tile
    expect(first.find('[data-test="note-more-photos"]').exists()).toBe(false)
    const second = wrapper.get('[data-test="note-2"]')
    expect(second.classes()).toContain('note-list__note--archived')
    expect(second.text()).toContain('Archived')
    expect(second.get('[data-test="note-more-photos"]').text()).toBe('+2')

    await second.get('[data-test="note-edit"]').trigger('click')
    expect(wrapper.emitted('edit')).toEqual([[notes[1]]])

    const plain = mountWithPlugins(NoteList, { props: { notes } }).wrapper
    expect(plain.find('[data-test="note-place-link"]').exists()).toBe(false)
  })

  it('says where a note belongs and which screen opens it', () => {
    const place = note(1).place
    expect(notePlaceRoute(note(1, { place: { ...place, miniature: null } }))).toEqual({
      name: 'kit',
      params: { id: 20 },
    })
    const onProject = { ...place, kit: null, miniature: null }
    expect(notePlaceParts(onProject)).toEqual(['Brass Legion'])
    expect(notePlaceRoute(note(1, { place: onProject }))).toEqual({
      name: 'project',
      params: { id: 30 },
    })
    const onPart = {
      army: null,
      project: null,
      kit: null,
      miniature: null,
      scheme_part: { id: 4, name: 'Armour', scheme_id: 9, scheme_name: 'Third Cohort' },
    }
    expect(notePlaceParts(onPart)).toEqual(['Armour', 'Third Cohort'])
    expect(notePlaceRoute(note(1, { place: onPart }))).toEqual({
      name: 'scheme',
      params: { id: 9 },
      query: { part: 4 },
    })
  })
})
