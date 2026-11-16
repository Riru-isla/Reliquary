import { apiRequest, fetchAll } from './client'
import type { Page } from './types'

// Types and calls for module 01 (Collection). Shapes match the Rails serializers.

export const KINDS = [
  'character',
  'infantry',
  'cavalry',
  'vehicle',
  'monster',
  'terrain',
  'other',
] as const
export type Kind = (typeof KINDS)[number]

export const PHOTO_STAGES = ['in_box', 'assembled', 'primed', 'wip', 'done'] as const
export type PhotoStage = (typeof PHOTO_STAGES)[number]

export interface Reference {
  id: number
  name: string
}

export interface Game {
  id: number
  name: string
  aliases: string[]
}

export interface Faction extends Game {
  game_id: number
}

export interface Subfaction extends Game {
  faction_id: number
  game_id: number
}

export interface Tag {
  id: number
  name: string
}

export interface Photo {
  id: number
  caption: string | null
  stage: PhotoStage | null
  taken_at: string | null
  urls: { thumb: string; medium: string; full: string }
}

export type MissingField = 'name' | 'photo' | 'game' | 'faction'

export interface CatalogItem {
  id: number
  name: string
  kind: Kind | null
  status: 'stub' | 'reviewed'
  created_via: string
  reviewed_at: string | null
  game: Reference | null
  faction: Reference | null
  subfaction: Reference | null
  tags: Tag[]
  missing_fields: MissingField[]
  thumbnail_url: string | null
}

export interface OwnedItem {
  id: number
  catalog_item_id: number
  product: Reference | null
  quantity: number
  acquired_at: string | null
  notes: string | null
  discarded: boolean
}

export interface CatalogItemDetail extends CatalogItem {
  properties: Record<string, unknown>
  photos: Photo[]
  owned_total: number
  purchases: OwnedItem[]
  boxes: { id: number; name: string; quantity: number }[]
}

export interface OwnedSummaryRow {
  catalog_item_id: number
  name: string
  kind: Kind | null
  game: Reference | null
  faction: Reference | null
  subfaction: Reference | null
  owned_total: number
  thumbnail_url: string | null
}

export interface ProductContent {
  id: number
  quantity: number
  catalog_item: { id: number; name: string; status: 'stub' | 'reviewed' }
}

export interface Product {
  id: number
  name: string
  sku: string | null
  source_url: string | null
  properties: Record<string, unknown>
  last_verified_at: string | null
  contents: ProductContent[]
  models_count: number
  photos: Photo[]
  thumbnail_url: string | null
}

export interface CatalogFilters {
  game_id?: number
  faction_id?: number
  subfaction_id?: number
  kind?: Kind
  tag?: number
  status?: 'stub' | 'reviewed'
  q?: string
  page?: number
}

export interface CatalogItemInput {
  name?: string
  kind?: Kind | null
  game_id?: number | null
  faction_id?: number | null
  subfaction_id?: number | null
  tag_names?: string[]
}

export interface ProductInput {
  name?: string
  sku?: string | null
  source_url?: string | null
  contents?: { catalog_item_id: number; quantity: number }[]
}

type Query = Record<string, string | number | undefined>
const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data)

// Games, factions, subfactions
export const listGames = () => fetchAll<Game>('/games')
export const listFactions = () => fetchAll<Faction>('/factions')
export const listSubfactions = () => fetchAll<Subfaction>('/subfactions')
export const createGame = (game: { name: string; aliases?: string[] }) =>
  data(apiRequest<{ data: Game }>('/games', { method: 'POST', body: { game } }))
export const updateGame = (id: number, game: { name?: string; aliases?: string[] }) =>
  data(apiRequest<{ data: Game }>(`/games/${id}`, { method: 'PATCH', body: { game } }))
export const deleteGame = (id: number) => apiRequest<void>(`/games/${id}`, { method: 'DELETE' })
export const createFaction = (faction: { name: string; game_id: number }) =>
  data(apiRequest<{ data: Faction }>('/factions', { method: 'POST', body: { faction } }))
export const updateFaction = (id: number, faction: { name?: string; aliases?: string[] }) =>
  data(apiRequest<{ data: Faction }>(`/factions/${id}`, { method: 'PATCH', body: { faction } }))
export const deleteFaction = (id: number) =>
  apiRequest<void>(`/factions/${id}`, { method: 'DELETE' })

