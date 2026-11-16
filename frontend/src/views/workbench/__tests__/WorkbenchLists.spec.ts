import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import Select from 'primevue/select'
import * as client from '@/api/client'
import { ApiError } from '@/api/client'
import * as notesApi from '@/api/notes'
import * as api from '@/api/workbench'
import WorkbenchView from '@/views/WorkbenchView.vue'
import ProjectFormView from '@/views/workbench/ProjectFormView.vue'
import ProjectsTab from '@/views/workbench/ProjectsTab.vue'
import RecipesTab from '@/views/workbench/RecipesTab.vue'
import NotesTab from '@/views/workbench/NotesTab.vue'
import { emitFrom, makeRouter, mountWithPlugins } from '@/test/helpers'
import { PROJECT, RECIPE, note, page } from './fixtures'

vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  listProjects: vi.fn<(...args: unknown[]) => unknown>(),
  listRecipes: vi.fn<(...args: unknown[]) => unknown>(),
  getProject: vi.fn<(...args: unknown[]) => unknown>(),
  createProject: vi.fn<(...args: unknown[]) => unknown>(),
  updateProject: vi.fn<(...args: unknown[]) => unknown>(),
}))

vi.mock('@/api/notes', async (original) => ({
  ...(await original<typeof import('@/api/notes')>()),
  listNotes: vi.fn<(...args: unknown[]) => unknown>(),
}))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  vi.useRealTimers()
})

describe('WorkbenchView', () => {
  it('switches between projects and recipes, with the matching "new" action', async () => {
    vi.mocked(api.listProjects).mockResolvedValue(page([]))
    vi.mocked(api.listRecipes).mockResolvedValue(page([]))
    const { wrapper, router } = mountWithPlugins(WorkbenchView)
    await router.push('/workbench')
    await flushPromises()
    expect(wrapper.findComponent(ProjectsTab).exists()).toBe(true)
    expect(wrapper.get('[data-test="new"]').text()).toBe('New project')

    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', 'recipes')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ view: 'recipes' })
    expect(wrapper.get('[data-test="new"]').text()).toBe('New recipe')
    await wrapper.get('[data-test="new"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('recipe-new'))

    await router.push('/workbench?view=recipes')
    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', null)
    emitFrom(wrapper, '[data-test="view-switch"]', 'update:modelValue', 'projects')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({})
  })

  it('has a Notes view, without a "new" action (notes are written on something)', async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([]))
    const { wrapper, router } = mountWithPlugins(WorkbenchView)
    await router.push('/workbench?view=notes')
    await flushPromises()

    expect(wrapper.findComponent(NotesTab).exists()).toBe(true)
    expect(wrapper.find('[data-test="new"]').exists()).toBe(false)
  })
})

describe('ProjectsTab', () => {
  it('shows active projects by default with progress, and remembers the filter', async () => {
    vi.mocked(api.listProjects).mockResolvedValue(
      page(
        [PROJECT, { ...PROJECT, id: 31, status: 'done', miniatures_count: 0, done_count: 0 }],
        2,
      ),
    )
    const { wrapper } = mountWithPlugins(ProjectsTab)
    await flushPromises()

    expect(api.listProjects).toHaveBeenCalledWith('active', 1)
    const rows = wrapper.findAll('[data-test="projects"] li')
    expect(rows[0]!.text()).toContain('4 miniatures')
    expect(rows[0]!.text()).toContain('1 / 4 done')
    expect(rows[0]!.text()).toContain('Active')
    expect(rows[1]!.text()).toContain('Done')

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    emitFrom(wrapper, '[data-test="project-filter"]', 'update:modelValue', 'all')
    await flushPromises()
    expect(api.listProjects).toHaveBeenLastCalledWith(undefined, 1)
    expect(localStorage.getItem('reliquary.projectsFilter')).toBe('all')
  })

  it('explains an empty list', async () => {
    vi.mocked(api.listProjects).mockResolvedValue(page([]))
    localStorage.setItem('reliquary.projectsFilter', 'all')
    const all = mountWithPlugins(ProjectsTab).wrapper
    await flushPromises()
    expect(all.text()).toContain('No projects yet')

    localStorage.setItem('reliquary.projectsFilter', 'planned')
    const planned = mountWithPlugins(ProjectsTab).wrapper
    await flushPromises()
    expect(api.listProjects).toHaveBeenLastCalledWith('planned', 1)
    expect(planned.text()).toContain('Nothing matches.')
  })
})

