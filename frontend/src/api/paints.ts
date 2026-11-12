import { apiRequest, fetchAll } from './client'
import type { Page } from './types'

// Types and calls for module 02 (Paint Vault). Shapes match the Rails serializers.

export interface Reference {
  id: number
  name: string
}

export interface PaintBrand {
  id: number
  name: string
}

export interface PaintRange extends PaintBrand {
  brand_id: number
}

export type PaintType = PaintBrand

export interface Paint {
  id: number
  name: string
  manufacturer_code: string | null
  barcode: string | null
  hex: string | null
  brand: Reference
  range: Reference | null
  type: Reference | null
  owned: { stock_id: number; quantity: number; notes: string | null } | null
  wishlist: { stock_id: number; notes: string | null } | null
}

export type StockState = 'owned' | 'wishlist'

export interface Stock {
  id: number
  state: StockState
  quantity: number
  notes: string | null
  paint: Paint
}

export interface PaintFilters {
  q?: string
  brand_id?: number
  range_id?: number
  type_id?: number
  state?: StockState
  page?: number
}

export interface PaintInput {
  name?: string
  manufacturer_code?: string | null
  barcode?: string | null
  hex?: string | null
  paint_brand_id?: number | null
  paint_range_id?: number | null
  paint_type_id?: number | null
}

export interface ImportRowError {
  line: number
  code: string
  details?: Record<string, unknown>
}

export interface PaintImport {
  id: number
  filename: string
  rows_total: number
  paints_created: number
  paints_updated: number
  owned_set: number
  row_errors: ImportRowError[]
  created_at: string
}

type Query = Record<string, string | number | undefined>
const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data)

// Brands, ranges, types
export const listBrands = () => fetchAll<PaintBrand>('/paint_brands')
export const listRanges = () => fetchAll<PaintRange>('/paint_ranges')
export const listTypes = () => fetchAll<PaintType>('/paint_types')
export const createBrand = (name: string) =>
  data(
    apiRequest<{ data: PaintBrand }>('/paint_brands', {
      method: 'POST',
      body: { paint_brand: { name } },
    }),
  )
export const createRange = (name: string, brandId: number) =>
  data(
    apiRequest<{ data: PaintRange }>('/paint_ranges', {
      method: 'POST',
      body: { paint_range: { name, paint_brand_id: brandId } },
    }),
  )
export const createType = (name: string) =>
  data(
    apiRequest<{ data: PaintType }>('/paint_types', {
      method: 'POST',
      body: { paint_type: { name } },
    }),
  )

export type CatalogKind = 'brand' | 'range' | 'type'
const catalogPaths: Record<CatalogKind, { path: string; key: string }> = {
  brand: { path: '/paint_brands', key: 'paint_brand' },
  range: { path: '/paint_ranges', key: 'paint_range' },
  type: { path: '/paint_types', key: 'paint_type' },
}
export const renameCatalogEntry = (kind: CatalogKind, id: number, name: string) =>
  data(
    apiRequest<{ data: PaintBrand }>(`${catalogPaths[kind].path}/${id}`, {
      method: 'PATCH',
      body: { [catalogPaths[kind].key]: { name } },
    }),
  )
export const deleteCatalogEntry = (kind: CatalogKind, id: number) =>
  apiRequest<void>(`${catalogPaths[kind].path}/${id}`, { method: 'DELETE' })

// Paints
export const listPaints = (filters: PaintFilters = {}) =>
  apiRequest<Page<Paint>>('/paints', { query: filters as Query })
export const getPaint = (id: number) => data(apiRequest<{ data: Paint }>(`/paints/${id}`))
export const createPaint = (paint: PaintInput) =>
  data(apiRequest<{ data: Paint }>('/paints', { method: 'POST', body: { paint } }))
export const updatePaint = (id: number, paint: PaintInput) =>
  data(apiRequest<{ data: Paint }>(`/paints/${id}`, { method: 'PATCH', body: { paint } }))
export const deletePaint = (id: number) => apiRequest<void>(`/paints/${id}`, { method: 'DELETE' })

// Stock
export const listStock = (state?: StockState, page?: number) =>
  apiRequest<Page<Stock>>('/paint_stock', { query: { state, page } })
export const addStock = (paintId: number, state: StockState, quantity?: number) =>
  apiRequest<{ data: Stock; meta: { already_owned: number } }>('/paint_stock', {
    method: 'POST',
    body: { paint_stock: { paint_id: paintId, state, quantity } },
  })
export const updateStock = (id: number, stock: { quantity?: number; notes?: string | null }) =>
  data(
    apiRequest<{ data: Stock }>(`/paint_stock/${id}`, {
      method: 'PATCH',
      body: { paint_stock: stock },
    }),
  )
export const removeFromWishlist = (stockId: number) =>
  apiRequest<void>(`/paint_stock/${stockId}`, { method: 'DELETE' })
export const markBought = (stockId: number) =>
  data(apiRequest<{ data: Stock }>(`/paint_stock/${stockId}/bought`, { method: 'POST' }))

// Import
export const SAMPLE_CSV_URL = '/api/v1/paint_imports/sample.csv'
export function importPaints(file: File) {
  const form = new FormData()
  form.append('file', file)
  return data(apiRequest<{ data: PaintImport }>('/paint_imports', { method: 'POST', body: form }))
}