export interface SubfactionInput {
  name: string
  faction_id?: number
  faction?: { name: string; game_id?: number; game?: { name: string } }
}
export const createSubfaction = (subfaction: SubfactionInput) =>
  data(apiRequest<{ data: Subfaction }>('/subfactions', { method: 'POST', body: { subfaction } }))
export const updateSubfaction = (id: number, subfaction: { name?: string; aliases?: string[] }) =>
  data(
    apiRequest<{ data: Subfaction }>(`/subfactions/${id}`, {
      method: 'PATCH',
      body: { subfaction },
    }),
  )
export const deleteSubfaction = (id: number) =>
  apiRequest<void>(`/subfactions/${id}`, { method: 'DELETE' })

// Tags
export const searchTags = (q: string) =>
  apiRequest<Page<Tag>>('/tags', { query: { q } }).then((page) => page.data)

// Models
export const listCatalogItems = (filters: CatalogFilters = {}) =>
  apiRequest<Page<CatalogItem>>('/catalog_items', { query: filters as Query })
export const getCatalogItem = (id: number) =>
  data(apiRequest<{ data: CatalogItemDetail }>(`/catalog_items/${id}`))
export const createCatalogItem = (catalog_item: CatalogItemInput) =>
  data(
    apiRequest<{ data: CatalogItemDetail }>('/catalog_items', {
      method: 'POST',
      body: { catalog_item },
    }),
  )
export const updateCatalogItem = (id: number, catalog_item: CatalogItemInput) =>
  data(
    apiRequest<{ data: CatalogItemDetail }>(`/catalog_items/${id}`, {
      method: 'PATCH',
      body: { catalog_item },
    }),
  )
export const deleteCatalogItem = (id: number) =>
  apiRequest<void>(`/catalog_items/${id}`, { method: 'DELETE' })

// Owned
export const listOwnedSummary = (filters: CatalogFilters = {}) =>
  apiRequest<Page<OwnedSummaryRow>>('/owned_summary', { query: filters as Query })
export const createOwnedItem = (owned_item: {
  catalog_item_id: number
  quantity: number
  acquired_at?: string
  notes?: string
}) =>
  data(apiRequest<{ data: OwnedItem }>('/owned_items', { method: 'POST', body: { owned_item } }))
export const removeOwnedItem = (id: number, quantity: number, reason?: string) =>
  data(
    apiRequest<{ data: OwnedItem }>(`/owned_items/${id}/remove`, {
      method: 'POST',
      body: { quantity, reason },
    }),
  )

// Boxes
export const listProducts = (q?: string, page?: number) =>
  apiRequest<Page<Product>>('/products', { query: { q, page } })
export const getProduct = (id: number) => data(apiRequest<{ data: Product }>(`/products/${id}`))
export const createProduct = (product: ProductInput) =>
  data(apiRequest<{ data: Product }>('/products', { method: 'POST', body: { product } }))
export const updateProduct = (id: number, product: ProductInput) =>
  data(apiRequest<{ data: Product }>(`/products/${id}`, { method: 'PATCH', body: { product } }))
export const deleteProduct = (id: number) =>
  apiRequest<void>(`/products/${id}`, { method: 'DELETE' })
export const acquireProduct = (id: number, acquiredAt: string) =>
  data(
    apiRequest<{ data: OwnedItem[] }>(`/products/${id}/acquire`, {
      method: 'POST',
      body: { acquired_at: acquiredAt },
    }),
  )

// Photos
// Records a photo can be linked to (models and boxes here; projects, kits, scheme
// parts and miniatures in the Workbench).
export type PhotoSubject =
  'CatalogItem' | 'Product' | 'Project' | 'ProjectItem' | 'SchemePart' | 'Miniature' | 'Army'

// `stage` (a miniature status) dates the photo in a miniature's timeline.
export function uploadPhoto(
  subjectType: PhotoSubject,
  subjectId: number,
  file: File,
  stage?: string | null,
) {
  const form = new FormData()
  form.append('file', file)
  form.append('subject_type', subjectType)
  form.append('subject_id', String(subjectId))
  if (stage) form.append('stage', stage)
  return data(apiRequest<{ data: Photo }>('/photos', { method: 'POST', body: form }))
}
export const deletePhoto = (id: number) => apiRequest<void>(`/photos/${id}`, { method: 'DELETE' })