describe('RecipesTab', () => {
  it('lists recipes with swatches and searches after a pause', async () => {
    vi.useFakeTimers()
    vi.mocked(api.listRecipes).mockResolvedValue(page([RECIPE], 2))
    const { wrapper } = mountWithPlugins(RecipesTab)
    await vi.runAllTimersAsync()

    expect(wrapper.get('[data-test="recipes"]').text()).toContain('Brass armour')
    expect(wrapper.get('[data-test="recipes"]').text()).toContain('2 steps')
    expect(wrapper.findAll('.paint-swatch')).toHaveLength(2)

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    vi.mocked(api.listRecipes).mockResolvedValue(page([]))
    await wrapper.get('[data-test="search"]').setValue('zzz')
    await vi.advanceTimersByTimeAsync(300)
    expect(api.listRecipes).toHaveBeenLastCalledWith('zzz', 1)
    expect(wrapper.text()).toContain('Nothing matches.')
  })

  it('explains an empty library', async () => {
    vi.mocked(api.listRecipes).mockResolvedValue(page([]))
    const { wrapper } = mountWithPlugins(RecipesTab)
    await flushPromises()

    expect(wrapper.text()).toContain('No recipes yet')
  })
})

describe('NotesTab', () => {
  it('lists open notes, searches after a pause, shows all, and edits', async () => {
    vi.useFakeTimers()
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([note(1)], 2))
    const { wrapper } = mountWithPlugins(NotesTab)
    await vi.runAllTimersAsync()

    expect(notesApi.listNotes).toHaveBeenLastCalledWith({ status: 'open', page: 1 })
    expect(wrapper.get('[data-test="note-place-link"]').text()).toBe(
      'Sergeant · Pikeman · Brass Legion',
    )

    await wrapper.get('[data-test="notes-search"]').setValue(' boltr ')
    await vi.advanceTimersByTimeAsync(300)
    expect(notesApi.listNotes).toHaveBeenLastCalledWith({ q: 'boltr', status: 'open', page: 1 })

    emitFrom(wrapper, '[data-test="notes-show"]', 'update:modelValue', 'all')
    await vi.runAllTimersAsync()
    expect(notesApi.listNotes).toHaveBeenLastCalledWith({ q: 'boltr', page: 1 })

    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Load more')!
      .trigger('click')
    expect(notesApi.listNotes).toHaveBeenLastCalledWith({ q: 'boltr', page: 2 })

    await wrapper.get('[data-test="note-edit"]').trigger('click')
    const editor = wrapper.getComponent({ name: 'NoteEditor' })
    expect(editor.props('note')).toEqual(note(1))
    editor.vm.$emit('update:visible', false)
    await vi.runAllTimersAsync()
    expect(wrapper.getComponent({ name: 'NoteEditor' }).props('note')).toBeNull()
    editor.vm.$emit('saved', note(1))
    editor.vm.$emit('deleted', 1)
  })

  it("shows one project's notes until cleared, and explains empty results", async () => {
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([note(1)]))
    const router = makeRouter()
    await router.push('/workbench?view=notes&project=30')
    const { wrapper } = mountWithPlugins(NotesTab, { router })
    await flushPromises()

    expect(notesApi.listNotes).toHaveBeenLastCalledWith({ status: 'open', project_id: 30, page: 1 })
    expect(wrapper.get('[data-test="notes-project"]').text()).toBe('Only Brass Legion')
    vi.mocked(notesApi.listNotes).mockResolvedValue(page([]))
    await wrapper.get('[data-test="notes-project"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/workbench?view=notes')
    expect(wrapper.text()).toContain('No notes yet')
  })
})

