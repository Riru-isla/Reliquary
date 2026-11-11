import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import * as sessionApi from '@/api/session'
import { createAppRouter, installAuthGuard, routes } from '@/router'
import { useAuthStore } from '@/stores/auth'
import { ME } from '@/test/helpers'

vi.mock('@/api/session')

function router() {
  const r = createRouter({ history: createMemoryHistory(), routes })
  installAuthGuard(r)
  return r
}

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
})

describe('auth guard', () => {
  it('sends signed-out users to the login screen, keeping where they were going', async () => {
    vi.mocked(sessionApi.fetchMe).mockRejectedValue(new Error('401'))
    const r = router()

    await r.push('/more')

    expect(r.currentRoute.value.name).toBe('login')
    expect(r.currentRoute.value.query).toEqual({ redirect: '/more' })
  })

  it('sends the home page to the collection, behind the login', async () => {
    vi.mocked(sessionApi.fetchMe).mockRejectedValue(new Error('401'))
    const r = router()

    await r.push('/')

    expect(r.currentRoute.value.fullPath).toBe('/login?redirect=/collection')
  })

  it('lets signed-in users in, checking the session only once', async () => {
    vi.mocked(sessionApi.fetchMe).mockResolvedValue(ME)
    const r = router()

    await r.push('/')
    expect(r.currentRoute.value.name).toBe('collection')

    await r.push('/more')
    expect(r.currentRoute.value.name).toBe('more')
    expect(sessionApi.fetchMe).toHaveBeenCalledTimes(1)
  })

  it('keeps signed-in users away from the login screen', async () => {
    useAuthStore().$patch({ user: ME, checked: true })
    const r = router()

    await r.push('/login')

    expect(r.currentRoute.value.name).toBe('collection')
  })

  it('shows the login screen to signed-out users, and sends unknown paths home', async () => {
    useAuthStore().$patch({ user: null, checked: true })
    const r = router()

    await r.push('/login')
    expect(r.currentRoute.value.name).toBe('login')

    useAuthStore().$patch({ user: ME })
    await r.push('/no/such/page')
    expect(r.currentRoute.value.name).toBe('collection')
  })

  it('is installed by createAppRouter', async () => {
    useAuthStore().$patch({ user: null, checked: true })
    const r = createAppRouter()

    await r.push('/collection')

    expect(r.currentRoute.value.name).toBe('login')
  })
})
