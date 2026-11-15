import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ApiError } from '@/api/client'
import * as api from '@/api/workbench'
import CoverDialog from '@/components/workbench/CoverDialog.vue'
import { DialogStub, mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/workbench', async (original) => ({
  ...(await original<typeof import('@/api/workbench')>()),
  getCoverOptions: vi.fn<(...args: unknown[]) => unknown>(),
}))
const toastAdd = vi.fn<(message: { severity: string }) => void>()
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: toastAdd }) }))

const photo = (id: number) => ({
  id,
  caption: null,
  stage: null,
  taken_at: null,
  urls: { thumb: `/t${id}.jpg`, medium: `/m${id}.jpg`, full: `/f${id}.jpg` },
})
const option = (source: api.CoverOption['source'], name: string, id: number) => ({
  source,
  source_name: name,
  photo: photo(id),
})

beforeEach(() => vi.clearAllMocks())

async function open(currentId: number | null) {
  const { wrapper } = mountWithPlugins(CoverDialog, {
    props: { visible: false, projectId: 30, currentId },
    global: { stubs: { Dialog: DialogStub } },
  })
  await wrapper.setProps({ visible: true })
  await flushPromises()
  return wrapper
}

describe('CoverDialog', () => {
  it('groups the suggestions by where they come from, marking the current cover', async () => {
    vi.mocked(api.getCoverOptions).mockResolvedValue([
      option('kit', 'Dragon rider', 3),
      option('miniature', 'Sergeant', 6),
      option('box', 'Exodite', 4),
      option('box', 'Exodite', 5),
    ])
    const wrapper = await open(4)

    expect(api.getCoverOptions).toHaveBeenCalledWith(30)
    expect(wrapper.findAll('h3').map((h) => h.text())).toEqual(['Kits', 'Miniatures', 'Boxes'])
    const exodite = wrapper.get('[data-test="cover-option-4"]')
    expect(exodite.attributes('aria-pressed')).toBe('true')
    expect(exodite.attributes('aria-label')).toBe('Use this photo of Exodite as the cover')
    expect(wrapper.get('[data-test="cover-option-5"]').attributes('aria-pressed')).toBe('false')

    await wrapper.get('[data-test="cover-option-5"]').trigger('click')
    await wrapper.get('[data-test="cover-automatic"]').trigger('click')
    const file = new File(['x'], 'cover.jpg')
    wrapper.getComponent({ name: 'PhotoUploadButton' }).vm.$emit('selected', file)
    expect(wrapper.emitted('choose')).toEqual([[5], [null]])
    expect(wrapper.emitted('upload')).toEqual([[file]])
  })

  it('explains when there is nothing to choose, and hides "automatic" when already automatic', async () => {
    vi.mocked(api.getCoverOptions).mockResolvedValue([])
    const wrapper = await open(null)

    expect(wrapper.text()).toContain('No photos to choose from yet.')
    expect(wrapper.find('[data-test="cover-automatic"]').exists()).toBe(false)
  })

  it('reports a failed load', async () => {
    vi.mocked(api.getCoverOptions).mockRejectedValue(new ApiError(0, 'network_error', ''))
    await open(null)

    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error' }))
  })
})
