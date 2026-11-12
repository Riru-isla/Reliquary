<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { Heart } from 'lucide-vue-next'
import type { Paint } from '@/api/paints'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import PaintSwatch from './PaintSwatch.vue'

// One search result: owned and wishlist status at a glance, with "+ Owned" and
// "♥ Wishlist" buttons (02-paint-vault, decision 4: buttons, no swipes).
const props = defineProps<{ paint: Paint; busy?: boolean }>()
const emit = defineEmits<{ 'add-owned': [Paint]; 'add-wishlist': [Paint] }>()

const { t } = useI18n()

const subtitle = computed(() =>
  [
    [props.paint.brand.name, props.paint.range?.name].filter(Boolean).join(' › '),
    props.paint.type?.name,
    props.paint.manufacturer_code,
  ]
    .filter(Boolean)
    .join(' · '),
)
</script>

<template>
  <div class="paint-row">
    <RouterLink :to="{ name: 'paint', params: { id: paint.id } }" class="paint-row__main">
      <PaintSwatch :hex="paint.hex" />
      <span class="paint-row__text">
        <span class="paint-row__name">{{ paint.name }}</span>
        <span class="paint-row__subtitle">{{ subtitle }}</span>
      </span>
    </RouterLink>
    <div class="paint-row__status">
      <StatusBadge
        v-if="paint.owned && paint.owned.quantity > 0"
        :label="t('paints.ownedCount', { count: paint.owned.quantity })"
        tone="success"
        data-test="owned-badge"
      />
      <Heart
        v-if="paint.wishlist"
        :size="18"
        class="paint-row__heart"
        :aria-label="t('paints.wishlisted')"
        data-test="wishlist-badge"
      />
    </div>
    <div class="paint-row__actions">
      <Button
        :label="t('paints.addOwned')"
        :disabled="busy"
        size="small"
        severity="secondary"
        outlined
        data-test="add-owned"
        @click="emit('add-owned', paint)"
      />
      <Button
        v-if="!paint.wishlist"
        :label="t('paints.addWishlist')"
        :disabled="busy"
        size="small"
        severity="secondary"
        outlined
        data-test="add-wishlist"
        @click="emit('add-wishlist', paint)"
      />
    </div>
  </div>
</template>

<style scoped>
.paint-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.375rem 0.75rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--app-border);
}

.paint-row__main {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.paint-row__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.paint-row__name,
.paint-row__subtitle {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.paint-row__subtitle {
  color: var(--app-text-muted);
  font-size: 0.8125rem;
}

.paint-row__status {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.paint-row__heart {
  color: var(--app-accent);
  fill: currentColor;
}

.paint-row__actions {
  display: flex;
  grid-column: 1 / -1;
  justify-content: flex-end;
  gap: 0.5rem;
}
</style>
