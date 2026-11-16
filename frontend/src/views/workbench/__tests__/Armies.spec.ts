import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as armiesApi from '@/api/armies'
import type { Army } from '@/api/armies'
import * as client from '@/api/client'
import { ApiError } from '@/api/client'
import * as notesApi from '@/api/notes'
import { notePlaceParts, notePlaceRoute } from '@/api/notes'
import * as api from '@/api/workbench'
import ArmiesTab from '@/views/workbench/ArmiesTab.vue'
import ArmyFormView from '@/views/workbench/ArmyFormView.vue'
import ArmyView from '@/views/workbench/ArmyView.vue'
import ProjectFormView from '@/views/workbench/ProjectFormView.vue'
import ProjectView from '@/views/workbench/ProjectView.vue'
import PaintingView from '@/views/workbench/PaintingView.vue'
import {
  type ConfirmOptions,
  DialogStub,
  emitFrom,
  makeRouter,
  mountWithPlugins,
} from '@/test/helpers'
import { PAINT } from '@/views/paints/__tests__/fixtures'
import { KIT, PROJECT, note, page } from './fixtures'

vi.mock('@/api/armies', async (original) => ({
  ...(await original<typeof import('@/api/armies')>()),
  listArmies: vi.fn<(...args: unknown[]) => unknown>(),
  getArmy: vi.fn<(...args: unknown[]) => unknown>(),
  createArmy: vi.fn<(...args: unknown[]) => unknown>(),
  updateArmy: vi.fn<(...args: unknown[]) => unknown>(),
  deleteArmy: vi.fn<(...args: unknown[]) => unknown>(),
}))
vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  getProject: vi.fn<(...args: unknown[]) => unknown>(),
  createProject: vi.fn<(...args: unknown[]) => unknown>(),
  updateProject: vi.fn<(...args: unknown[]) => unknown>(),
  getPaintingView: vi.fn<(...args: unknown[]) => unknown>(),
  schemeMissingPaints: vi.fn<(...args: unknown[]) => unknown>().mockResolvedValue([]),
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
const IYANDEN = { id: 5, name: 'Black Iyanden' }

const ARMY: Army = {
  id: 5,
  name: 'Black Iyanden',
  cover_url: '/cover.jpg',
  projects_count: 1,
  miniatures_count: 4,
  done_count: 1,
  concept: 'Black and yellow is the thread.',
  palette: [
    {
      id: 1,
      label: null,
      role: 'main',
      paint: {
        id: 1,
        name: 'Abyss Black',
        hex: '#111',
        brand: 'Kestrel',
        range: null,
        owned_quantity: 1,
      },
    },
    { id: 2, label: 'cream', role: 'armour (Exodites)', paint: null },
  ],
  projects: [{ ...PROJECT, army: IYANDEN }],
  photos: [],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(armiesApi.getArmy).mockResolvedValue(structuredClone(ARMY))
  vi.mocked(notesApi.listNotes).mockResolvedValue(page([]))
})

describe('ArmiesTab', () => {
  it('lists armies with their projects and progress, and explains an empty list', async () => {
    vi.mocked(armiesApi.listArmies)
      .mockResolvedValueOnce(page([ARMY], 2))
      .mockResolvedValueOnce(page([]))
    const { wrapper } = mountWithPlugins(ArmiesTab)
    await flushPromises()

    const row = wrapper.get('[data-test="armies"] a')
    expect(row.attributes('href')).toBe('/workbench/armies/5')
    expect(row.text()).toContain('Black Iyanden')
    expect(row.text()).toContain('1 project · 1 / 4 done')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    await flushPromises()
    expect(armiesApi.listArmies).toHaveBeenLastCalledWith(2)

    vi.mocked(armiesApi.listArmies).mockResolvedValue(page([]))
    const empty = mountWithPlugins(ArmiesTab).wrapper
    await flushPromises()
    expect(empty.text()).toContain('No armies yet')
  })
})

