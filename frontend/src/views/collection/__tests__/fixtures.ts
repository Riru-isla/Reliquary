import type { CatalogItemDetail, OwnedSummaryRow, Product } from '@/api/collection'

export const page = <T>(data: T[], next: number | null = null) => ({
  data,
  meta: { page: 1, per_page: 25, total: data.length, next },
})

export const MODEL: CatalogItemDetail = {
  id: 5,
  name: 'Rider',
  kind: 'cavalry',
  status: 'stub',
  created_via: 'manual',
  reviewed_at: null,
  game: { id: 1, name: 'Infinity' },
  faction: { id: 10, name: 'PanOceania' },
  subfaction: null,
  tags: [{ id: 3, name: 'display' }],
  missing_fields: ['photo'],
  thumbnail_url: null,
  properties: {},
  photos: [],
  owned_total: 3,
  purchases: [
    {
      id: 41,
      catalog_item_id: 5,
      product: { id: 7, name: 'Starter' },
      quantity: 2,
      acquired_at: '2026-11-01',
      notes: null,
      discarded: false,
    },
    {
      id: 42,
      catalog_item_id: 5,
      product: null,
      quantity: 1,
      acquired_at: null,
      notes: 'Gift',
      discarded: false,
    },
  ],
  boxes: [{ id: 7, name: 'Starter', quantity: 2 }],
}

export const OWNED_ROW: OwnedSummaryRow = {
  catalog_item_id: 5,
  name: 'Rider',
  kind: 'cavalry',
  game: { id: 1, name: 'Infinity' },
  faction: { id: 10, name: 'PanOceania' },
  subfaction: { id: 20, name: 'Military Orders' },
  owned_total: 3,
  thumbnail_url: '/thumb.jpg',
}

export const BOX: Product = {
  id: 7,
  name: 'Starter',
  sku: 'ST-1',
  source_url: 'https://example.com/starter',
  properties: {},
  last_verified_at: null,
  contents: [
    { id: 1, quantity: 2, catalog_item: { id: 5, name: 'Rider', status: 'stub' } },
    { id: 2, quantity: 1, catalog_item: { id: 6, name: 'Banner', status: 'reviewed' } },
  ],
  models_count: 3,
  photos: [],
  thumbnail_url: null,
}
