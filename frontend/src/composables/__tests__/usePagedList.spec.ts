import { describe, expect, it, vi } from 'vitest'
import { usePagedList } from '@/composables/usePagedList'

const page = (data: number[], pageNumber: number, next: number | null) => ({
  data,
  meta: { page: pageNumber, per_page: 2, total: 3, next },
})

describe('usePagedList', () => {
  it('loads the first page, then appends the next', async () => {
    const fetchPage = vi.fn<(n: number) => Promise<ReturnType<typeof page>>>(async (n) =>
      n === 1 ? page([1, 2], 1, 2) : page([3], 2, null),
    )
    const list = usePagedList(fetchPage)

    await list.reload()
    expect(list.items.value).toEqual([1, 2])
    expect(list.nextPage.value).toBe(2)

    await list.loadMore()
    expect(list.items.value).toEqual([1, 2, 3])
    expect(list.total.value).toBe(3)

    await list.loadMore()
    expect(fetchPage).toHaveBeenCalledTimes(2)
  })

  it('ignores a slower, older request', async () => {
    let resolveOld: (value: ReturnType<typeof page>) => void = () => {}
    const fetchPage = vi
      .fn<(n: number) => Promise<ReturnType<typeof page>>>()
      .mockReturnValueOnce(new Promise((resolve) => (resolveOld = resolve)))
      .mockResolvedValueOnce(page([9], 1, null))
    const list = usePagedList<number>(fetchPage)

    const old = list.reload()
    await list.reload()
    resolveOld(page([1], 1, null))
    await old

    expect(list.items.value).toEqual([9])
    expect(list.loading.value).toBe(false)
  })

  it('keeps the error', async () => {
    const list = usePagedList(
      vi.fn<(n: number) => Promise<ReturnType<typeof page>>>().mockRejectedValue(new Error('down')),
    )

    await list.reload()

    expect(list.error.value).toBeInstanceOf(Error)
    expect(list.loading.value).toBe(false)
  })
})
