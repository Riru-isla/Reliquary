import { apiRequest } from './client'
import type { Photo, Reference, Tag } from './collection'
import type { Paint } from './paints'
import type { Page } from './types'

// Types and calls for module 03 (Workbench), phase 03a.

export const MINIATURE_STATUSES = ['in_box', 'assembled', 'primed', 'wip', 'done'] as const
export type MiniatureStatus = (typeof MINIATURE_STATUSES)[number]
export const PROJECT_STATUSES = ['planned', 'started', 'done'] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]
export type MixUnit = 'drops' | 'parts' | 'percent'

export interface ProjectSummary {
  id: number
  name: string
  status: ProjectStatus
  army: Reference | null
  started_at: string | null
  finished_at: string | null
  last_activity_at: string
  cover_url: string | null
  miniatures_count: number
  done_count: number
  tags: Tag[]
}

export interface ProjectItem {
  id: number
  project_id: number
  name: string // its own name, or its model's
  own_name: string | null
  catalog_item: Reference
  quantity: number
  scheme: Reference | null
  thumbnail_url: string | null
  status_counts: Record<MiniatureStatus, number>
  removable: boolean
}

// A miniature as a small card on the project screen (opens it on the painting screen).
export interface MiniatureCard {
  id: number
  name: string
  status: MiniatureStatus
  thumbnail_url: string | null
}

export interface ProjectDetail extends ProjectSummary {
  notes: string | null
  cover_photo_id: number | null
  photos: Photo[]
  items: (ProjectItem & { miniatures: MiniatureCard[] })[]
}

export interface Miniature {
  id: number
  project_item_id: number
  name: string
  status: MiniatureStatus
  finished_at: string | null
  scheme: Reference | null
  photos: Photo[]
}

export interface StepPaint {
  amount: number | null
  paint: {
    id: number
    name: string
    hex: string | null
    manufacturer_code: string | null
    brand: string
    range: string | null
    owned_quantity: number
  }
}

export interface RecipeStep {
  id: number
  position: number
  description: string | null
  mix_unit: MixUnit | null
  notes: string | null
  paints: StepPaint[]
}

export interface Recipe {
  id: number
  name: string
  notes: string | null
  version_number: number
  tags: Tag[]
  steps: RecipeStep[]
}

export interface Pin {
  id: number
  scheme_part_id: number
  x: number
  y: number
}

export interface PartPhoto extends Photo {
  pins: Pin[]
}

export interface SchemePart {
  id: number
  parent_id: number | null
  name: string
  position: number
  notes: string | null
  recipe: Recipe | null
  photos: PartPhoto[]
}

export interface Scheme {
  id: number
  name: string
  notes: string | null
  version_number: number
  catalog_item: Reference
  root_part_id: number
  parts: SchemePart[]
}

export interface SchemeSummary {
  id: number
  name: string
  version_number: number
  catalog_item: Reference
}

export interface PaintingView extends ProjectItem {
  project: Reference
  army: Reference | null
  scheme: Scheme | null
  available_schemes: SchemeSummary[]
  miniatures: Miniature[]
  photos: Photo[]
}

export interface ProjectInput {
  name?: string
  army_id?: number | null
  notes?: string | null
  status?: ProjectStatus
  started_at?: string | null
  finished_at?: string | null
  cover_photo_id?: number | null
  tag_names?: string[]
}

export interface StepInput {
  description?: string | null
  mix_unit?: MixUnit | null
  notes?: string | null
  paints: { paint_id: number; amount?: number | null }[]
}

export interface RecipeInput {
  name?: string
  notes?: string | null
  tag_names?: string[]
  steps?: StepInput[]
}

const data = <T>(promise: Promise<{ data: T }>) => promise.then((response) => response.data)

// Projects
export const listProjects = (status?: 'active' | 'planned' | 'done', page?: number) =>
  apiRequest<Page<ProjectSummary>>('/painting_projects', { query: { status, page } })
export const getProject = (id: number) =>
  data(apiRequest<{ data: ProjectDetail }>(`/painting_projects/${id}`))
export const createProject = (painting_project: ProjectInput, fromProductId?: number | null) =>
  data(
    apiRequest<{ data: ProjectDetail }>('/painting_projects', {
      method: 'POST',
      body: { painting_project, from_product_id: fromProductId ?? undefined },
    }),
  )
// Photos that could be the project's cover, from the project, its kits, its models
// and the boxes containing them (03-workbench, "Project cover photo").
export interface CoverOption {
  source: 'project' | 'kit' | 'miniature' | 'model' | 'box'
  source_name: string
  photo: Photo
}
export const getCoverOptions = (id: number) =>
  data(apiRequest<{ data: CoverOption[] }>(`/painting_projects/${id}/cover_options`))

export const updateProject = (id: number, painting_project: ProjectInput) =>
  data(
    apiRequest<{ data: ProjectDetail }>(`/painting_projects/${id}`, {
      method: 'PATCH',
      body: { painting_project },
    }),
  )
export const deleteProject = (id: number) =>
  apiRequest<void>(`/painting_projects/${id}`, { method: 'DELETE' })
export const addKits = (
  projectId: number,
  input: {
    catalog_item_id: number
    quantity: number
    mode: 'squad' | 'individual'
    scheme_id?: number | null
  },
) =>
  data(
    apiRequest<{ data: ProjectItem[] }>(`/painting_projects/${projectId}/items`, {
      method: 'POST',
      body: input,
    }),
  )