describe('ProjectFormView', () => {
  const boxSelect = (wrapper: VueWrapper) =>
    wrapper.findAllComponents(Select).find((select) => select.props('inputId') === 'project-box')!

  it('creates a project from a box', async () => {
    vi.spyOn(client, 'fetchAll').mockResolvedValue([{ id: 7, name: 'Battlebox' }])
    vi.mocked(api.createProject).mockResolvedValue({ ...PROJECT, id: 40 })
    const { wrapper, router } = mountWithPlugins(ProjectFormView)
    await flushPromises()

    await wrapper.get('#project-name').setValue(' Lance ')
    emitFrom(wrapper, '[data-test="from-box"]', 'update:modelValue', 7)
    wrapper.getComponent({ name: 'TagInput' }).vm.$emit('update:modelValue', ['ember'])
    await wrapper.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()

    expect(api.createProject).toHaveBeenCalledWith(
      { name: 'Lance', notes: null, status: 'planned', army_id: null, tag_names: ['ember'] },
      7,
    )
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/40'),
    )
  })

  it('goes to "New box…" keeping the typed name, and comes back with the new box', async () => {
    vi.spyOn(client, 'fetchAll').mockResolvedValue([{ id: 7, name: 'Battlebox' }])
    const { wrapper, router } = mountWithPlugins(ProjectFormView)
    await flushPromises()

    await wrapper.get('#project-name').setValue(' Eldar ')
    await wrapper.get('[data-test="new-box"]').trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe(
        '/collection/boxes/new?return=project-new&name=Eldar',
      ),
    )

    await router.push({ name: 'project-new', query: { name: 'Eldar', box: '7' } })
    const back = mountWithPlugins(ProjectFormView, { router }).wrapper
    await flushPromises()
    expect((back.get('#project-name').element as HTMLInputElement).value).toBe('Eldar')
    expect(boxSelect(back).props('modelValue')).toBe(7)

    // A box that isn't mine (or a typo in the URL) is ignored; no name, no "name" in the URL.
    await router.push({ name: 'project-new', query: { box: '99' } })
    const other = mountWithPlugins(ProjectFormView, { router }).wrapper
    await flushPromises()
    expect(boxSelect(other).props('modelValue')).toBeNull()
    await other.get('[data-test="new-box"]').trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/collection/boxes/new?return=project-new'),
    )
  })

  it('edits a project with its dates, and shows errors', async () => {
    vi.mocked(api.getProject).mockResolvedValue({ ...PROJECT, finished_at: '2026-11-10' })
    vi.mocked(api.updateProject)
      .mockRejectedValueOnce(new ApiError(422, 'validation_failed', ''))
      .mockResolvedValueOnce(PROJECT)
    const { wrapper } = mountWithPlugins(ProjectFormView, { props: { id: '30' } })
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Edit project')
    await wrapper.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Some fields need fixing.')
    await wrapper.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateProject).toHaveBeenLastCalledWith(
      30,
      expect.objectContaining({
        started_at: '2026-10-01',
        finished_at: '2026-11-10',
        status: 'started',
      }),
    )
  })

  it('handles a project without dates, a failed load, and cancel', async () => {
    vi.mocked(api.getProject).mockResolvedValueOnce({ ...PROJECT, started_at: null, notes: null })
    vi.mocked(api.updateProject).mockResolvedValue(PROJECT)
    const plain = mountWithPlugins(ProjectFormView, { props: { id: '30' } }).wrapper
    await flushPromises()
    await plain.get('[data-test="project-form"]').trigger('submit')
    await flushPromises()
    expect(api.updateProject).toHaveBeenLastCalledWith(
      30,
      expect.objectContaining({ started_at: null, finished_at: null }),
    )

    vi.mocked(api.getProject).mockRejectedValue(new ApiError(404, 'not_found', ''))
    const { wrapper, router } = mountWithPlugins(ProjectFormView, { props: { id: '30' } })
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe("We couldn't find that.")
    await wrapper
      .findAll('button')
      .find((b) => b.text() === 'Cancel')!
      .trigger('click')
    await vi.waitFor(() =>
      expect(router.currentRoute.value.fullPath).toBe('/workbench/projects/30'),
    )
  })
})
