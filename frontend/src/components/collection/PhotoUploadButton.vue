<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import { Camera } from 'lucide-vue-next'

// Opens the phone camera directly (01-collection, screen 8); on a computer it
// opens the file picker.
defineProps<{ loading?: boolean }>()
const emit = defineEmits<{ selected: [File] }>()

const { t } = useI18n()
const input = ref<HTMLInputElement | null>(null)

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('selected', file)
  target.value = ''
}
</script>

<template>
  <input
    ref="input"
    type="file"
    accept="image/*"
    capture="environment"
    class="photo-upload__input"
    data-test="photo-input"
    @change="onChange"
  />
  <Button
    :label="loading ? t('collection.model.uploading') : t('collection.model.addPhoto')"
    :loading="loading"
    severity="secondary"
    outlined
    data-test="add-photo"
    @click="input?.click()"
  >
    <template #icon><Camera :size="18" aria-hidden="true" /></template>
  </Button>
</template>

<style scoped>
.photo-upload__input {
  display: none;
}
</style>
