import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import * as api from '@/api/attention'
import AttentionBell from '@/components/AttentionBell.vue'
import { mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/attention', () => ({ getAttention: vi.fn<(...args: unknown[]) => unknown>() }))

// PrimeVue's Popover positions itself in <body>; this stand-in renders inline.
const PopoverStub = defineComponent({
  name: 'PopoverStub',
  emits: ['show', 'hide'],
  setup(_, { slots, emit, expose }) {
    const visible = ref(false)
    const set = (value: boolean) => {
      visible.value = value
      emit(value ? 'show' : 'hide')
    }
    expose({ toggle: () => set(!visible.value), hide: () => set(false) })
    return () => (visible.value ? h('div', slots.default?.()) : null)
  },
})
const global = { stubs: { Popover: PopoverStub } }

const item = (id: number, name: string) => ({
  id,
  name,
  missing_fields: ['photo', 'game'] as ('photo' | 'game')[],
})

beforeEach(() => vi.clearAllMocks())

async function mountBell() {
  const mounted = mountWithPlugins(AttentionBell, { global })
  await mounted.router.push('/collection')
  await flushPromises()
  return mounted
}

describe('AttentionBell', () => {
  it('shows a quiet dot and lists what needs attention, by section', async () => {
    vi.mocked(api.getAttention).mockResolvedValue({
      total: 22,
      sections: [
        { key: 'models', total: 22, items: [item(59, 'Dragon rider'), item(60, 'Farseer')] },
      ],
    })
    const { wrapper, router } = await mountBell()

    const bell = wrapper.get('[data-test="attention-bell"]')
    expect(wrapper.find('[data-test="attention-bell-dot"]').exists()).toBe(true)
    expect(bell.text()).toBe('Alerts') // no number on the bell itself
    expect(bell.attributes('aria-label')).toBe('Alerts: 22 things need your attention')

    await bell.trigger('click')
    expect(bell.attributes('aria-expanded')).toBe('true')
    const models = wrapper.get('[data-test="attention-models"]')
    expect(models.get('h3').text()).toBe('Models · 22')
    expect(models.findAll('a').map((a) => a.text())).toEqual([
      'Dragon riderMissing: photo, game',
      'FarseerMissing: photo, game',
    ])
    expect(models.text()).toContain('And 20 more')

    expect(models.get('a').attributes('href')).toBe('/collection/models/59')
    vi.mocked(api.getAttention).mockClear()
    await models.get('a').trigger('click')
    expect(wrapper.find('[data-test="attention-panel"]').exists()).toBe(false)
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/collection/models/59'))
    await vi.waitFor(() => expect(api.getAttention).toHaveBeenCalledTimes(1)) // refreshed
  })

  it('has no dot and says so when nothing needs attention', async () => {
    vi.mocked(api.getAttention).mockResolvedValue({
      total: 0,
      sections: [{ key: 'models', total: 0, items: [] }],
    })
    const { wrapper } = await mountBell()

    expect(wrapper.find('[data-test="attention-bell-dot"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="attention-bell"]').attributes('aria-label')).toBe('Alerts')
    await wrapper.get('[data-test="attention-bell"]').trigger('click')
    expect(wrapper.find('[data-test="attention-models"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="attention-panel"]').text()).toContain(
      'Nothing needs your attention right now.',
    )
    await wrapper.get('[data-test="attention-bell"]').trigger('click')
    expect(wrapper.get('[data-test="attention-bell"]').attributes('aria-expanded')).toBe('false')
  })

  it('keeps what it showed when a refresh fails', async () => {
    vi.mocked(api.getAttention).mockResolvedValue({
      total: 1,
      sections: [{ key: 'models', total: 1, items: [item(59, 'Dragon rider')] }],
    })
    const { wrapper, router } = await mountBell()
    expect(wrapper.find('[data-test="attention-bell-dot"]').exists()).toBe(true)

    vi.mocked(api.getAttention).mockReset().mockRejectedValue(new Error('offline'))
    await router.push('/paints')
    await vi.waitFor(() => expect(api.getAttention).toHaveBeenCalled())
    await flushPromises()
    expect(wrapper.find('[data-test="attention-bell-dot"]').exists()).toBe(true)
  })
})
