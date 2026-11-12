import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchAll } from '@/api/client'
import { removeOwnedItem, uploadPhoto } from '@/api/collection'
import { jsonResponse } from '@/test/helpers'

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('collection API', () => {
  it('reads every page of a list', async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse(200, { data: [1, 2], meta: { page: 1, per_page: 100, total: 3, next: 2 } }),
      )
      .mockResolvedValueOnce(
        jsonResponse(200, { data: [3], meta: { page: 2, per_page: 100, total: 3, next: null } }),
      )

    await expect(fetchAll<number>('/games')).resolves.toEqual([1, 2, 3])
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/v1/games?page=1&per_page=100',
      '/api/v1/games?page=2&per_page=100',
    ])
  })

  it('uploads photos as multipart, without a JSON content type', async () => {
    fetchMock.mockResolvedValue(jsonResponse(201, { data: { id: 7 } }))
    const file = new File(['jpeg'], 'mini.jpg', { type: 'image/jpeg' })

    await expect(uploadPhoto('CatalogItem', 5, file)).resolves.toEqual({ id: 7 })

    const init = fetchMock.mock.calls[0]![1]!
    const body = init.body as FormData
    expect(body.get('subject_type')).toBe('CatalogItem')
    expect(body.get('subject_id')).toBe('5')
    expect(body.get('file')).toBeInstanceOf(File)
    expect(init.headers).not.toHaveProperty('Content-Type')
  })

  it('removes part of a purchase', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { data: { id: 3, quantity: 7 } }))

    await removeOwnedItem(3, 3, 'Sold')

    expect(fetchMock.mock.calls[0]![0]).toBe('/api/v1/owned_items/3/remove')
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]!.body))).toEqual({
      quantity: 3,
      reason: 'Sold',
    })
  })
})
