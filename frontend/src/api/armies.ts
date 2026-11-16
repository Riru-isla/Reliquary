import { apiRequest } from './client'
import type { Photo } from './collection'
import type { Page } from './types'
import type { ProjectSummary } from './workbench'

// Armies (03-workbench, "Phase 03c"): projects grouped under a shared concept and
// palette ("Black Iyanden").

export interface ArmySummary {
  id: number
  name: string
  cover_url: string | null
  projects_count: number
  miniatures_count: number
  done_count: number
}

// A palette colour: a Paint Vault paint, or a free colour name ("cream") until one is
// picked, with an optional role ("main", "armour (Exodites)").
export interface PaletteEntry {
  id: number
  label: string | null
  role: string | null
  paint: {
    id: number
    name: string
    hex: string | null
    brand: string
    range: string | null
    owned_quantity: number
  } | null
}

export interface Army extends ArmySummary {
  concept: string | null
  palette: PaletteEntry[]
  projects: ProjectSummary[]
  photos: Photo[]
}

export interface PaletteInput {
  paint_id?: number | null
  label?: string | null
  role?: string | null
}

export interface ArmyInput {
  name?: string
  concept?: string | null
  palette?: PaletteInput[]
}

const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data)

export const listArmies = (page?: number) =>
  apiRequest<Page<ArmySummary>>('/armies', { query: { page } })
export const getArmy = (id: number) => data(apiRequest<{ data: Army }>(`/armies/${id}`))
export const createArmy = (army: ArmyInput) =>
  data(apiRequest<{ data: Army }>('/armies', { method: 'POST', body: { army } }))
export const updateArmy = (id: number, army: ArmyInput) =>
  data(apiRequest<{ data: Army }>(`/armies/${id}`, { method: 'PATCH', body: { army } }))
export const deleteArmy = (id: number) => apiRequest<void>(`/armies/${id}`, { method: 'DELETE' })
