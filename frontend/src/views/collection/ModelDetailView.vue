<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import { useConfirm } from 'primevue/useconfirm'
import { Pencil, Trash2, X } from 'lucide-vue-next'
import * as api from '@/api/collection'
import type { CatalogItemDetail, OwnedItem } from '@/api/collection'
import PageHeader from '@/components/ui/PageHeader.vue'
import ListItem from '@/components/ui/ListItem.vue'
import AttentionDot from '@/components/ui/AttentionDot.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import AddPurchaseDialog, {
  type PurchaseInput,
} from '@/components/collection/AddPurchaseDialog.vue'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import RemovePurchaseDialog from '@/components/collection/RemovePurchaseDialog.vue'
import { useNotify } from '@/composables/useNotify'
import { useAttentionStore } from '@/stores/attention'
import { formatDate } from '@/i18n/format'

const props = defineProps<{ id: string }>()

const { t, locale } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()
const attention = useAttentionStore()

const item = ref<CatalogItemDetail | null>(null)
const loadError = ref<unknown>(null)
const uploading = ref(false)
const saving = ref(false)
const addingPurchase = ref(false)
const removing = ref<OwnedItem | null>(null)
const removeVisible = computed({
  get: () => removing.value !== null,
  set: (open) => {
    if (!open) removing.value = null
  },
})

async function load() {
  try {
    item.value = await api.getCatalogItem(Number(props.id))
  } catch (error) {
    loadError.value = error
  }
}

const classification = computed(() =>
  item.value
    ? [item.value.game, item.value.faction, item.value.subfaction]
        .filter(Boolean)
        .map((r) => r!.name)
    : [],
)
const missing = computed(() =>
  item.value?.missing_fields.map((field) => t(`collection.missing.${field}`)).join(', '),
)
// A stub's missing fields get a yellow dot explaining what completes it ("attention bell").
const needs = (field: 'photo' | 'game' | 'faction') =>
  item.value?.status === 'stub' && item.value.missing_fields.includes(field)
type DotField = 'photo' | 'game' | 'faction' | 'classification'
const dot = (field: DotField) =>
  t('collection.missing.dot', { what: t(`collection.missing.what.${field}`) })
const classificationHint = computed(() => {
  if (needs('game') && needs('faction')) return dot('classification')
  return dot(needs('game') ? 'game' : 'faction')
})

function purchaseTitle(purchase: OwnedItem) {
  return purchase.product
    ? t('collection.model.fromBox', { box: purchase.product.name })
    : t('collection.model.boughtSeparately')
}

function purchaseSubtitle(purchase: OwnedItem) {
  return [purchase.acquired_at && formatDate(purchase.acquired_at, locale.value), purchase.notes]
    .filter(Boolean)
    .join(' · ')
}

