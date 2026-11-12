<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import { useConfirm } from 'primevue/useconfirm'
import { Heart, Pencil, Trash2 } from 'lucide-vue-next'
import * as api from '@/api/paints'
import type { Paint } from '@/api/paints'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import { useNotify } from '@/composables/useNotify'

// A paint: all its fields, my stock (bottles owned, wishlist), edit and delete
// (02-paint-vault, screen 2).
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const paint = ref<Paint | null>(null)
const loadError = ref<unknown>(null)
const saving = ref(false)

async function load() {
  try {
    paint.value = await api.getPaint(Number(props.id))
  } catch (error) {
    loadError.value = error
  }
}

const facts = computed(() =>
  paint.value
    ? [
        { label: t('paints.detail.brand'), value: paint.value.brand.name },
        { label: t('paints.detail.range'), value: paint.value.range?.name },
        { label: t('paints.detail.type'), value: paint.value.type?.name },
        { label: t('paints.detail.code'), value: paint.value.manufacturer_code },
        { label: t('paints.detail.barcode'), value: paint.value.barcode },
      ].filter((fact) => fact.value)
    : [],
)

async function withSaving(action: () => Promise<Paint>) {
  saving.value = true
  try {
    paint.value = await action()
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

// Owned bottles: set exactly (may go to 0), creating the owned row when needed.
function setOwned(quantity: number | null) {
  const value = Math.max(0, quantity ?? 0)
  const owned = paint.value!.owned
  return withSaving(async () =>
    owned
      ? (await api.updateStock(owned.stock_id, { quantity: value })).paint
      : (await api.addStock(paint.value!.id, 'owned', value)).data.paint,
  )
}

function toggleWishlist() {
  const wishlist = paint.value!.wishlist
  return withSaving(async () => {
    if (wishlist) {
      await api.removeFromWishlist(wishlist.stock_id)
      return api.getPaint(paint.value!.id)
    }
    return (await api.addStock(paint.value!.id, 'wishlist')).data.paint
  })
}

function deletePaint() {
  confirm.require({
    message: t('paints.detail.deleteConfirm', { name: paint.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deletePaint(paint.value!.id)
        notify.success(t('paints.detail.deleted'))
        await router.replace({ name: 'paints' })
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

onMounted(load)
</script>

<template>
  <PageHeader :title="paint?.name ?? ''" :back-to="{ name: 'paints' }">
    <template v-if="paint" #actions>
      <Button
        :aria-label="t('common.edit')"
        severity="secondary"
        text
        data-test="edit"
        @click="router.push({ name: 'paint-edit', params: { id } })"
      >
        <Pencil :size="18" aria-hidden="true" />
      </Button>
      <Button
        :aria-label="t('common.delete')"
        severity="danger"
        text
        data-test="delete"
        @click="deletePaint"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </Button>
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="paint">
    <section class="section">
      <div class="paint-detail__color">
        <PaintSwatch :hex="paint.hex" :size="56" />
        <span v-if="paint.hex">
          {{ paint.hex }}
          <span class="form-field__hint">{{ t('paints.detail.colorHint') }}</span>
        </span>
        <span v-else class="muted">{{ t('paints.detail.noColor') }}</span>
      </div>
      <dl class="paint-detail__facts">
        <template v-for="fact in facts" :key="fact.label">
          <dt>{{ fact.label }}</dt>
          <dd>{{ fact.value }}</dd>
        </template>
      </dl>
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('paints.detail.stock') }}</h2>
      <div class="form-field">
        <label for="paint-owned">{{ t('paints.detail.bottles') }}</label>
        <InputNumber
          :model-value="paint.owned?.quantity ?? 0"
          input-id="paint-owned"
          :min="0"
          :disabled="saving"
          show-buttons
          button-layout="horizontal"
          data-test="owned-quantity"
          @update:model-value="setOwned"
        />
      </div>
      <div>
        <Button
          :label="
            paint.wishlist
              ? t('paints.detail.removeFromWishlist')
              : t('paints.detail.addToWishlist')
          "
          :severity="paint.wishlist ? 'secondary' : 'primary'"
          :disabled="saving"
          outlined
          data-test="toggle-wishlist"
          @click="toggleWishlist"
        >
          <template #icon><Heart :size="18" aria-hidden="true" /></template>
        </Button>
      </div>
    </section>
  </template>
</template>

<style scoped>
.paint-detail__color {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.paint-detail__color .form-field__hint {
  display: block;
}

.paint-detail__facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0;
}

.paint-detail__facts dt {
  color: var(--app-text-muted);
  font-size: 0.875rem;
}

.paint-detail__facts dd {
  margin: 0;
}
</style>
