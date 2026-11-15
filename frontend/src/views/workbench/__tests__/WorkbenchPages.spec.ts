import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import * as client from '@/api/client'
import { ApiError } from '@/api/client'
import * as collectionApi from '@/api/collection'
import * as notesApi from '@/api/notes'
import * as api from '@/api/workbench'
import PaintingView from '@/views/workbench/PaintingView.vue'
import ProjectView from '@/views/workbench/ProjectView.vue'
import RecipeEditorView from '@/views/workbench/RecipeEditorView.vue'
import SchemeEditorView from '@/views/workbench/SchemeEditorView.vue'
import {
  type ConfirmOptions,
  DialogStub,
  emitFrom,
  makeRouter,
  mountWithPlugins,
} from '@/test/helpers'
import { PAINT } from '@/views/paints/__tests__/fixtures'
import { KIT, PROJECT, RECIPE, SCHEME, miniature, note, page } from './fixtures'

vi.mock('@/api/workbench', async (original) => {
  const actual = await original<typeof import('@/api/workbench')>()
  const mocked = Object.fromEntries(
    Object.entries(actual).map(([key, value]) => [
      key,
      typeof value === 'function' ? vi.fn<(...args: unknown[]) => unknown>() : value,
    ]),
  )
  return mocked
})
vi.mock('@/api/collection', async (original) => ({
  ...(await original<typeof import('@/api/collection')>()),
  uploadPhoto: vi.fn<(...args: unknown[]) => unknown>(),
  listCatalogItems: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('@/api/notes', async (original) => ({
  ...(await original<typeof import('@/api/notes')>()),
  listNotes: vi.fn<(...args: unknown[]) => unknown>(),
  getNote: vi.fn<(...args: unknown[]) => unknown>(),
  updateNote: vi.fn<(...args: unknown[]) => unknown>(),
}))

const confirmRequire = vi.fn<(options: ConfirmOptions & { reject?: () => unknown }) => void>()
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: confirmRequire }) }))

const global = { stubs: { Dialog: DialogStub } }
const lastConfirm = () => confirmRequire.mock.calls.at(-1)![0]

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.getProject).mockResolvedValue(structuredClone(PROJECT))
  vi.mocked(api.getPaintingView).mockResolvedValue(structuredClone(KIT))
  vi.mocked(api.schemeMissingPaints).mockResolvedValue([PAINT])
  vi.mocked(api.getScheme).mockResolvedValue(structuredClone(SCHEME))
  vi.mocked(api.getRecipe).mockResolvedValue(structuredClone(RECIPE))
  vi.mocked(notesApi.listNotes).mockResolvedValue(page([]))
})

