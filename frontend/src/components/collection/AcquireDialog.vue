<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import { toIsoDate } from '@/utils/dates'

// "I bought this": asks only for the date (01-collection, API `acquire`).
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ submit: [string] }>()

const { t } = useI18n()
const date = ref(new Date())

watch(visible, (open) => {
  if (open) date.value = new Date()
})
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('collection.box.acquireTitle')"
    modal
    :style="{ width: '24rem' }"
  >
    <form
      class="form dialog-form"
      data-test="acquire-form"
      @submit.prevent="emit('submit', toIsoDate(date))"
    >
      <p class="muted acquire__help">{{ t('collection.box.acquireHelp') }}</p>
      <div class="form-field">
        <label for="acquire-date">{{ t('collection.box.acquiredAt') }}</label>
        <DatePicker v-model="date" input-id="acquire-date" :max-date="new Date()" fluid />
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="visible = false" />
        <Button type="submit" :label="t('collection.box.acquire')" :loading="saving" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.dialog-form {
  padding: 0;
}

.acquire__help {
  margin: 0;
}
</style>
