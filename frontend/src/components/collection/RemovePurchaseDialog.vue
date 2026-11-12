<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputNumber from 'primevue/inputnumber'
import InputText from 'primevue/inputtext'

// Remove some or all miniatures of one purchase, with an optional reason
// (01-collection, decisions 10 and 12).
const visible = defineModel<boolean>('visible', { required: true })
const props = defineProps<{ max: number; saving?: boolean }>()
const emit = defineEmits<{ submit: [{ quantity: number; reason?: string }] }>()

const { t } = useI18n()
const quantity = ref(1)
const reason = ref('')

watch(visible, (open) => {
  if (!open) return
  quantity.value = props.max
  reason.value = ''
})
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('collection.purchase.removeTitle')"
    modal
    :style="{ width: '24rem' }"
  >
    <form
      class="form dialog-form"
      data-test="remove-form"
      @submit.prevent="emit('submit', { quantity, reason: reason.trim() || undefined })"
    >
      <p class="muted remove__help">{{ t('collection.purchase.removeHelp', { count: max }) }}</p>
      <div class="form-field">
        <label for="remove-quantity">{{ t('collection.purchase.removeQuantity') }}</label>
        <InputNumber
          v-model="quantity"
          input-id="remove-quantity"
          :min="1"
          :max="max"
          show-buttons
          fluid
        />
      </div>
      <div class="form-field">
        <label for="remove-reason">
          {{ t('collection.purchase.reason') }}
          <span class="muted">({{ t('common.optional') }})</span>
        </label>
        <InputText
          v-model="reason"
          id="remove-reason"
          :placeholder="t('collection.purchase.reasonPlaceholder')"
          fluid
        />
      </div>
      <div class="form-actions">
        <Button :label="t('common.cancel')" severity="secondary" text @click="visible = false" />
        <Button
          type="submit"
          :label="t('collection.purchase.remove')"
          severity="danger"
          :loading="saving"
        />
      </div>
    </form>
  </Dialog>
</template>

<style scoped>
.dialog-form {
  padding: 0;
}

.remove__help {
  margin: 0;
}
</style>
