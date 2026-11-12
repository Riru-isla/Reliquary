<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import { MINIATURE_STATUSES, type MiniatureStatus } from '@/api/workbench'

// Big status buttons for the selected miniatures (bulk change).
const visible = defineModel<boolean>('visible', { required: true })
defineProps<{ count: number; saving?: boolean }>()
const emit = defineEmits<{ pick: [MiniatureStatus] }>()
const { t } = useI18n()
</script>

<template>
  <Dialog
    v-model:visible="visible"
    :header="t('workbench.kit.statusTitle', count)"
    modal
    :style="{ width: '22rem' }"
  >
    <div class="status-dialog" data-test="status-dialog">
      <Button
        v-for="status in MINIATURE_STATUSES"
        :key="status"
        :label="t(`statuses.${status}`)"
        :loading="saving"
        :data-test="`status-${status}`"
        :severity="status === 'done' ? 'success' : 'secondary'"
        size="large"
        fluid
        @click="emit('pick', status)"
      />
    </div>
  </Dialog>
</template>

<style scoped>
.status-dialog {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
