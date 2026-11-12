<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import Message from 'primevue/message'
import { Download, FileUp } from 'lucide-vue-next'
import { ApiError } from '@/api/client'
import { importPaints, SAMPLE_CSV_URL } from '@/api/paints'
import type { ImportRowError, PaintImport } from '@/api/paints'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useNotify } from '@/composables/useNotify'

// CSV import in the app, with a report and a sample file (02-paint-vault,
// decisions 8 and 9; screen 5).
const INVALID_REASONS = ['missing_columns', 'malformed', 'empty', 'too_large', 'not_a_file']
const ROW_ERRORS = ['missing_brand', 'missing_name', 'invalid_quantity', 'validation_failed']

const { t } = useI18n()
const notify = useNotify()

const input = ref<HTMLInputElement | null>(null)
const importing = ref(false)
const report = ref<PaintImport | null>(null)
const error = ref<string | null>(null)

function errorText(caught: unknown) {
  if (caught instanceof ApiError && caught.code === 'invalid_csv') {
    const { reason, missing, line } = caught.details as {
      reason?: string
      missing?: string[]
      line?: number
    }
    if (reason && INVALID_REASONS.includes(reason)) {
      return t(`paints.import.invalid.${reason}`, { columns: (missing ?? []).join(', '), line })
    }
  }
  return notify.errorText(caught)
}

function rowErrorText(rowError: ImportRowError) {
  if (!ROW_ERRORS.includes(rowError.code)) return t('paints.import.rowErrors.unknown')
  return t(`paints.import.rowErrors.${rowError.code}`, {
    fields: Object.keys(rowError.details ?? {}).join(', '),
  })
}

async function onFile(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (!file) return
  importing.value = true
  error.value = null
  report.value = null
  try {
    report.value = await importPaints(file)
  } catch (caught) {
    error.value = errorText(caught)
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <PageHeader :title="t('paints.import.title')" :back-to="{ name: 'paints' }" />
  <section class="section">
    <p class="import__text">{{ t('paints.import.help') }}</p>
    <code class="import__columns">{{ t('paints.import.columns') }}</code>
    <p class="import__text muted">{{ t('paints.import.quantityHelp') }}</p>
    <a :href="SAMPLE_CSV_URL" download class="import__sample" data-test="sample">
      <Download :size="16" aria-hidden="true" /> {{ t('paints.import.sample') }}
    </a>
    <input
      ref="input"
      type="file"
      accept=".csv,text/csv"
      class="import__input"
      data-test="file-input"
      @change="onFile"
    />
    <Button
      :label="importing ? t('paints.import.importing') : t('paints.import.choose')"
      :loading="importing"
      data-test="choose"
      fluid
      @click="input?.click()"
    >
      <template #icon><FileUp :size="18" aria-hidden="true" /></template>
    </Button>
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>
  </section>

  <section v-if="report" class="section" data-test="report">
    <h2 class="section__title">{{ t('paints.import.report.title', { file: report.filename }) }}</h2>
    <dl class="import__counts">
      <dt>{{ t('paints.import.report.rows') }}</dt>
      <dd>{{ report.rows_total }}</dd>
      <dt>{{ t('paints.import.report.created') }}</dt>
      <dd>{{ report.paints_created }}</dd>
      <dt>{{ t('paints.import.report.updated') }}</dt>
      <dd>{{ report.paints_updated }}</dd>
      <dt>{{ t('paints.import.report.owned') }}</dt>
      <dd>{{ report.owned_set }}</dd>
    </dl>
    <template v-if="report.row_errors.length">
      <h3 class="section__title">{{ t('paints.import.report.errors') }}</h3>
      <ul class="list-reset import__errors" data-test="row-errors">
        <li v-for="rowError in report.row_errors" :key="rowError.line">
          <strong>{{ t('paints.import.report.line', { line: rowError.line }) }}</strong>
          {{ rowErrorText(rowError) }}
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
.import__text {
  margin: 0;
}

.import__columns {
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  overflow-wrap: anywhere;
  background: var(--p-content-hover-background);
  border-radius: 0.5rem;
}

.import__sample {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  color: var(--app-accent);
}

.import__input {
  display: none;
}

.import__counts {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.25rem 1rem;
  margin: 0;
}

.import__counts dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
}

.import__errors {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  font-size: 0.875rem;
}
</style>