async function withSaving(action: () => Promise<void>) {
  saving.value = true
  try {
    await action()
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

async function upload(file: File) {
  uploading.value = true
  try {
    const wasStub = item.value?.status === 'stub'
    await api.uploadPhoto('CatalogItem', Number(props.id), file)
    await load()
    if (wasStub && item.value?.status === 'reviewed') {
      notify.success(t('collection.missing.completed', { name: item.value.name }))
    }
    void attention.load()
  } catch (error) {
    notify.error(error)
  } finally {
    uploading.value = false
  }
}

function deletePhoto(photoId: number) {
  confirm.require({
    message: t('collection.model.deletePhotoConfirm'),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: () =>
      withSaving(async () => {
        await api.deletePhoto(photoId)
        await load()
      }),
  })
}

function addPurchase(input: PurchaseInput) {
  return withSaving(async () => {
    await api.createOwnedItem({ catalog_item_id: Number(props.id), ...input })
    addingPurchase.value = false
    notify.success(t('collection.purchase.added'))
    await load()
  })
}

function removePurchase({ quantity, reason }: { quantity: number; reason?: string }) {
  const purchase = removing.value!
  return withSaving(async () => {
    await api.removeOwnedItem(purchase.id, quantity, reason)
    removing.value = null
    notify.success(t('collection.purchase.removed', { count: quantity }))
    await load()
  })
}

function deleteModel() {
  confirm.require({
    message: t('collection.model.deleteConfirm', { name: item.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: () =>
      withSaving(async () => {
        await api.deleteCatalogItem(Number(props.id))
        notify.success(t('collection.model.deleted'))
        await router.replace({ name: 'collection', query: { view: 'models' } })
      }),
  })
}

onMounted(load)
</script>

<template>
  <PageHeader :title="item?.name ?? ''" :back-to="{ name: 'collection' }">
    <template v-if="item" #actions>
      <Button
        :aria-label="t('common.edit')"
        severity="secondary"
        text
        data-test="edit"
        @click="router.push({ name: 'model-edit', params: { id } })"
      >
        <Pencil :size="18" aria-hidden="true" />
      </Button>
      <Button
        :aria-label="t('common.delete')"
        severity="danger"
        text
        data-test="delete"
        @click="deleteModel"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </Button>
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="item">
    <section class="section">
      <div class="detail__badges">
        <StatusBadge
          :label="t(`collection.itemStatus.${item.status}`)"
          :tone="item.status === 'stub' ? 'warn' : 'success'"
        />
        <span v-if="item.status === 'stub' && missing" class="muted detail__missing">
          {{ t('collection.missing.label', { fields: missing }) }}
        </span>
      </div>
      <dl class="detail__facts">
        <dt>
          {{ t('collection.model.classification')
          }}<AttentionDot v-if="needs('game') || needs('faction')" :hint="classificationHint" />
        </dt>
        <dd data-test="classification">
          {{ classification.join(' › ') || t('collection.unclassified') }}
        </dd>
        <template v-if="item.kind">
          <dt>{{ t('collection.model.kind') }}</dt>
          <dd>{{ t(`collection.kinds.${item.kind}`) }}</dd>
        </template>
      </dl>
      <div v-if="item.tags.length" class="detail__tags" :aria-label="t('collection.model.tags')">
        <Tag v-for="tag in item.tags" :key="tag.id" :value="tag.name" severity="secondary" />
      </div>
    </section>

    <section class="section">
      <h2 class="section__title">
        {{ t('collection.model.photos')
        }}<AttentionDot v-if="needs('photo')" :hint="dot('photo')" />
      </h2>
      <ul v-if="item.photos.length" class="list-reset detail__photos" data-test="photos">
        <li v-for="photo in item.photos" :key="photo.id" class="detail__photo">
          <a :href="photo.urls.full" target="_blank" rel="noopener">
            <img :src="photo.urls.thumb" alt="" loading="lazy" />
          </a>
          <Button
            :aria-label="t('collection.model.deletePhoto')"
            class="detail__photo-delete"
            severity="secondary"
            rounded
            size="small"
            @click="deletePhoto(photo.id)"
          >
            <X :size="14" aria-hidden="true" />
          </Button>
        </li>
      </ul>
      <p v-else class="muted detail__empty">{{ t('collection.model.noPhotos') }}</p>
      <div><PhotoUploadButton :loading="uploading" @selected="upload" /></div>
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('collection.model.purchases') }}</h2>
      <p class="detail__total" data-test="owned-total">
        {{
          item.owned_total
            ? t('collection.model.ownedTotal', { count: item.owned_total })
            : t('collection.model.noPurchases')
        }}
      </p>
      <ul class="list-reset" data-test="purchases">
        <li v-for="purchase in item.purchases" :key="purchase.id">
          <ListItem :title="purchaseTitle(purchase)" :subtitle="purchaseSubtitle(purchase)">
            <template #trailing>
              <span class="detail__count">{{
                t('collection.owned.count', { count: purchase.quantity })
              }}</span>
              <Button
                :label="t('collection.purchase.remove')"
                severity="secondary"
                size="small"
                text
                data-test="remove-purchase"
                @click="removing = purchase"
              />
            </template>
          </ListItem>
        </li>
      </ul>
      <div>
        <Button
          :label="t('collection.model.addPurchase')"
          severity="secondary"
          outlined
          data-test="add-purchase"
          @click="addingPurchase = true"
        />
      </div>
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('collection.model.boxes') }}</h2>
      <ul v-if="item.boxes.length" class="list-reset" data-test="boxes">
        <li v-for="box in item.boxes" :key="box.id">
          <ListItem :title="box.name" :to="{ name: 'box', params: { id: box.id } }">
            <template #trailing>
              <span class="muted">{{ t('collection.owned.count', { count: box.quantity }) }}</span>
            </template>
          </ListItem>
        </li>
      </ul>
      <p v-else class="muted detail__empty">{{ t('collection.model.noBoxes') }}</p>
    </section>

    <AddPurchaseDialog v-model:visible="addingPurchase" :saving="saving" @submit="addPurchase" />
    <RemovePurchaseDialog
      v-model:visible="removeVisible"
      :max="removing?.quantity ?? 1"
      :saving="saving"
      @submit="removePurchase"
    />
  </template>
</template>

<style scoped>
.detail__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.detail__missing {
  font-size: 0.875rem;
}

.detail__facts {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.25rem 1rem;
  margin: 0;
}

.detail__facts dt {
  color: var(--app-text-muted);
  font-size: 0.875rem;
}

.detail__facts dd {
  margin: 0;
}

.detail__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.detail__photos {
  display: flex;
  gap: 0.5rem;
  overflow-x: auto;
}

.detail__photo {
  position: relative;
  flex-shrink: 0;
}

.detail__photo img {
  display: block;
  width: 7.5rem;
  height: 7.5rem;
  object-fit: cover;
  border-radius: 0.5rem;
}

.detail__photo-delete {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
}

.detail__total {
  margin: 0;
  font-weight: 600;
}

.detail__count {
  font-weight: 600;
}

.detail__empty {
  margin: 0;
}
</style>