describe('ArmyView', () => {
  async function mountArmy() {
    const mounted = mountWithPlugins(ArmyView, { props: { id: '5' }, global })
    await flushPromises()
    return mounted
  }

  it('shows the concept, palette, progress, projects and notes', async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([note(1)]))
    const { wrapper } = await mountArmy()

    expect(wrapper.get('h1').text()).toBe('Black Iyanden')
    expect(wrapper.get('[data-test="concept"]').text()).toBe('Black and yellow is the thread.')
    expect(wrapper.findAll('[data-test="palette"] li').map((li) => li.text())).toEqual([
      'Abyss Blackmain',
      'creamarmour (Exodites)',
    ])
    expect(wrapper.get('[data-test="progress"]').text()).toBe('1 project · 1 / 4 done')
    expect(wrapper.get('[data-test="army-projects"] a').attributes('href')).toBe(
      '/workbench/projects/30',
    )
    expect(notesApi.listNotes).toHaveBeenCalledWith({
      subject_type: 'army',
      subject_id: 5,
      per_page: 100,
    })
    expect(wrapper.get('[data-test="army-notes"]').text()).toContain('Head 45')

    await wrapper.get('[data-test="army-add-note"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props()).toMatchObject({
      subject: { type: 'army', id: 5 },
      placeLabel: 'Black Iyanden',
    })
    await wrapper.get('[data-test="note-edit"]').trigger('click')
    vi.mocked(notesApi.listNotes).mockRejectedValue(new Error('down'))
    editor.vm.$emit('saved', note(1))
    await flushPromises()
    expect(wrapper.text()).toContain('No notes yet.')
    editor.vm.$emit('deleted', 1)
  })

  it('adds a project without an army, or starts a new one in the army', async () => {
    vi.spyOn(client, 'fetchAll').mockResolvedValue([
      { ...PROJECT, id: 31, name: 'Guardians', army: null },
      { ...PROJECT, id: 32, name: 'In another army', army: { id: 9, name: 'Orks' } },
    ])
    vi.mocked(api.updateProject)
      .mockResolvedValueOnce(PROJECT)
      .mockRejectedValueOnce(new Error('down'))
    const { wrapper, router } = await mountArmy()

    await wrapper.get('[data-test="army-add-project"]').trigger('click')
    await flushPromises()
    const select = wrapper.getComponent({ name: 'Select' })
    expect((select.props('options') as { name: string }[]).map((p) => p.name)).toEqual([
      'Guardians',
    ])
    await wrapper.get('[data-test="add-project-form"]').trigger('submit') // nothing chosen
    expect(api.updateProject).not.toHaveBeenCalled()
    select.vm.$emit('update:modelValue', 31)
    await wrapper.get('[data-test="add-project-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateProject).toHaveBeenCalledWith(31, { army_id: 5 })
    expect(armiesApi.getArmy).toHaveBeenCalledTimes(2)

    await wrapper.get('[data-test="army-add-project"]').trigger('click')
    await flushPromises()
    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 31)
    await wrapper.get('[data-test="add-project-form"]').trigger('submit')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error' }))

    await wrapper.get('[data-test="army-new-project"]').trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/new?army=5'),
    )
  })

  it('edits and deletes from the ⋯ menu, and shows load errors', async () => {
    vi.mocked(armiesApi.deleteArmy).mockRejectedValueOnce(new Error('down')).mockResolvedValueOnce()
    vi.spyOn(client, 'fetchAll').mockRejectedValue(new Error('down'))
    vi.mocked(armiesApi.getArmy).mockResolvedValue({
      ...structuredClone(ARMY),
      concept: null,
      palette: [],
      projects: [],
    })
    const { wrapper, router } = await mountArmy()

    expect(wrapper.text()).toContain('No concept yet.')
    expect(wrapper.text()).toContain('No projects in this army yet.')
    await wrapper.get('[data-test="army-add-project"]').trigger('click')
    await flushPromises()
    expect(toastAdd).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'error' }))

    const items = wrapper.getComponent({ name: 'Menu' }).props('model') as {
      label: string
      command: () => unknown
    }[]
    expect(items.map((item) => item.label)).toEqual(['Edit army', 'Delete army'])
    await wrapper.get('[data-test="army-menu"]').trigger('click')
    items[1]!.command()
    expect(confirmRequire.mock.calls.at(-1)![0].message).toContain('Its projects stay')
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await confirmRequire.mock.calls.at(-1)![0].accept()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench?view=armies'),
    )
    items[0]!.command()
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/armies/5/edit'),
    )

    vi.mocked(armiesApi.getArmy).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const broken = (await mountArmy()).wrapper
    expect(broken.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('ArmyFormView', () => {
  it('creates an army with a concept and a palette of paints and colour names', async () => {
    vi.mocked(armiesApi.createArmy).mockResolvedValue({ ...ARMY, id: 8 })
    const { wrapper, router } = mountWithPlugins(ArmyFormView)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('New army')
    await wrapper.get('#army-name').setValue(' Black Iyanden ')
    await wrapper.get('#army-concept').setValue('Black and yellow.')
    wrapper.getComponent({ name: 'PaintPicker' }).vm.$emit('select', PAINT)
    await wrapper.get('[data-test="add-colour-name"]').trigger('click')
    await wrapper.get('[data-test="add-colour-name"]').trigger('click') // left empty: dropped
    await flushPromises()
    await wrapper.get('[data-test="palette-label"]').setValue('cream')
    const roles = wrapper.findAll('[data-test="palette-role"]')
    await roles[0]!.setValue(' main ')
    await roles[1]!.setValue('armour (Exodites)')
    await wrapper.findAll('button[aria-label="Move up"]')[1]!.trigger('click') // cream first
    await wrapper.findAll('button[aria-label="Move down"]')[0]!.trigger('click') // and back
    await wrapper.get('[data-test="army-form"]').trigger('submit')
    await flushPromises()

    expect(armiesApi.createArmy).toHaveBeenCalledWith({
      name: 'Black Iyanden',
      concept: 'Black and yellow.',
      palette: [
        { paint_id: 1, label: null, role: 'main' },
        { paint_id: null, label: 'cream', role: 'armour (Exodites)' },
      ],
    })
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/workbench/armies/8'))
  })

  it('edits an army, removing a colour; shows errors and load errors', async () => {
    vi.mocked(armiesApi.updateArmy)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(ARMY)
    const { wrapper } = mountWithPlugins(ArmyFormView, { props: { id: '5' } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit army')
    expect((wrapper.get('#army-name').element as HTMLInputElement).value).toBe('Black Iyanden')
    await wrapper.findAll('[data-test="palette-remove"]')[0]!.trigger('click')
    await wrapper.get('#army-concept').setValue('')
    await wrapper.get('[data-test="army-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')
    await wrapper.get('[data-test="army-form"]').trigger('submit')
    await flushPromises()
    expect(armiesApi.updateArmy).toHaveBeenLastCalledWith(5, {
      name: 'Black Iyanden',
      concept: null,
      palette: [{ paint_id: null, label: 'cream', role: 'armour (Exodites)' }],
    })

    vi.mocked(armiesApi.getArmy).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const broken = mountWithPlugins(ArmyFormView, { props: { id: '5' } }).wrapper
    await flushPromises()
    expect(broken.get('[role="alert"]').text()).toBe("We couldn't find that.")
  })
})

describe('armies across the Workbench', () => {
  it('a new project can start in an army, and a project can change army', async () => {
    vi.spyOn(client, 'fetchAll').mockImplementation(
      (path: string) => Promise.resolve(path === '/armies' ? [IYANDEN] : []) as never,
    )
    vi.mocked(api.createProject).mockResolvedValue({ ...PROJECT, id: 40 })
    vi.mocked(api.getProject).mockResolvedValue({ ...PROJECT, army: IYANDEN })
    vi.mocked(api.updateProject).mockResolvedValue(PROJECT)
    const router = makeRouter()
    await router.push('/workbench/projects/new?army=5')
    const { wrapper } = mountWithPlugins(ProjectFormView, { router })
    await flushPromises()

    await wrapper.get('#project-name').setValue('Exodite box')
    await wrapper.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(api.createProject).toHaveBeenCalledWith(expect.objectContaining({ army_id: 5 }), null)

    // An unknown army in the address is dropped once the armies are loaded.
    await router.push('/workbench/projects/new?army=99')
    const unknown = mountWithPlugins(ProjectFormView, { router }).wrapper
    await flushPromises()
    await unknown.get('#project-name').setValue('Loose')
    await unknown.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(api.createProject).toHaveBeenLastCalledWith(
      expect.objectContaining({ army_id: null }),
      null,
    )

    const edit = mountWithPlugins(ProjectFormView, { props: { id: '30' } }).wrapper
    await flushPromises()
    emitFrom(edit, '[data-test="project-army"]', 'update:modelValue', null)
    await edit.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateProject).toHaveBeenCalledWith(30, expect.objectContaining({ army_id: null }))
  })

  it('breadcrumbs start at the army: project, kit', async () => {
    vi.mocked(api.getProject).mockResolvedValue({ ...PROJECT, army: IYANDEN })
    vi.mocked(api.getPaintingView).mockResolvedValue({ ...structuredClone(KIT), army: IYANDEN })
    const project = mountWithPlugins(ProjectView, { props: { id: '30' }, global }).wrapper
    const kit = mountWithPlugins(PaintingView, { props: { id: '20' }, global }).wrapper
    await flushPromises()

    const crumbs = (wrapper: typeof project) =>
      wrapper.findAll('nav[aria-label="Where you are"] a').map((a) => a.text())
    expect(crumbs(project)).toEqual(['Black Iyanden'])
    expect(crumbs(kit)).toEqual(['Black Iyanden', 'Brass Legion'])
  })

  it('a note on an army says so and opens the army', () => {
    const onArmy = note(1, {
      subject: { type: 'army', id: 5 },
      place: { army: IYANDEN, project: null, kit: null, miniature: null, scheme_part: null },
    })
    expect(notePlaceParts(onArmy.place)).toEqual(['Black Iyanden'])
    expect(notePlaceRoute(onArmy)).toEqual({ name: 'army', params: { id: 5 } })
  })
})
