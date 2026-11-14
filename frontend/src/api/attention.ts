import { apiRequest } from './client'
import type { MissingField } from './collection'

// What needs my attention, for the bell (01-collection, "attention bell").
export type AttentionSectionKey = 'models'

export interface AttentionItem {
  id: number
  name: string
  missing_fields: MissingField[]
}

export interface AttentionSection {
  key: AttentionSectionKey
  total: number
  items: AttentionItem[]
}

export interface Attention {
  total: number
  sections: AttentionSection[]
}

export const getAttention = () =>
  apiRequest<{ data: Attention }>('/attention').then((response) => response.data)
