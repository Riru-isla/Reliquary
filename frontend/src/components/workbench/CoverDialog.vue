<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { Check } from 'lucide-vue-next'
import { getCoverOptions, type CoverOption } from '@/api/workbench'
import PhotoUploadButton from '@/components/collection/PhotoUploadButton.vue'
import { useNotify } from '@/composables/useNotify'

// "Choose a cover": suggestions from the project, its kits, its models and the boxes
// that contain them, a new photo, or back to automatic (a model's photo)
// (03-workbench, "Project cover photo").
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ projectId: number; currentId: number | null; saving?: boolean }>()
const emit = defineEmits<{ choose: [number | null]; upload: [File] }>()

const { t } = useI18n()
const notify = useNotify()
const options = ref<CoverOption[]>([])
const loading = ref(false)

const SOURCES = ['project', 'kit', 'miniature', 'model', 'box'] as const
const groups = computed(() =>
  SOURCES.map((source) => ({
    source,
    options: options.value.filter((option) => option.source === source),
  })).filter((group) => group.options.length),
)

watch(visible, async (open) => {
  if (!open) return
  loading.value = true
  try {
    options.value = await getCoverOptions(props.projectId)
  } catch (error) {
    notify.error(error)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('workbench.cover.title')"
    modal
    :style="{ width: '40rem' }"
  >
    <div class="cover-dialog" data-test="cover-dialog">
      <p v-if="!loading && !options.length" class="muted cover-dialog__empty">
        {{ t('workbench.cover.empty') }}
      </p>
      <section
        v-for="group in groups"
        :key="group.source"
        class="cover-dialog__group"
        :data-test="`cover-${group.source}`"
      >
        <h3 class="section__title">{{ t(`workbench.cover.sources.${group.source}`) }}</h3>
        <ul class="list-reset cover-dialog__photos">
          <li v-for="option in group.options" :key="option.photo.id">
            <button
              type="button"
              class="cover-dialog__photo"
              :class="{ 'cover-dialog__photo--current': option.photo.id === currentId }"
              :aria-label="t('workbench.cover.useThis', { name: option.source_name })"
              :aria-pressed="option.photo.id === currentId"
              :disabled="saving"
              :data-test="`cover-option-${option.photo.id}`"
              @click="emit('choose', option.photo.id)"
            >
              <img :src="option.photo.urls.thumb" alt="" loading="lazy" />
              <span v-if="option.photo.id === currentId" class="cover-dialog__check">
                <Check :size="14" aria-hidden="true" />
              </span>
              <span class="cover-dialog__name">{{ option.source_name }}</span>
            </button>
          </li>
        </ul>
      </section>
      <div class="cover-dialog__actions">
        <PhotoUploadButton :loading="saving" @selected="(file) => emit('upload', file)" />
        <Button
          v-if="currentId !== null"
          :label="t('workbench.cover.automatic')"
          severity="secondary"
          text
          data-test="cover-automatic"
          @click="emit('choose', null)"
        />
      </div>
    </div>
  </Dialog>
</template>

<style scoped>
.cover-dialog {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.cover-dialog__empty {
  margin: 0;
}

.cover-dialog__group {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.cover-dialog__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.cover-dialog__photo {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 7.5rem;
  padding: 0;
  color: var(--app-text);
  font: inherit;
  text-align: left;
  background: none;
  border: none;
  cursor: pointer;
}

.cover-dialog__photo img {
  display: block;
  width: 7.5rem;
  height: 7.5rem;
  object-fit: cover;
  border: 2px solid transparent;
  border-radius: 0.5rem;
}

.cover-dialog__photo:hover img,
.cover-dialog__photo:focus-visible img {
  border-color: var(--app-text-muted);
}

.cover-dialog__photo--current img {
  border-color: var(--app-accent);
}

.cover-dialog__check {
  position: absolute;
  top: 0.375rem;
  right: 0.375rem;
  display: flex;
  padding: 0.25rem;
  color: var(--p-primary-contrast-color);
  background: var(--app-accent);
  border-radius: 50%;
}

.cover-dialog__name {
  overflow: hidden;
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cover-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
</style>
