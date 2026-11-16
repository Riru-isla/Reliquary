import type { RouteLocationRaw } from 'vue-router'
import { apiRequest, type RequestOptions } from './client'
import type { Photo } from './collection'
import type { Page } from './types'
import type { MiniatureStatus } from './workbench'

// Notes (03-workbench, "Phase 03b-1"): text, photos and a stage, attached to a
// project, kit, miniature or scheme part.

export type NoteSubjectType = 'project' | 'kit' | 'miniature' | 'scheme_part' | 'army'
export type NoteStatus = 'open' | 'converted' | 'archived'

export interface NoteSubject {
  type: NoteSubjectType
  id: number
}

export interface NotePaint {
  id: number
  name: string
  hex: string | null
  brand: string
  range: string | null
  owned_quantity: number
}

export interface NotePlace {
  army: { id: number; name: string } | null
  project: { id: number; name: string } | null
  kit: { id: number; name: string } | null
  miniature: { id: number; name: string } | null
  scheme_part: { id: number; name: string; scheme_id: number; scheme_name: string } | null
}

export interface Note {
  id: number
  subject: NoteSubject
  place: NotePlace
  stage: MiniatureStatus | null
  body: string | null
  status: NoteStatus
  recipe_id: number | null
  paints: NotePaint[]
  photos: Photo[]
  created_at: string
  updated_at: string
}

export interface NoteInput {
  body?: string | null
  stage?: MiniatureStatus | null
  status?: NoteStatus
  recipe_id?: number | null
  paint_ids?: number[]
  photo_ids?: number[]
}

export interface NoteFilters {
  q?: string
  project_id?: number
  kit_id?: number
  subject_type?: NoteSubjectType
  subject_id?: number
  stage?: MiniatureStatus
  status?: NoteStatus
  page?: number
  per_page?: number
}

const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data)

export const listNotes = (filters: NoteFilters = {}) =>
  apiRequest<Page<Note>>('/notes', { query: filters as RequestOptions['query'] })
export const getNote = (id: number) => data(apiRequest<{ data: Note }>(`/notes/${id}`))
export const createNote = (subject: NoteSubject, note: NoteInput) =>
  data(
    apiRequest<{ data: Note }>('/notes', {
      method: 'POST',
      body: { note: { subject_type: subject.type, subject_id: subject.id, ...note } },
    }),
  )
export const updateNote = (id: number, note: NoteInput) =>
  data(apiRequest<{ data: Note }>(`/notes/${id}`, { method: 'PATCH', body: { note } }))
export const deleteNote = (id: number) => apiRequest<void>(`/notes/${id}`, { method: 'DELETE' })

// Where a note belongs, most specific first ("Sergeant · Cohort Pikeman · Brass Legion").
export function notePlaceParts(place: NotePlace): string[] {
  if (place.scheme_part) return [place.scheme_part.name, place.scheme_part.scheme_name]
  return [place.miniature?.name, place.kit?.name, place.project?.name, place.army?.name].filter(
    (part): part is string => Boolean(part),
  )
}

// The screen a note's place opens: the miniature's page, the kit, the project, or the
// scheme part in the scheme editor.
export function notePlaceRoute(note: Note): RouteLocationRaw {
  const { place } = note
  if (place.scheme_part) {
    return {
      name: 'scheme',
      params: { id: place.scheme_part.scheme_id },
      query: { part: place.scheme_part.id },
    }
  }
  if (place.miniature && place.kit) {
    return { name: 'miniature', params: { kitId: place.kit.id, id: place.miniature.id } }
  }
  if (place.kit) return { name: 'kit', params: { id: place.kit.id } }
  if (place.project) return { name: 'project', params: { id: place.project.id } }
  return { name: 'army', params: { id: place.army!.id } }
}
