import type { Paint, Stock } from '@/api/paints'

export const page = <T>(data: T[], next: number | null = null) => ({
  data,
  meta: { page: 1, per_page: 25, total: data.length, next },
})

export const PAINT: Paint = {
  id: 1,
  name: 'Bone White',
  manufacturer_code: 'AC-001',
  barcode: '8400001',
  hex: '#EDE6D6',
  brand: { id: 10, name: 'Acme Paints' },
  range: { id: 20, name: 'Core' },
  type: { id: 30, name: 'Base' },
  owned: { stock_id: 100, quantity: 2, notes: null },
  wishlist: null,
}

export const PLAIN: Paint = {
  ...PAINT,
  id: 2,
  name: 'Parchment',
  manufacturer_code: null,
  barcode: null,
  hex: null,
  range: null,
  type: null,
  owned: null,
  wishlist: { stock_id: 200, notes: null },
}

export const stock = (paint: Paint, id: number, state: Stock['state'] = 'wishlist'): Stock => ({
  id,
  state,
  quantity: 1,
  notes: null,
  paint,
})
