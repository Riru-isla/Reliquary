<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { Check, Heart, X } from 'lucide-vue-next'
import { fetchAll } from '@/api/client'
import * as api from '@/api/paints'
import type { Stock } from '@/api/paints'
import EmptyState from '@/components/ui/EmptyState.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import { useNotify } from '@/composables/useNotify'

// "Store mode" (02-paint-vault, screen 3): the whole wishlist grouped by
// brand › range, with big "Bought it" buttons. Online only for now (decision 7).
const { t } = useI18n()
const notify = useNotify()

const items = ref<Stock[]>([])
const loading = ref(true)
const loadError = ref<unknown>(null)
const busy = ref<number | null>(null)

const groups = computed(() => {
  const byGroup = new Map<string, Stock[]>()
  for (const stock of items.value) {
    const key = [stock.paint.brand.name, stock.paint.range?.name ?? t('paints.noRange')].join(' › ')
    byGroup.set(key, [...(byGroup.get(key) ?? []), stock])
  }
  return [...byGroup.entries()].sort(([a], [b]) => a.localeCompare(b))
})

async function load() {
  loading.value = true
  try {
    items.value = await fetchAll<Stock>('/paint_stock', { state: 'wishlist' })
  } catch (error) {
    loadError.value = error
  } finally {
    loading.value = false
  }
}

async function act(stock: Stock, action: () => Promise<unknown>, message: string) {
  busy.value = stock.id
  try {
    await action()
    items.value = items.value.filter((item) => item.id !== stock.id)
    notify.success(message)
  } catch (error) {
    notify.error(error)
  } finally {
    busy.value = null
  }
}

const bought = (stock: Stock) =>
  act(
    stock,
    () => api.markBought(stock.id),
    t('paints.wishlist.boughtDone', { name: stock.paint.name }),
  )
const remove = (stock: Stock) =>
  act(
    stock,
    () => api.removeFromWishlist(stock.id),
    t('paints.wishlist.removed', { name: stock.paint.name }),
  )

onMounted(load)
</script>

<template>
  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>
  <EmptyState
    v-else-if="!loading && !items.length"
    :icon="Heart"
    :title="t('paints.wishlist.empty.title')"
    :description="t('paints.wishlist.empty.description')"
  />
  <template v-else>
    <p class="wishlist__count muted">{{ t('paints.wishlist.count', items.length) }}</p>
    <section
      v-for="[group, stocks] in groups"
      :key="group"
      class="wishlist__group"
      data-test="wishlist-group"
    >
      <h2 class="section__title wishlist__group-title">{{ group }}</h2>
      <ul class="list-reset">
        <li
          v-for="stock in stocks"
          :key="stock.id"
          class="wishlist__item"
          data-test="wishlist-item"
        >
          <PaintSwatch :hex="stock.paint.hex" :size="36" />
          <span class="wishlist__text">
            <span class="wishlist__name">{{ stock.paint.name }}</span>
            <span class="wishlist__meta muted">
              {{
                [stock.paint.type?.name, stock.paint.manufacturer_code].filter(Boolean).join(' · ')
              }}
            </span>
          </span>
          <Button
            :aria-label="t('paints.wishlist.remove')"
            :disabled="busy === stock.id"
            severity="secondary"
            text
            data-test="remove"
            @click="remove(stock)"
          >
            <X :size="20" aria-hidden="true" />
          </Button>
          <Button
            :label="t('paints.wishlist.bought')"
            :loading="busy === stock.id"
            class="wishlist__bought"
            data-test="bought"
            @click="bought(stock)"
          >
            <template #icon><Check :size="20" aria-hidden="true" /></template>
          </Button>
        </li>
      </ul>
    </section>
  </template>
</template>

<style scoped>
.wishlist__count {
  margin: 0;
  padding: 0 1rem 0.5rem;
}

.wishlist__group {
  padding: 0.5rem 1rem 1rem;
}

.wishlist__group-title {
  padding-bottom: 0.25rem;
}

.wishlist__item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 4rem;
  border-bottom: 1px solid var(--app-border);
}

.wishlist__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.wishlist__name {
  font-size: 1.0625rem;
  font-weight: 600;
}

.wishlist__meta {
  font-size: 0.8125rem;
}

.wishlist__bought {
  min-height: 3rem;
}
</style>
