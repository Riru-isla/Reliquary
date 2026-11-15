<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { useConfirm } from 'primevue/useconfirm'
import { X } from 'lucide-vue-next'
import type { Photo } from '@/api/collection'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'

// A record's photos: thumbnails that open the full image, delete (after confirming)
// and "Add photo" (camera on phones). With `featured`, the first photo is shown large,
// for box art (01-collection, models and boxes).
defineProps<{ photos: Photo[]; uploading?: boolean; featured?: boolean }>()
const emit = defineEmits<{ upload: [File]; delete: [number] }>()

const { t } = useI18n()
const confirm = useConfirm()

function askDelete(photoId: number) {
  confirm.require({
    message: t('collection.model.deletePhotoConfirm'),
    acceptLabel: t('common.delete'),
    rejectLabel: t('common.cancel'),
    acceptProps: { severity: 'danger' },
    accept: () => emit('delete', photoId),
  })
}
</script>

<template>
  <div class="photo-gallery">
    <ul v-if="photos.length" class="list-reset photo-gallery__list" data-test="photos">
      <li
        v-for="(photo, index) in photos"
        :key="photo.id"
        class="photo-gallery__photo"
        :class="{ 'photo-gallery__photo--featured': featured && index === 0 }"
      >
        <div class="photo-gallery__frame">
          <a :href="photo.urls.full" target="_blank" rel="noopener">
            <img
              :src="featured && index === 0 ? photo.urls.medium : photo.urls.thumb"
              alt=""
              loading="lazy"
            />
          </a>
          <Button
            :aria-label="t('collection.model.deletePhoto')"
            class="photo-gallery__delete"
            severity="secondary"
            rounded
            size="small"
            @click="askDelete(photo.id)"
          >
            <X :size="14" aria-hidden="true" />
          </Button>
        </div>
      </li>
    </ul>
    <p v-else class="muted photo-gallery__empty">{{ t('collection.model.noPhotos') }}</p>
    <div><PhotoUploadButton :loading="uploading" @selected="(file) => emit('upload', file)" /></div>
  </div>
</template>

<style scoped>
.photo-gallery {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.photo-gallery__list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.photo-gallery__photo {
  flex-shrink: 0;
}

/* The delete button sits on the image itself, whatever its size. */
.photo-gallery__frame {
  position: relative;
  display: inline-block;
  max-width: 100%;
  vertical-align: top;
}

.photo-gallery__photo img {
  display: block;
  width: 7.5rem;
  height: 7.5rem;
  object-fit: cover;
  border-radius: 0.5rem;
}

/* Box art: the whole image, as large as the column allows. */
.photo-gallery__photo--featured {
  flex-basis: 100%;
}

.photo-gallery__photo--featured img {
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: 24rem;
  object-fit: contain;
}

.photo-gallery__delete {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
}

.photo-gallery__empty {
  margin: 0;
}
</style>