describe('ProjectView', () => {
  it('shows progress, the discreet start date, kits with status summaries, and photos', async () => {
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    expect(wrapper.get('[data-test="progress"]').text()).toBe('1 / 4 done')
    expect(wrapper.get('[data-test="date-line"]').text()).toBe('Started Oct 1, 2026')
    const kits = wrapper.findAll('[data-test="kits"] > li')
    expect(kits[0]!.text()).toContain('×3 · 1 in the box, 1 primed, 1 done')
    expect(kits[1]!.text()).toContain('×1 · all done')
  })

  it("lists each kit's miniatures; each one opens its own page", async () => {
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    const pikemen = wrapper.findAll('[data-test="kits"] > li')[0]!
    expect(pikemen.get('a').attributes('href')).toBe('/workbench/kits/20')
    const minis = pikemen.findAll('[data-test^="miniature-"]')
    expect(minis.map((m) => m.text())).toEqual(['SergeantDone', '#2Primed', '#3In the box'])
    expect(minis[0]!.get('img').attributes('src')).toBe('/sergeant.jpg')
    expect(minis[1]!.find('img').exists()).toBe(false)
    expect(minis[1]!.attributes('href')).toBe('/workbench/kits/20/miniatures/102')
  })

  it('changes the cover: a suggested photo, a new one, or back to automatic', async () => {
    vi.mocked(api.getCoverOptions).mockResolvedValue([])
    vi.mocked(api.updateProject)
      .mockResolvedValueOnce({ ...PROJECT, cover_photo_id: 4, cover_url: '/t4.jpg' })
      .mockResolvedValueOnce({ ...PROJECT, cover_photo_id: 77, cover_url: '/t77.jpg' })
      .mockRejectedValueOnce(new Error('down'))
    vi.mocked(collectionApi.uploadPhoto).mockResolvedValue({ id: 77 } as never)
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    await wrapper.get('[data-test="change-cover"]').trigger('click')
    await flushPromises()
    const dialog = () => wrapper.getComponent({ name: 'CoverDialog' })
    expect(dialog().props('visible')).toBe(true)
    dialog().vm.$emit('choose', 4)
    await flushPromises()
    expect(api.updateProject).toHaveBeenLastCalledWith(30, { cover_photo_id: 4 })
    expect(wrapper.get('[data-test="change-cover"] img').attributes('src')).toBe('/t4.jpg')
    expect(dialog().props('visible')).toBe(false)

    const file = new File(['x'], 'cover.jpg')
    dialog().vm.$emit('upload', file)
    await flushPromises()
    expect(collectionApi.uploadPhoto).toHaveBeenLastCalledWith('Project', 30, file)
    expect(api.updateProject).toHaveBeenLastCalledWith(30, { cover_photo_id: 77 })

    await wrapper.get('[data-test="change-cover"]').trigger('click')
    dialog().vm.$emit('choose', null)
    await flushPromises()
    expect(api.updateProject).toHaveBeenLastCalledWith(30, { cover_photo_id: null })
    expect(dialog().props('visible')).toBe(true) // failed: still open to try again
  })

  it("lists the project's notes with where they belong, adds one, and links to all of them", async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue({
      data: [note(1)],
      meta: { page: 1, per_page: 25, total: 30, next: 2 },
    })
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    expect(notesApi.listNotes).toHaveBeenCalledWith({ project_id: 30 })
    const section = wrapper.get('[data-test="project-notes"]')
    expect(section.get('[data-test="note-place-link"]').text()).toBe(
      'Sergeant · Pikeman · Brass Legion',
    )
    expect(section.get('[data-test="all-notes"]').attributes('href')).toBe(
      '/workbench?view=notes&project=30',
    )

    await section.get('[data-test="project-add-note"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props()).toMatchObject({
      visible: true,
      note: null,
      subject: { type: 'project', id: 30 },
      defaultStage: 'in_box', // the earliest stage among the project's miniatures
    })
    editor.vm.$emit('saved', note(2))
    await flushPromises()
    expect(notesApi.listNotes).toHaveBeenCalledTimes(2)

    await section.get('[data-test="note-edit"]').trigger('click')
    expect(wrapper.getComponent({ name: 'NoteEditor' }).props('note')).toEqual(note(1))

    vi.mocked(notesApi.listNotes).mockRejectedValue(new Error('down'))
    wrapper.getComponent({ name: 'NoteEditor' }).vm.$emit('deleted', 1)
    await flushPromises()
    expect(wrapper.text()).toContain('No notes yet.')
  })

  it('changes the status right from the project screen', async () => {
    vi.mocked(api.getProject).mockResolvedValue({ ...PROJECT, status: 'planned' })
    vi.mocked(api.updateProject)
      .mockResolvedValueOnce({ ...PROJECT, status: 'started' })
      .mockRejectedValueOnce(new Error('down'))
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    const button = () => wrapper.get('[data-test="status-button"]')
    expect(button().text()).toBe('Planned')
    expect(button().attributes('aria-label')).toBe("Change the project's status (Planned)")
    const statusMenu = () => wrapper.findAllComponents({ name: 'Menu' })[1]!
    const items = statusMenu().props('model') as {
      key: string
      current: boolean
      command: () => Promise<void>
    }[]
    expect(items.map((item) => [item.key, item.current])).toEqual([
      ['planned', true],
      ['started', false],
      ['done', false],
    ])

    await items[0]!.command() // already planned: nothing to do
    expect(api.updateProject).not.toHaveBeenCalled()
    await items[1]!.command()
    await flushPromises()
    expect(api.updateProject).toHaveBeenCalledWith(30, { status: 'started' })
    expect(button().text()).toBe('Active')

    await (statusMenu().props('model') as typeof items)[2]!.command()
    await flushPromises()
    expect(button().text()).toBe('Active') // a failure leaves it as it was
  })

  it('says how long a finished project took', async () => {
    vi.mocked(api.getProject).mockResolvedValue({
      ...PROJECT,
      status: 'done',
      finished_at: '2026-10-24',
    })
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    expect(wrapper.get('[data-test="date-line"]').text()).toBe('Painted in 23 days')
  })

  it('adds kits, uploads a photo and sets the cover', async () => {
    vi.mocked(api.addKits).mockResolvedValue([])
    vi.mocked(collectionApi.uploadPhoto).mockResolvedValue({} as never)
    vi.mocked(api.updateProject).mockResolvedValue({ ...PROJECT, cover_photo_id: 6 })
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    await wrapper.get('[data-test="add-kit"]').trigger('click')
    wrapper.getComponent({ name: 'AddKitDialog' }).vm.$emit('submit', {
      catalog_item_id: 9,
      name: 'Pikeman',
      quantity: 2,
      mode: 'squad',
      scheme_id: null,
    })
    await flushPromises()
    expect(api.addKits).toHaveBeenCalledWith(
      30,
      expect.objectContaining({ quantity: 2, mode: 'squad' }),
    )

    const file = new File(['x'], 'p.jpg')
    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    await flushPromises()
    expect(collectionApi.uploadPhoto).toHaveBeenCalledWith('Project', 30, file)

    await wrapper.get('[data-test="set-cover"]').trigger('click')
    await flushPromises()
    expect(api.updateProject).toHaveBeenCalledWith(30, { cover_photo_id: 6 })
    expect(wrapper.get('[data-test="set-cover"]').attributes('aria-label')).toBe('Cover')
  })

  it('reports failures, edits and deletes after confirming', async () => {
    vi.mocked(api.addKits).mockRejectedValue(new Error('down'))
    vi.mocked(collectionApi.uploadPhoto).mockRejectedValue(new Error('down'))
    vi.mocked(api.updateProject).mockRejectedValue(new Error('down'))
    vi.mocked(api.deleteProject).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce()
    const { wrapper, router } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()

    wrapper.getComponent({ name: 'AddKitDialog' }).vm.$emit('submit', {
      catalog_item_id: 9,
      name: 'X',
      quantity: 1,
      mode: 'squad',
      scheme_id: null,
    })
    wrapper
      .getComponent({ name: 'PhotoUploadButton' })
      .vm.$emit('selected', new File(['x'], 'p.jpg'))
    await wrapper.get('[data-test="set-cover"]').trigger('click')
    await flushPromises()

    const actions = wrapper.findAllComponents({ name: 'Menu' })[0]!.props('model') as {
      label: string
      command: () => unknown
    }[]
    expect(actions.map((item) => item.label)).toEqual(['Edit project', 'Delete project'])
    await wrapper.get('[data-test="project-menu"]').trigger('click')
    actions[0]!.command()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('project-edit'))
    actions[1]!.command()
    await lastConfirm().accept()
    await lastConfirm().accept()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('workbench'))
  })

  it('shows load errors and projects without dates', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({
      ...PROJECT,
      started_at: null,
      miniatures_count: 0,
    })
    const undated = mountWithPlugins(ProjectView, { props: { id: '30' }, global }).wrapper
    await flushPromises()
    expect(undated.find('[data-test="date-line"]').exists()).toBe(false)

    vi.mocked(api.getProject).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper } = mountWithPlugins(ProjectView, { props: { id: '30' }, global })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('PaintingView', () => {
  async function mountKit() {
    const mounted = mountWithPlugins(PaintingView, { props: { id: '20' }, global })
    await flushPromises()
    return mounted
  }
  const select = async (wrapper: VueWrapper, id: number) => {
    if (!wrapper.find('[aria-pressed]').exists())
      await wrapper.get('[data-test="select-mode"]').trigger('click')
    await wrapper.get(`[data-test="miniature-${id}"]`).trigger('click')
  }

  it('shows breadcrumbs, the scheme, missing paints, miniatures and parts; a pin opens its part', async () => {
    const { wrapper } = await mountKit()

    expect(wrapper.get('h1').text()).toBe('Pikeman')
    const crumbs = wrapper.get('nav[aria-label="Where you are"]')
    expect(crumbs.get('a').text()).toBe('Brass Legion')
    expect(crumbs.get('a').attributes('href')).toBe('/workbench/projects/30')
    expect(wrapper.get('[data-test="missing"]').text()).toContain("1 paint you don't own")
    expect(wrapper.findAll('[data-test^="miniature-"]')).toHaveLength(3)
    expect(wrapper.text()).not.toContain('Highlight mix')

    wrapper.findAllComponents({ name: 'PinEditor' })[0]!.vm.$emit('select', 101)
    await flushPromises()
    expect(wrapper.text()).toContain('Highlight mix')
    wrapper.getComponent({ name: 'PartsTree' }).vm.$emit('toggle', 101)
    await flushPromises()
    expect(wrapper.text()).not.toContain('Highlight mix')
  })

  it("cards open their miniature's page; Select turns them into a selection", async () => {
    const { wrapper } = await mountKit()

    expect(wrapper.get('[data-test="miniature-2"]').attributes('href')).toBe(
      '/workbench/kits/20/miniatures/2',
    )
    await wrapper.get('[data-test="select-mode"]').trigger('click')
    const card = wrapper.get('[data-test="miniature-2"]')
    expect(card.element.tagName).toBe('BUTTON')
    await card.trigger('click')
    expect(wrapper.text()).toContain('1 selected')
    await wrapper.get('[data-test="select-mode"]').trigger('click') // Done: back to links
    expect(wrapper.get('[data-test="miniature-2"]').attributes('href')).toBeDefined()
  })

  it("Photo/Note writes on the kit (or the one selected miniature); chips show the kit's own notes", async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue(
      page([note(2, { place: { ...note(2).place, miniature: null }, body: null, photos: [] })]),
    )
    const { wrapper } = await mountKit()

    expect(notesApi.listNotes).toHaveBeenCalledWith({
      subject_type: 'kit',
      subject_id: 20,
      status: 'open',
    })
    expect(wrapper.findAll('[data-test^="note-chip-"]').map((c) => c.text())).toEqual(['0 photos'])

    const editor = () => wrapper.getComponent({ name: 'NoteEditor' })
    expect(wrapper.get('[data-test="open-note"]').text()).toBe('Photo/Note')
    await wrapper.get('[data-test="open-note"]').trigger('click')
    expect(editor().props()).toMatchObject({
      note: null,
      subject: { type: 'kit', id: 20 },
      defaultStage: 'in_box', // the earliest stage among its miniatures
      placeLabel: 'Pikeman',
    })

    await select(wrapper, 2)
    await wrapper.get('[data-test="open-note"]').trigger('click')
    expect(editor().props()).toMatchObject({
      subject: { type: 'miniature', id: 2 },
      defaultStage: 'primed',
      placeLabel: 'Pikeman #2',
    })

    await wrapper.get('[data-test="note-chip-2"]').trigger('click')
    expect(editor().props('note')).toMatchObject({ id: 2 })
    editor().vm.$emit('saved', note(2))
    editor().vm.$emit('deleted', 2)
    await flushPromises()
    expect(api.getPaintingView).toHaveBeenCalledTimes(2)
  })

  it('a long note shows shortened, and a failed notes load shows no chips', async () => {
    vi.mocked(notesApi.listNotes)
      .mockResolvedValueOnce(page([note(1, { body: 'x'.repeat(60) })]))
      .mockRejectedValueOnce(new Error('down'))
    const { wrapper } = await mountKit()
    expect(wrapper.get('[data-test="note-chip-1"]').text()).toBe(`${'x'.repeat(40)}…`)

    wrapper.getComponent({ name: 'NoteEditor' }).vm.$emit('deleted', 1)
    await flushPromises()
    expect(wrapper.find('[data-test="note-chips"]').exists()).toBe(false)
  })

  it('changes the status of the selection, or of all miniatures when none is selected', async () => {
    vi.mocked(api.setMiniatureStatus).mockResolvedValue([])
    const { wrapper } = await mountKit()

    await select(wrapper, 2)
    await wrapper.get('[data-test="open-status"]').trigger('click')
    await wrapper.get('[data-test="status-wip"]').trigger('click')
    await flushPromises()
    expect(api.setMiniatureStatus).toHaveBeenLastCalledWith([2], 'wip')
    expect(wrapper.find('[aria-pressed]').exists()).toBe(false) // back to links

    await wrapper.get('[data-test="open-status"]').trigger('click')
    await wrapper.get('[data-test="status-done"]').trigger('click')
    await flushPromises()
    expect(api.setMiniatureStatus).toHaveBeenLastCalledWith([1, 2, 3], 'done')

    await wrapper.get('[data-test="select-mode"]').trigger('click')
    await wrapper.get('[data-test="select-all"]').trigger('click')
    expect(wrapper.text()).toContain('3 selected')
    await wrapper.get('[data-test="select-all"]').trigger('click')
    expect(wrapper.text()).toContain('0 selected')
  })

  it('acts on the selection: a note on one, the stage of several, removing some still in the box', async () => {
    vi.mocked(api.removeMiniature).mockResolvedValue()
    vi.mocked(api.getPaintingView).mockResolvedValue({
      ...structuredClone(KIT),
      miniatures: [miniature(1, 'done', 'Sergeant'), miniature(2), miniature(3)],
    })
    const { wrapper } = await mountKit()
    const button = (test: string) => wrapper.get(`[data-test="${test}"]`)

    await wrapper.get('[data-test="select-mode"]').trigger('click')
    expect(button('open-status').attributes('disabled')).toBeDefined() // nothing selected yet
    expect(button('remove-selected').attributes('disabled')).toBeDefined()

    await button('miniature-2').trigger('click')
    expect(button('open-note').attributes('disabled')).toBeUndefined()
    expect(button('open-status').text()).toBe('Stage (1)')
    expect(button('remove-selected').attributes('disabled')).toBeUndefined()

    await button('miniature-1').trigger('click') // done: can't be removed; two: no note
    expect(button('open-note').attributes('disabled')).toBeDefined()
    expect(button('remove-selected').attributes('disabled')).toBeDefined()
    await button('miniature-1').trigger('click')

    await button('miniature-3').trigger('click')
    await button('remove-selected').trigger('click')
    expect(lastConfirm().message).toBe('Remove 2 miniatures from the kit?')
    await lastConfirm().accept()
    await flushPromises()
    expect(api.removeMiniature).toHaveBeenCalledWith(2)
    expect(api.removeMiniature).toHaveBeenCalledWith(3)
    expect(wrapper.find('[data-test="remove-selected"]').exists()).toBe(false) // back to links

    await wrapper.get('[data-test="select-mode"]').trigger('click')
    await wrapper.get('[data-test="select-all"]').trigger('click') // every miniature: no
    expect(button('remove-selected').attributes('disabled')).toBeDefined()
  })

  it('adds missing paints to the wishlist, saying what really happened', async () => {
    vi.mocked(api.addPaintsToWishlist)
      .mockResolvedValueOnce({ added: 1, already_on_wishlist: 0 })
      .mockResolvedValueOnce({ added: 0, already_on_wishlist: 1 })
    const { wrapper } = await mountKit()

    await wrapper.get('[data-test="add-missing"]').trigger('click')
    await flushPromises()
    await wrapper.get('[data-test="add-missing"]').trigger('click')
    await flushPromises()

    expect(api.addPaintsToWishlist).toHaveBeenCalledWith([1])
    expect(api.addPaintsToWishlist).toHaveBeenCalledTimes(2)
  })

  it('switches scheme and uses the menu', async () => {
    vi.mocked(api.setKitScheme).mockResolvedValue({} as never)
    vi.mocked(api.addMiniatures).mockResolvedValue({} as never)
    vi.mocked(api.getPaintingView).mockResolvedValue({ ...structuredClone(KIT), removable: true })
    vi.mocked(api.removeKit).mockResolvedValue()
    const { wrapper, router } = await mountKit()

    emitFrom(wrapper, '[data-test="scheme-select"]', 'update:modelValue', 3)
    await flushPromises()
    expect(api.setKitScheme).toHaveBeenCalledWith(20, 3)

    const items = wrapper.getComponent({ name: 'Menu' }).props('model') as {
      label: string
      command: () => void
    }[]
    expect(items.map((item) => item.label)).toEqual([
      'Edit kit',
      'Edit scheme',
      'Add miniatures',
      'Remove from project',
    ])
    items[2]!.command()
    await flushPromises()
    expect(api.addMiniatures).toHaveBeenCalledWith(20, 1)
    items[3]!.command()
    await lastConfirm().accept()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/30'),
    )
    items[1]!.command()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/schemes/3?kit=20'),
    )
    await wrapper.get('[data-test="kit-menu"]').trigger('click')
  })

  it('Edit kit gives the kit its own name, or goes back to the model name', async () => {
    vi.mocked(api.renameKit).mockResolvedValue({} as never)
    vi.mocked(api.getPaintingView).mockResolvedValue({
      ...structuredClone(KIT),
      name: 'Command group',
      own_name: 'Command group',
    })
    const { wrapper } = await mountKit()

    expect(wrapper.get('h1').text()).toBe('Command group')
    const items = wrapper.getComponent({ name: 'Menu' }).props('model') as {
      command: () => void
    }[]
    items[0]!.command()
    await flushPromises()
    const input = wrapper.get('#kit-name')
    expect((input.element as HTMLInputElement).value).toBe('Command group')
    expect(input.attributes('placeholder')).toBe('Pikeman')
    expect(wrapper.text()).toContain("use the model's name (Pikeman)")

    await input.setValue('  ')
    await wrapper.get('[data-test="kit-form"]').trigger('submit')
    await flushPromises()
    expect(api.renameKit).toHaveBeenCalledWith(20, null)
    expect(wrapper.find('[data-test="kit-form"]').exists()).toBe(false)

    items[0]!.command()
    await flushPromises()
    await wrapper.get('#kit-name').setValue('Champions')
    vi.mocked(api.renameKit).mockRejectedValue(new Error('down'))
    await wrapper.get('[data-test="kit-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.find('[data-test="kit-form"]').exists()).toBe(true) // stays open on failure
    expect(api.renameKit).toHaveBeenLastCalledWith(20, 'Champions')
  })

  it('without a scheme: create one or use an existing one', async () => {
    vi.mocked(api.getPaintingView).mockResolvedValue({ ...structuredClone(KIT), scheme: null })
    vi.mocked(api.createScheme).mockResolvedValue({ ...SCHEME, id: 8 })
    vi.mocked(api.setKitScheme).mockResolvedValue({} as never)
    const { wrapper, router } = await mountKit()

    expect(wrapper.find('[data-test="missing"]').exists()).toBe(false)
    emitFrom(wrapper, '[data-test="use-scheme"]', 'update:modelValue', 3)
    await flushPromises()
    expect(api.setKitScheme).toHaveBeenCalledWith(20, 3)

    await wrapper.get('[data-test="create-scheme"]').trigger('click')
    await flushPromises()
    expect(api.createScheme).toHaveBeenCalledWith({ catalog_item_id: 9, name: 'Pikeman' })
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/schemes/8?kit=20'),
    )
  })

  it('reports failures and load errors', async () => {
    vi.mocked(api.setMiniatureStatus).mockRejectedValue(new Error('down'))
    vi.mocked(api.getPaintingView).mockResolvedValueOnce({ ...structuredClone(KIT), scheme: null })
    vi.mocked(api.createScheme).mockRejectedValue(new Error('down'))
    const { wrapper } = await mountKit()

    await wrapper.get('[data-test="create-scheme"]').trigger('click')
    await wrapper.get('[data-test="open-status"]').trigger('click')
    await wrapper.get('[data-test="status-done"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('[data-test="status-dialog"]').exists()).toBe(true)

    vi.mocked(api.getPaintingView).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const broken = mountWithPlugins(PaintingView, { props: { id: '99' }, global }).wrapper
    await flushPromises()
    expect(broken.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('SchemeEditorView', () => {
  async function mountEditor(query = '') {
    vi.spyOn(client, 'fetchAll').mockResolvedValue([RECIPE])
    const mounted = mountWithPlugins(SchemeEditorView, { props: { id: '3' }, global })
    await mounted.router.push(`/workbench/schemes/3${query}`)
    await flushPromises()
    return mounted
  }

  it('opens the part from ?part= and lists and adds notes on it', async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([note(3)]))
    vi.spyOn(client, 'fetchAll').mockResolvedValue([RECIPE])
    const router = makeRouter()
    await router.push('/workbench/schemes/3?part=102')
    const { wrapper } = mountWithPlugins(SchemeEditorView, { props: { id: '3' }, global, router })
    await flushPromises()

    expect(notesApi.listNotes).toHaveBeenCalledWith({
      subject_type: 'scheme_part',
      subject_id: 102,
      per_page: 100,
    })
    const notes = wrapper.get('[data-test="part-notes"]')
    expect(notes.text()).toContain('Head 45')
    await notes.get('[data-test="part-add-note"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props()).toMatchObject({ note: null, subject: { type: 'scheme_part', id: 102 } })
    await notes.get('[data-test="note-edit"]').trigger('click')
    expect(wrapper.getComponent({ name: 'NoteEditor' }).props('note')).toEqual(note(3))

    vi.mocked(notesApi.listNotes).mockRejectedValue(new Error('down'))
    editor.vm.$emit('saved', note(3))
    await flushPromises()
    expect(wrapper.get('[data-test="part-notes"]').text()).not.toContain('Head 45')
    editor.vm.$emit('deleted', 3)
  })

  it('lists parts as an indented tree with recipes, and saves the scheme name', async () => {
    vi.mocked(api.updateScheme).mockResolvedValue(SCHEME)
    const { wrapper } = await mountEditor('?kit=20')

    const rows = wrapper.findAll('[data-test^="part-row-"]').map((row) => row.text())
    expect(rows).toEqual(['Pikeman (Whole kit)', 'ArmourBrass armour', 'Cloak', 'Lining'])
    await wrapper.get('#scheme-name').setValue('Third Cohort v1')
    await wrapper.get('[data-test="scheme-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateScheme).toHaveBeenCalledWith(3, { name: 'Third Cohort v1', notes: null })
  })

  it('adds, renames, reorders, moves and deletes parts, and assigns recipes', async () => {
    for (const fn of [api.createPart, api.updatePart] as const)
      vi.mocked(fn).mockResolvedValue({ id: 1 })
    vi.mocked(api.deletePart).mockResolvedValue()
    const { wrapper, router } = await mountEditor()
    const open = async (id: number) => {
      await wrapper.get(`[data-test="part-row-${id}"] button`).trigger('click')
      await flushPromises()
    }

    await open(102)
    await wrapper.get('[data-test="add-part"] input').setValue('Trim')
    await wrapper.get('[data-test="add-part"]').trigger('submit')
    await flushPromises()
    expect(api.createPart).toHaveBeenCalledWith({ scheme_id: 3, parent_id: 102, name: 'Trim' })

    await wrapper.get('[data-test="part-panel"] form').trigger('submit')
    expect(api.updatePart).toHaveBeenCalledWith(102, { name: 'Cloak' })

    emitFrom(wrapper, '[data-test="part-recipe"]', 'update:modelValue', 7)
    await flushPromises()
    expect(api.updatePart).toHaveBeenCalledWith(102, { recipe_id: 7 })

    const moveTargets = (
      wrapper.getComponent('[data-test="move-into"]') as unknown as {
        props: (name: string) => unknown
      }
    ).props('options') as {
      name: string
    }[]
    expect(moveTargets.map((part) => part.name)).toEqual(['Pikeman', 'Armour'])
    emitFrom(wrapper, '[data-test="move-into"]', 'update:modelValue', 101)
    await flushPromises()
    expect(api.updatePart).toHaveBeenCalledWith(102, { parent_id: 101, position: 1 })

    await wrapper.get('[data-test="part-panel"] button[aria-label="Move up"]').trigger('click')
    await flushPromises()
    expect(api.updatePart).toHaveBeenCalledWith(102, { position: 1 })
    expect(api.updatePart).toHaveBeenCalledWith(101, { position: 2 })
    await wrapper.get('[data-test="part-panel"] button[aria-label="Move down"]').trigger('click')

    await wrapper.get('[data-test="delete-part"]').trigger('click')
    await lastConfirm().accept()
    expect(api.deletePart).toHaveBeenCalledWith(102)

    await open(101)
    await wrapper.get('[data-test="new-recipe-for-part"]').trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/recipes/new?part=101&scheme=3'),
    )
  })

  it('adds photos and places, moves and removes pins for child parts', async () => {
    vi.mocked(collectionApi.uploadPhoto).mockResolvedValue({} as never)
    vi.mocked(api.placePin).mockResolvedValue({} as never)
    vi.mocked(api.deletePin).mockResolvedValue()
    const { wrapper } = await mountEditor()
    await wrapper.get('[data-test="part-row-100"] button').trigger('click')

    const targets = wrapper.get('[data-test="pin-targets"]').findAll('button')
    expect(targets.map((b) => b.text())).toEqual(['1. Armour', '2. Cloak'])
    expect(wrapper.find('[data-test="remove-pin"]').exists()).toBe(false)
    await targets[1]!.trigger('click')
    expect(wrapper.find('[data-test="remove-pin"]').exists()).toBe(false)

    wrapper.getComponent({ name: 'PinEditor' }).vm.$emit('place', { key: 102, x: 0.5, y: 0.6 })
    await flushPromises()
    expect(api.placePin).toHaveBeenCalledWith({ photo_id: 1, scheme_part_id: 102, x: 0.5, y: 0.6 })

    wrapper.getComponent({ name: 'PinEditor' }).vm.$emit('select', 101)
    await flushPromises()
    await wrapper.get('[data-test="remove-pin"]').trigger('click')
    await flushPromises()
    expect(api.deletePin).toHaveBeenCalledWith(1)

    const file = new File(['x'], 'p.jpg')
    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    await flushPromises()
    expect(collectionApi.uploadPhoto).toHaveBeenCalledWith('SchemePart', 100, file)

    await wrapper.get('[data-test="part-row-102"] button').trigger('click')
    expect(wrapper.get('[data-test="pin-targets"]').text()).toBe('1. Lining')
  })

  it('reports failures and load errors', async () => {
    vi.mocked(api.updateScheme).mockRejectedValue(new Error('down'))
    const { wrapper } = await mountEditor()
    await wrapper.get('[data-test="scheme-form"]').trigger('submit')
    await flushPromises()

    vi.mocked(api.getScheme).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const broken = mountWithPlugins(SchemeEditorView, { props: { id: '9' }, global }).wrapper
    await flushPromises()
    expect(broken.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('RecipeEditorView', () => {
  it('builds a recipe with a mix, offers missing paints for the wishlist, and assigns it to the part', async () => {
    vi.mocked(api.createRecipe).mockResolvedValue({ ...RECIPE, id: 12 })
    vi.mocked(api.updatePart).mockResolvedValue({ id: 101 })
    vi.mocked(api.recipeMissingPaints).mockResolvedValue([PAINT])
    vi.mocked(api.addPaintsToWishlist).mockResolvedValue({ added: 1, already_on_wishlist: 0 })
    const { wrapper, router } = mountWithPlugins(RecipeEditorView, { global })
    await router.push('/workbench/recipes/new?part=101&scheme=3&kit=20')
    await flushPromises()

    await wrapper.get('#recipe-name').setValue('Cape')
    const pickers = () => wrapper.findAllComponents({ name: 'PaintPicker' })
    pickers()[0]!.vm.$emit('select', PAINT)
    pickers()[0]!.vm.$emit('select', { ...PAINT, id: 2, name: 'Coal', owned: null })
    await flushPromises()
    expect(wrapper.text()).toContain('Owned ×2')
    expect(wrapper.text()).toContain('Not owned')
    expect(wrapper.text()).toContain('Mix in')

    await wrapper.get('[data-test="add-step"]').trigger('click')
    await wrapper.findAll('[data-test="remove-step"]')[1]!.trigger('click')
    await wrapper.get('[data-test="recipe-form"]').trigger('submit')
    await flushPromises()

    expect(api.createRecipe).toHaveBeenCalledWith({
      name: 'Cape',
      notes: null,
      tag_names: [],
      steps: [
        {
          description: null,
          notes: null,
          mix_unit: 'drops',
          paints: [
            { paint_id: 1, amount: 1 },
            { paint_id: 2, amount: 1 },
          ],
        },
      ],
    })
    expect(api.updatePart).toHaveBeenCalledWith(101, { recipe_id: 12 })
    expect(lastConfirm().message).toBe(
      "1 paint in this recipe isn't in your collection. Add it to your wishlist?",
    )
    await lastConfirm().accept()
    expect(api.addPaintsToWishlist).toHaveBeenCalledWith([1])
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/schemes/3?kit=20'),
    )
  })

  it('turns a note into a recipe: one step per paint, the note text, then the note is converted', async () => {
    vi.mocked(notesApi.getNote).mockResolvedValue(
      note(5, {
        body: 'Blood Glaze over Parchment',
        paints: [
          {
            id: 1,
            name: 'Blood Glaze',
            hex: '#8E1B1B',
            brand: 'Northwind',
            range: null,
            owned_quantity: 0,
          },
          { id: 2, name: 'Parchment', hex: null, brand: 'Kestrel', range: null, owned_quantity: 1 },
        ],
      }),
    )
    vi.mocked(notesApi.updateNote).mockResolvedValue(note(5))
    vi.mocked(api.createRecipe).mockResolvedValue({ ...RECIPE, id: 12 })
    vi.mocked(api.recipeMissingPaints).mockResolvedValue([])
    const router = makeRouter()
    await router.push('/workbench/recipes/new?note=5')
    const { wrapper } = mountWithPlugins(RecipeEditorView, { global, router })
    await flushPromises()

    expect(notesApi.getNote).toHaveBeenCalledWith(5)
    expect(wrapper.findAllComponents({ name: 'PaintPicker' })).toHaveLength(2)
    expect(wrapper.text()).toContain('Blood Glaze')
    expect(wrapper.text()).toContain('Owned ×1')
    await wrapper.get('#recipe-name').setValue('Cloak')
    await wrapper.get('[data-test="recipe-form"]').trigger('submit')
    await flushPromises()

    expect(api.createRecipe).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Cloak',
        notes: 'Blood Glaze over Parchment',
        steps: [
          expect.objectContaining({ paints: [{ paint_id: 1, amount: null }] }),
          expect.objectContaining({ paints: [{ paint_id: 2, amount: null }] }),
        ],
      }),
    )
    expect(notesApi.updateNote).toHaveBeenCalledWith(5, { status: 'converted', recipe_id: 12 })
  })

  it('a note without paints starts with one empty step; a missing note shows an error', async () => {
    vi.mocked(notesApi.getNote)
      .mockResolvedValueOnce(note(5, { body: null }))
      .mockRejectedValueOnce(new ApiError(404, 'not_found', ''))
    const router = makeRouter()
    await router.push('/workbench/recipes/new?note=5')
    const { wrapper } = mountWithPlugins(RecipeEditorView, { global, router })
    await flushPromises()
    expect(wrapper.findAllComponents({ name: 'PaintPicker' })).toHaveLength(1)

    const missing = mountWithPlugins(RecipeEditorView, { global, router }).wrapper
    await flushPromises()
    expect(missing.find('[role="alert"]').exists()).toBe(true)
  })

  it('edits an existing recipe: reorder steps, remove a paint, delete', async () => {
    vi.mocked(api.updateRecipe).mockResolvedValue(RECIPE)
    vi.mocked(api.recipeMissingPaints).mockResolvedValue([])
    vi.mocked(api.deleteRecipe)
      .mockRejectedValueOnce(new ApiError(422, 'in_use', ''))
      .mockResolvedValueOnce()
    const { wrapper, router } = mountWithPlugins(RecipeEditorView, { props: { id: '7' }, global })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit recipe')
    await wrapper
      .findAll('[data-test="step"]')[1]!
      .get('button[aria-label="Move up"]')
      .trigger('click')
    await wrapper
      .findAll('[data-test="step"]')[0]!
      .get('button[aria-label="Move up"]')
      .trigger('click')
    await wrapper
      .findAll('[data-test="step"]')[1]!
      .get('button[aria-label="Move down"]')
      .trigger('click')
    await wrapper
      .findAll('[data-test="step"]')[0]!
      .get('button[aria-label="Remove paint"]')
      .trigger('click')
    await wrapper.get('[data-test="recipe-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateRecipe).toHaveBeenCalledWith(
      7,
      expect.objectContaining({
        steps: [
          expect.objectContaining({
            description: 'Highlight mix',
            mix_unit: null,
            paints: [{ paint_id: 51, amount: null }],
          }),
          expect.objectContaining({ description: 'Base' }),
        ],
      }),
    )
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/workbench/recipes/7'))

    await wrapper.get('[data-test="delete"]').trigger('click')
    await lastConfirm().accept()
    await lastConfirm().accept()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        '/workbench/recipes?view=recipes'.replace('/recipes?', '?'),
      ),
    )
  })

  it('declining the wishlist still leaves; errors stay on the form', async () => {
    vi.mocked(api.updateRecipe)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(RECIPE)
    vi.mocked(api.recipeMissingPaints).mockResolvedValue([PAINT])
    const { wrapper, router } = mountWithPlugins(RecipeEditorView, { props: { id: '7' }, global })
    await flushPromises()

    await wrapper.get('[data-test="recipe-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')

    await wrapper.get('[data-test="recipe-form"]').trigger('submit')
    await flushPromises()
    await lastConfirm().reject!()
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/workbench/recipes/7'))

    vi.mocked(api.getRecipe).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const broken = mountWithPlugins(RecipeEditorView, { props: { id: '7' }, global }).wrapper
    await flushPromises()
    expect(broken.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})
