import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest, errorMessageKey, setUnauthorizedHandler } from '@/api/client'
import { fetchMe, login, logout } from '@/api/session'
import { jsonResponse, ME } from '@/test/helpers'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
  setUnauthorizedHandler(null)
})

describe('apiRequest', () => {
  it('sends JSON to /api/v1 with the same-origin cookie and a query string', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: [] }))

    await apiRequest('/things', {
      method: 'POST',
      body: { a: 1 },
      query: { page: 2, q: undefined },
    })

    const [url, init = {}] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/v1/things?page=2')
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', body: '{"a":1}' })
    expect(init.headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  it('returns undefined for 204', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }))
    await expect(apiRequest('/x', { method: 'DELETE' })).resolves.toBeUndefined()
  })

  it('turns the API error shape into an ApiError', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(422, {
        error: { code: 'validation_failed', message: 'Nope', details: { name: [] } },
      }),
    )

    const error = await apiRequest('/x').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 422, code: 'validation_failed', details: { name: [] } })
  })

  it('maps responses without the error shape to server_error or unknown', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 502 }))
    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'server_error', status: 502 })

    fetchMock.mockResolvedValueOnce(jsonResponse(418, { teapot: true }))
    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'unknown', status: 418 })
  })

  it('reports a network failure as network_error', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'network_error', status: 0 })
  })

  it('calls the unauthorized handler on 401 unless the request opts out', async () => {
    const handler = vi.fn<() => void>()
    setUnauthorizedHandler(handler)
    const unauthenticated = { error: { code: 'unauthenticated', message: '', details: {} } }

    fetchMock.mockResolvedValueOnce(jsonResponse(401, unauthenticated))
    await expect(apiRequest('/x')).rejects.toMatchObject({ code: 'unauthenticated' })
    expect(handler).toHaveBeenCalledTimes(1)

    fetchMock.mockResolvedValueOnce(jsonResponse(401, unauthenticated))
    await expect(apiRequest('/x', { skipUnauthorizedHandler: true })).rejects.toBeInstanceOf(
      ApiError,
    )
    expect(handler).toHaveBeenCalledTimes(1)
  })
})

describe('errorMessageKey', () => {
  it('returns errors.<code> for known codes and errors.unknown otherwise', () => {
    const error = new ApiError(401, 'invalid_credentials', '')
    expect(errorMessageKey(error, ['invalid_credentials'])).toBe('errors.invalid_credentials')
    expect(errorMessageKey(error, [])).toBe('errors.unknown')
    expect(errorMessageKey(new Error('boom'), ['invalid_credentials'])).toBe('errors.unknown')
  })
})

describe('session API', () => {
  it('logs in, reads me and logs out', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(201, { data: ME }))
      .mockResolvedValueOnce(jsonResponse(200, { data: ME }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(login('painter@example.com', 'secret')).resolves.toEqual(ME)
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({
      email_address: 'painter@example.com',
      password: 'secret',
    })
    await expect(fetchMe()).resolves.toEqual(ME)
    await expect(logout()).resolves.toBeUndefined()
    expect(fetchMock.mock.calls.map(([url, init]) => `${init?.method} ${String(url)}`)).toEqual([
      'POST /api/v1/session',
      'GET /api/v1/me',
      'DELETE /api/v1/session',
    ])
  })
})
