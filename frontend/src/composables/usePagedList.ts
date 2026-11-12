import { ref, shallowRef } from 'vue'
import type { Page } from '@/api/types'

// A list loaded page by page ("Load more"), restarting when filters change.
export function usePagedList<T>(fetchPage: (page: number) => Promise<Page<T>>) {
  const items = shallowRef<T[]>([])
  const total = ref(0)
  const nextPage = ref<number | null>(null)
  const loading = ref(false)
  const error = ref<unknown>(null)
  let request = 0

  async function load(page: number) {
    const current = ++request
    loading.value = true
    error.value = null
    try {
      const response = await fetchPage(page)
      if (current !== request) return // a newer request replaced this one
      items.value = page === 1 ? response.data : [...items.value, ...response.data]
      total.value = response.meta.total
      nextPage.value = response.meta.next
    } catch (caught) {
      if (current === request) error.value = caught
    } finally {
      if (current === request) loading.value = false
    }
  }

  const reload = () => load(1)
  const loadMore = () => (nextPage.value ? load(nextPage.value) : Promise.resolve())

  return { items, total, nextPage, loading, error, reload, loadMore }
}
