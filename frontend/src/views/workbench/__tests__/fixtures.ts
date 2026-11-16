import type { Miniature, PaintingView, ProjectDetail, Recipe, Scheme } from '@/api/workbench'
import type { Photo } from '@/api/collection'
import type { Note } from '@/api/notes'

export const page = <T>(data: T[], next: number | null = null) => ({
  data,
  meta: { page: 1, per_page: 25, total: data.length, next },
})

export const RECIPE: Recipe = {
  id: 7,
  name: 'Brass armour',
  notes: null,
  version_number: 1,
  tags: [],
  steps: [
    {
      id: 1,
      position: 1,
      description: 'Base',
      mix_unit: null,
      notes: null,
      paints: [
        {
          amount: null,
          paint: {
            id: 50,
            name: 'Old Brass',
            hex: '#B5A642',
            manufacturer_code: 'NW-55',
            brand: 'Northwind',
            range: null,
            owned_quantity: 1,
          },
        },
      ],
    },
    {
      id: 2,
      position: 2,
      description: 'Highlight mix',
      mix_unit: 'drops',
      notes: 'Thin',
      paints: [
        {
          amount: 2,
          paint: {
            id: 50,
            name: 'Old Brass',
            hex: '#B5A642',
            manufacturer_code: 'NW-55',
            brand: 'Northwind',
            range: null,
            owned_quantity: 1,
          },
        },
        {
          amount: 1,
          paint: {
            id: 51,
            name: 'Bone White',
            hex: '#EDE6D6',
            manufacturer_code: 'AC-001',
            brand: 'Acme',
            range: 'Core',
            owned_quantity: 0,
          },
        },
      ],
    },
  ],
}

const photo = (
  id: number,
  pins: { id: number; scheme_part_id: number; x: number; y: number }[] = [],
) => ({
  id,
  caption: null,
  stage: null,
  taken_at: null,
  urls: { thumb: `/t${id}.jpg`, medium: `/m${id}.jpg`, full: `/f${id}.jpg` },
  pins,
})

export const SCHEME: Scheme = {
  id: 3,
  name: 'Third Cohort',
  notes: null,
  version_number: 1,
  catalog_item: { id: 9, name: 'Pikeman' },
  root_part_id: 100,
  parts: [
    {
      id: 100,
      parent_id: null,
      name: 'Pikeman',
      position: 0,
      notes: null,
      recipe: null,
      photos: [photo(1, [{ id: 1, scheme_part_id: 101, x: 0.3, y: 0.4 }])],
    },
    {
      id: 101,
      parent_id: 100,
      name: 'Armour',
      position: 1,
      notes: null,
      recipe: RECIPE,
      photos: [],
    },
    {
      id: 102,
      parent_id: 100,
      name: 'Cloak',
      position: 2,
      notes: null,
      recipe: null,
      photos: [photo(2)],
    },
    { id: 103, parent_id: 102, name: 'Lining', position: 1, notes: null, recipe: null, photos: [] },
  ],
}

export const miniature = (
  id: number,
  status: Miniature['status'] = 'in_box',
  name = `#${id}`,
): Miniature => ({
  id,
  project_item_id: 20,
  name,
  status,
  finished_at: null,
  scheme: null,
  photos: [],
})

export const KIT: PaintingView = {
  army: null,
  id: 20,
  project_id: 30,
  name: 'Pikeman',
  own_name: null,
  catalog_item: { id: 9, name: 'Pikeman' },
  quantity: 3,
  scheme: SCHEME,
  thumbnail_url: null,
  status_counts: { in_box: 1, assembled: 0, primed: 1, wip: 0, done: 1 },
  removable: false,
  project: { id: 30, name: 'Brass Legion' },
  available_schemes: [
    { id: 3, name: 'Third Cohort', version_number: 1, catalog_item: { id: 9, name: 'Pikeman' } },
  ],
  miniatures: [miniature(1, 'done', 'Sergeant'), miniature(2, 'primed'), miniature(3)],
  photos: [photo(5)],
}

export const PROJECT: ProjectDetail = {
  army: null,
  id: 30,
  name: 'Brass Legion',
  status: 'started',
  started_at: '2026-10-01',
  finished_at: null,
  last_activity_at: '2026-11-12T10:00:00Z',
  cover_url: null,
  miniatures_count: 4,
  done_count: 1,
  tags: [],
  notes: 'Ten pikemen',
  cover_photo_id: null,
  photos: [photo(6)],
  items: [
    {
      id: 20,
      project_id: 30,
      name: 'Pikeman',
      own_name: null,
      catalog_item: { id: 9, name: 'Pikeman' },
      quantity: 3,
      scheme: null,
      thumbnail_url: null,
      status_counts: { in_box: 1, assembled: 0, primed: 1, wip: 0, done: 1 },
      removable: false,
      miniatures: [
        { id: 101, name: 'Sergeant', status: 'done', thumbnail_url: '/sergeant.jpg' },
        { id: 102, name: '#2', status: 'primed', thumbnail_url: null },
        { id: 103, name: '#3', status: 'in_box', thumbnail_url: null },
      ],
    },
    {
      id: 21,
      project_id: 30,
      name: 'Marshal',
      own_name: null,
      catalog_item: { id: 10, name: 'Marshal' },
      quantity: 1,
      scheme: null,
      thumbnail_url: null,
      status_counts: { in_box: 0, assembled: 0, primed: 0, wip: 0, done: 1 },
      removable: false,
      miniatures: [{ id: 104, name: 'Marshal', status: 'done', thumbnail_url: null }],
    },
  ],
}

// Notes (03b-1)
export const notePhoto = (id: number, stage: Photo['stage'] = null): Photo => ({
  id,
  caption: null,
  stage,
  taken_at: null,
  urls: { thumb: `/t${id}.jpg`, medium: `/m${id}.jpg`, full: `/f${id}.jpg` },
})

export const note = (id: number, overrides: Partial<Note> = {}): Note => ({
  id,
  subject: { type: 'miniature', id: 1 },
  place: {
    army: null,
    project: { id: 30, name: 'Brass Legion' },
    kit: { id: 20, name: 'Pikeman' },
    miniature: { id: 1, name: 'Sergeant' },
    scheme_part: null,
  },
  stage: 'assembled',
  body: 'Head 45, plasma pistol and power fist',
  status: 'open',
  recipe_id: null,
  paints: [],
  photos: [],
  created_at: '2026-11-15T10:00:00Z',
  updated_at: '2026-11-15T10:00:00Z',
  ...overrides,
})
