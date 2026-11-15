<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import { useConfirm } from 'primevue/useconfirm'
import { Pencil, ShoppingBag, Trash2 } from 'lucide-vue-next'
import * as api from '@/api/collection'
import type { Product } from '@/api/collection'
import PageHeader from '@/components/ui/PageHeader.vue'
import ListItem from '@/components/ui/ListItem.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import AcquireDialog from '@/components/collection/AcquireDialog.vue'
import PhotoGallery from '@/components/collection/PhotoGallery.vue'
import { useNotify } from '@/composables/useNotify'

// A box: its photos (box art first, large), its contents and the "I bought this"
// action (01-collection, screen 2).
const props = defineProps<{ id: string }>()

const { t } = useI18n()
const router = useRouter()
const confirm = useConfirm()
const notify = useNotify()

const box = ref<Product | null>(null)
const loadError = ref<unknown>(null)
const acquiring = ref(false)
const saving = ref(false)
const uploading = ref(false)

async function upload(file: File) {
  uploading.value = true
  try {
    await api.uploadPhoto('Product', Number(props.id), file)
    await load()
  } catch (error) {
    notify.error(error)
  } finally {
    uploading.value = false
  }
}

async function deletePhoto(photoId: number) {
  try {
    await api.deletePhoto(photoId)
    await load()
  } catch (error) {
    notify.error(error)
  }
}

async function load() {
  try {
    box.value = await api.getProduct(Number(props.id))
  } catch (error) {
    loadError.value = error
  }
}

async function acquire(date: string) {
  saving.value = true
  try {
    const owned = await api.acquireProduct(Number(props.id), date)
    acquiring.value = false
    notify.success(
      t('collection.box.acquired', { count: owned.reduce((sum, item) => sum + item.quantity, 0) }),
    )
  } catch (error) {
    notify.error(error)
  } finally {
    saving.value = false
  }
}

function deleteBox() {
  confirm.require({
    message: t('collection.box.deleteConfirm', { name: box.value!.name }),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: async () => {
      try {
        await api.deleteProduct(Number(props.id))
        notify.success(t('collection.box.deleted'))
        await router.replace({ name: 'collection', query: { view: 'boxes' } })
      } catch (error) {
        notify.error(error)
      }
    },
  })
}

onMounted(load)
</script>

<template>
  <PageHeader :title="box?.name ?? ''" :back-to="{ name: 'collection', query: { view: 'boxes' } }">
    <template v-if="box" #actions>
      <Button
        :aria-label="t('common.edit')"
        severity="secondary"
        text
        data-test="edit"
        @click="router.push({ name: 'box-edit', params: { id } })"
      >
        <Pencil :size="18" aria-hidden="true" />
      </Button>
      <Button
        :aria-label="t('common.delete')"
        severity="danger"
        text
        data-test="delete"
        @click="deleteBox"
      >
        <Trash2 :size="18" aria-hidden="true" />
      </Button>
    </template>
  </PageHeader>

  <p v-if="loadError" class="section muted" role="alert">{{ notify.errorText(loadError) }}</p>

  <template v-if="box">
    <section class="section">
      <h2 class="section__title">{{ t('collection.model.photos') }}</h2>
      <PhotoGallery
        :photos="box.photos"
        :uploading="uploading"
        featured
        @upload="upload"
        @delete="deletePhoto"
      />
    </section>

    <section class="section">
      <h2 class="section__title">{{ t('collection.box.contents') }}</h2>
      <ul v-if="box.contents.length" class="list-reset" data-test="contents">
        <li v-for="line in box.contents" :key="line.id">
          <ListItem
            :title="line.catalog_item.name"
            :to="{ name: 'model', params: { id: line.catalog_item.id } }"
          >
            <template #trailing>
              <StatusBadge
                v-if="line.catalog_item.status === 'stub'"
                :label="t('collection.itemStatus.stub')"
                tone="warn"
              />
              <span class="box__count">{{
                t('collection.owned.count', { count: line.quantity })
              }}</span>
            </template>
          </ListItem>
        </li>
      </ul>
      <p v-else class="muted box__empty">{{ t('collection.box.noContents') }}</p>
      <Button
        :label="t('collection.box.acquire')"
        :disabled="!box.contents.length"
        data-test="acquire"
        fluid
        @click="acquiring = true"
      >
        <template #icon><ShoppingBag :size="18" aria-hidden="true" /></template>
      </Button>
    </section>

    <section v-if="box.sku || box.source_url" class="section">
      <p v-if="box.sku" class="box__meta">
        <span class="muted">{{ t('collection.box.sku') }}</span> {{ box.sku }}
      </p>
      <a v-if="box.source_url" :href="box.source_url" target="_blank" rel="noopener noreferrer">
        {{ t('collection.box.sourceUrl') }}
      </a>
    </section>

    <AcquireDialog v-model:visible="acquiring" :saving="saving" @submit="acquire" />
  </template>
</template>

<style scoped>
.box__count {
  font-weight: 600;
}

.box__empty,
.box__meta {
  margin: 0;
}
</style>
