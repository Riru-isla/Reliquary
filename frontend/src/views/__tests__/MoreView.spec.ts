import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as sessionApi from '@/api/session'
import { i18n } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import { usePreferencesStore } from '@/stores/preferences'
import MoreView from '@/views/MoreView.vue'
import { ME, mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/session')

afterEach(() => {
  localStorage.clear()
  i18n.global.locale.value = 'en'
})

describe('MoreView', () => {
  it('shows who is signed in and signs out', async () => {
    vi.mocked(sessionApi.logout).mockResolvedValue()
    const { wrapper, router } = mountWithPlugins(MoreView)
    useAuthStore().$patch({ user: ME, checked: true })
    await router.push('/more')

    expect(wrapper.text()).toContain('Signed in as painter@example.com')

    await wrapper.get('[data-test="logout"]').trigger('click')
    await flushPromises()

    expect(sessionApi.logout).toHaveBeenCalled()
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('login'))
  })

  it('links to games & factions', () => {
    const { wrapper } = mountWithPlugins(MoreView)

    expect(wrapper.get('[data-test="games-link"]').attributes('href')).toBe('/more/games')
  })

  it('links to brands, ranges & types', () => {
    const { wrapper } = mountWithPlugins(MoreView)

    expect(wrapper.get('[data-test="paint-catalog-link"]').attributes('href')).toBe(
      '/more/paint-catalog',
    )
  })

  it('switches the theme', async () => {
    const { wrapper } = mountWithPlugins(MoreView)
    const buttons = wrapper.get('[data-test="theme"]').findAll('button')

    expect(buttons.map((button) => button.text())).toEqual(['Dark', 'Light'])
    await buttons[1]!.trigger('click')

    expect(usePreferencesStore().theme).toBe('light')
  })

  it('switches the language', async () => {
    const { wrapper } = mountWithPlugins(MoreView)

    wrapper.getComponent({ name: 'Select' }).vm.$emit('update:modelValue', 'es')
    await flushPromises()

    expect(i18n.global.locale.value).toBe('es')
    expect(localStorage.getItem('reliquary.locale')).toBe('es')
    expect(wrapper.get('h1').text()).toBe('Más')
  })
})
