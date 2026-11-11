import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import * as sessionApi from '@/api/session'
import { ApiError } from '@/api/client'
import LoginView from '@/views/LoginView.vue'
import { ME, mountWithPlugins } from '@/test/helpers'

vi.mock('@/api/session')

beforeEach(() => vi.resetAllMocks())

async function fillAndSubmit(redirect?: string) {
  const mounted = mountWithPlugins(LoginView)
  await mounted.router.push({ path: '/login', query: redirect ? { redirect } : {} })
  await mounted.wrapper.get('input[name="email"]').setValue(' painter@example.com ')
  await mounted.wrapper.get('input[type="password"]').setValue('brush-and-paint')
  await mounted.wrapper.get('form').trigger('submit')
  await flushPromises()
  return mounted
}

describe('LoginView', () => {
  it('disables sign in until both fields are filled', async () => {
    const { wrapper } = mountWithPlugins(LoginView)

    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('h1').text()).toBe('Welcome back')
  })

  it('signs in and goes to the page the user wanted', async () => {
    vi.mocked(sessionApi.login).mockResolvedValue(ME)

    const { router } = await fillAndSubmit('/more')

    expect(sessionApi.login).toHaveBeenCalledWith('painter@example.com', 'brush-and-paint')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/more'))
  })

  it('ignores redirects that leave the app', async () => {
    vi.mocked(sessionApi.login).mockResolvedValue(ME)

    const { router } = await fillAndSubmit('//evil.example.com')

    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'))
  })

  it('shows the translated error for wrong credentials', async () => {
    vi.mocked(sessionApi.login).mockRejectedValue(new ApiError(401, 'invalid_credentials', ''))

    const { wrapper, router } = await fillAndSubmit()

    expect(wrapper.get('[role="alert"]').text()).toBe("That email and password don't match.")
    expect(router.currentRoute.value.name).toBe('login')
  })
})