// Kits and miniatures
export const getPaintingView = (itemId: number) =>
  data(apiRequest<{ data: PaintingView }>(`/project_items/${itemId}`))
// A kit's own name ("Command group"); null goes back to the model's name.
export const renameKit = (itemId: number, name: string | null) =>
  data(
    apiRequest<{ data: ProjectItem }>(`/project_items/${itemId}`, {
      method: 'PATCH',
      body: { project_item: { name } },
    }),
  )
export const setKitScheme = (itemId: number, schemeId: number | null) =>
  data(
    apiRequest<{ data: ProjectItem }>(`/project_items/${itemId}`, {
      method: 'PATCH',
      body: { project_item: { scheme_id: schemeId } },
    }),
  )
export const removeKit = (itemId: number) =>
  apiRequest<void>(`/project_items/${itemId}`, { method: 'DELETE' })
export const addMiniatures = (itemId: number, count: number) =>
  data(
    apiRequest<{ data: ProjectItem }>(`/project_items/${itemId}/miniatures`, {
      method: 'POST',
      body: { count },
    }),
  )
export const updateMiniature = (
  id: number,
  project_miniature: { name?: string; scheme_id?: number | null },
) =>
  data(
    apiRequest<{ data: Miniature }>(`/project_miniatures/${id}`, {
      method: 'PATCH',
      body: { project_miniature },
    }),
  )
export interface MiniatureHistory {
  from_status: MiniatureStatus | null
  to_status: MiniatureStatus
  changed_at: string
}
// The miniature page (03b-1 review): the miniature with its history, where it belongs
// and the schemes it could use.
export interface MiniatureDetail extends Miniature {
  history: MiniatureHistory[]
  kit: { id: number; name: string; scheme: Reference | null }
  project: Reference
  army: Reference | null
  available_schemes: SchemeSummary[]
}

export const getMiniature = (id: number) =>
  data(apiRequest<{ data: MiniatureDetail }>(`/project_miniatures/${id}`))
export const removeMiniature = (id: number) =>
  apiRequest<void>(`/project_miniatures/${id}`, { method: 'DELETE' })
export const setMiniatureStatus = (ids: number[], status: MiniatureStatus) =>
  data(
    apiRequest<{ data: Miniature[] }>('/project_miniatures/status', {
      method: 'POST',
      body: { ids, status },
    }),
  )

// Schemes, parts, pins
export const listSchemes = (catalogItemId: number) =>
  apiRequest<Page<SchemeSummary>>('/schemes', { query: { catalog_item_id: catalogItemId } }).then(
    (p) => p.data,
  )
export const getScheme = (id: number) => data(apiRequest<{ data: Scheme }>(`/schemes/${id}`))
export const createScheme = (scheme: {
  catalog_item_id: number
  name: string
  notes?: string | null
}) => data(apiRequest<{ data: Scheme }>('/schemes', { method: 'POST', body: { scheme } }))
export const updateScheme = (id: number, scheme: { name?: string; notes?: string | null }) =>
  data(apiRequest<{ data: Scheme }>(`/schemes/${id}`, { method: 'PATCH', body: { scheme } }))
export const schemeMissingPaints = (id: number) =>
  data(apiRequest<{ data: Paint[] }>(`/schemes/${id}/missing_paints`))
export const createPart = (part: { scheme_id: number; name: string; parent_id?: number | null }) =>
  data(
    apiRequest<{ data: { id: number } }>('/scheme_parts', {
      method: 'POST',
      body: { scheme_part: part },
    }),
  )
export const updatePart = (
  id: number,
  part: {
    name?: string
    parent_id?: number
    position?: number
    recipe_id?: number | null
    notes?: string | null
  },
) =>
  data(
    apiRequest<{ data: { id: number } }>(`/scheme_parts/${id}`, {
      method: 'PATCH',
      body: { scheme_part: part },
    }),
  )
export const deletePart = (id: number) =>
  apiRequest<void>(`/scheme_parts/${id}`, { method: 'DELETE' })
export const placePin = (pin: { photo_id: number; scheme_part_id: number; x: number; y: number }) =>
  data(apiRequest<{ data: Pin }>('/part_pins', { method: 'POST', body: { part_pin: pin } }))
export const deletePin = (id: number) => apiRequest<void>(`/part_pins/${id}`, { method: 'DELETE' })

// Recipes
export const listRecipes = (q?: string, page?: number) =>
  apiRequest<Page<Recipe>>('/recipes', { query: { q, page } })
export const getRecipe = (id: number) => data(apiRequest<{ data: Recipe }>(`/recipes/${id}`))
export const createRecipe = (recipe: RecipeInput) =>
  data(apiRequest<{ data: Recipe }>('/recipes', { method: 'POST', body: { recipe } }))
export const updateRecipe = (id: number, recipe: RecipeInput) =>
  data(apiRequest<{ data: Recipe }>(`/recipes/${id}`, { method: 'PATCH', body: { recipe } }))
export const deleteRecipe = (id: number) => apiRequest<void>(`/recipes/${id}`, { method: 'DELETE' })
export const recipeMissingPaints = (id: number) =>
  data(apiRequest<{ data: Paint[] }>(`/recipes/${id}/missing_paints`))

// Missing paints → wishlist in one request
export const addPaintsToWishlist = (paintIds: number[]) =>
  data(
    apiRequest<{ data: { added: number; already_on_wishlist: number } }>('/paint_stock/wishlist', {
      method: 'POST',
      body: { paint_ids: paintIds },
    }),
  )
