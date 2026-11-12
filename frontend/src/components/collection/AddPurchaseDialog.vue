<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import DatePicker from 'primevue/datepicker'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import Textarea from 'primevue/textarea'
import { toIsoDate } from '@/utils/dates'

export interface PurchaseInput {
  quantity: number
  acquired_at: string
  notes?: string
}

// A purchase without a box: loose miniatures (eBay, a swap, a gift).
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ saving?: boolean }>()
const emit = defineEmits<{ submit: [PurchaseInput] }>()

const { t } = useI18n()
const quantity = ref(1)
const date = ref(new Date())
const notes = ref('')

watch(visible, (open) => {
  if (!open) return
  quantity.value = 1
  date.value = new Date()
  notes.value = ''
})

function submit() {
  emit('submit', {
    quantity: quantity.value,
    acquired_at: toIsoDate(date.value),
    notes: notes.value.trim() || undefined,
  })
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('collection.purchase.addTitle')"
    modal
    :style="{ width: '24rem' }"
  >
    <form class="form dialog-form" data-test="purchase-form" @submit.prevent="submit">
      <div class="form-field">
        <label for="purchase-quantity">{{ t('collection.purchase.quantity') }}</label>
        <InputNumber v-model="quantity" input-id="purchase-quantity" :min="1" show-buttons fluid />
      </div>
      <div class="form-field">
        <label for="purchase-date">{{ t('collection.purchase.date') }}</label>
        <DatePicker v-model="date" input-id="purchase-date" :max-date="new Date()" fluid />
      </div>
      <div class="form-field">
        <label for="purchase-notes">{{ t('collection.purchase.notes') }}</label>
        <Textarea v-model="notes" id="purchase-notes" rows="2" auto-resize fluid />
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="visible = false" />
        <Button type="submit" :label="t('common.save')" :loading="saving" :disabled="!quantity" />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.dialog-form {
  padding: 0;
}
</style>
