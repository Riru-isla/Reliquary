import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '@/api/paints'
import type { PaintBrand, PaintRange, PaintType } from '@/api/paints'

const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name)

// Paint brands, ranges and types, loaded once and shared by pickers and filters.
export const usePaintCatalogStore = defineStore('paintCatalog', () => {
  const brands = ref<PaintBrand[]>([])
  const ranges = ref<PaintRange[]>([])
  const types = ref<PaintType[]>([])
  const loaded = ref(false)

  async function load(force = false) {
    if (loaded.value && !force) return
    const [b, r, t] = await Promise.all([api.listBrands(), api.listRanges(), api.listTypes()])
    brands.value = b
    ranges.value = r
    types.value = t
    loaded.value = true
  }

  const rangesOf = (brandId: number | null | undefined) =>
    ranges.value.filter((range) => range.brand_id === brandId).sort(byName)

  async function createBrand(name: string) {
    const brand = await api.createBrand(name)
    brands.value = [...brands.value, brand]
    return brand
  }

  async function createRange(name: string, brandId: number) {
    const range = await api.createRange(name, brandId)
    ranges.value = [...ranges.value, range]
    return range
  }

  async function createType(name: string) {
    const type = await api.createType(name)
    types.value = [...types.value, type]
    return type
  }

  return {
    brands: computed(() => [...brands.value].sort(byName)),
    types: computed(() => [...types.value].sort(byName)),
    ranges,
    loaded,
    load,
    rangesOf,
    createBrand,
    createRange,
    createType,
  }
})
