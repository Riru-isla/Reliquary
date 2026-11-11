import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import * as sessionApi from '@/api/session'
import { ApiError } from '@/api/client'
import { useAuthStore } from '@/stores/auth'
import { ME } from '@/test/helpers'

vi.mock('@/api/session')

beforeEach(() => {
  setActivePinia(createPinia())
  vi.resetAllMocks()
})

describe('auth store', () => {
  it('restores the user from the session cookie', async () => {
    vi.mocked(sessionApi.fetchMe).mockResolvedValue(ME)
    const auth = useAuthStore()

    await auth.restore()

    expect(auth.user).toEqual(ME)
    expect(auth.isAuthenticated).toBe(true)
    expect(auth.checked).toBe(true)
  })

  it('has no user when there is no valid session', async () => {
    vi.mocked(sessionApi.fetchMe).mockRejectedValue(new ApiError(401, 'unauthenticated', ''))
    const auth = useAuthStore()

    await auth.restore()

    expect(auth.user).toBeNull()
    expect(auth.checked).toBe(true)
  })

  it('logs in and out', async () => {
    vi.mocked(sessionApi.login).mockResolvedValue(ME)
    vi.mocked(sessionApi.logout).mockResolvedValue()
    const auth = useAuthStore()

    await auth.login('painter@example.com', 'secret')
    expect(sessionApi.login).toHaveBeenCalledWith('painter@example.com', 'secret')
    expect(auth.user).toEqual(ME)

    await auth.logout()
    expect(auth.user).toBeNull()
  })

  it('forgets the user locally even if the logout request fails', async () => {
    vi.mocked(sessionApi.logout).mockRejectedValue(new ApiError(0, 'network_error', ''))
    const auth = useAuthStore()
    auth.user = ME

    await expect(auth.logout()).rejects.toBeInstanceOf(ApiError)
    expect(auth.user).toBeNull()
  })
})
