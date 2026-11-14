import { describe, expect, it, vi } from 'vitest'
import AppNav from '@/components/AppNav.vue'
import { TABS } from '@/navigation/tabs'
import { mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/attention', () => ({
  getAttention: vi
    .fn<(...args: unknown[]) => unknown>()
    .mockResolvedValue({ total: 0, sections: [] }),
}))

describe('AppNav', () => {
  it('shows only the tabs of modules that are built, in order', async () => {
    const { wrapper, router } = mountWithPlugins(AppNav)
    await router.isReady()

    const links = wrapper.findAll('a')
    expect(links.map((link) => link.text())).toEqual(['Collection', 'Paints', 'Workbench', 'More'])
    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/collection',
      '/paints',
      '/workbench',
      '/more',
    ])
    expect(TABS.filter((tab) => !tab.enabled).map((tab) => tab.name)).toEqual(['assistant'])
  })

  it('puts More next to the attention bell, at the bottom of the rail', async () => {
    const { wrapper, router } = mountWithPlugins(AppNav)
    await router.isReady()

    const footer = wrapper.get('.app-nav__footer')
    expect(footer.find('[data-test="attention-bell"]').exists()).toBe(true)
    expect(footer.findAll('a, button').map((item) => item.text())).toEqual(['More', 'Alerts'])
  })

  it('labels the navigation and marks the active tab', async () => {
    const { wrapper, router } = mountWithPlugins(AppNav)
    await router.push('/more')

    expect(wrapper.get('nav').attributes('aria-label')).toBe('Main navigation')
    expect(wrapper.get('.app-nav__link--active').text()).toBe('More')
  })
})
