<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Boxes } from 'lucide-vue-next'
import PageHeader from '@/components/ui/PageHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'

// Placeholder until module 01 (Collection) fills it.
const { t } = useI18n()
</script>

<template>
  <PageHeader :title="t('collection.title')" />
  <EmptyState
    :icon="Boxes"
    :title="t('collection.empty.title')"
    :description="t('collection.empty.description')"
  />
</template>
