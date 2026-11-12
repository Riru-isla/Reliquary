<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import Button from 'primevue/button'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import * as api from '@/api/paints'
import PageHeader from '@/components/ui/PageHeader.vue'
import PaintCatalogFields, {
  type PaintCatalogValue,
} from '@/components/paints/PaintCatalogFields.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import { useNotify } from '@/composables/useNotify'

// Add or edit a paint: brand, range and type (inline create), code, name,
// barcode, optional hex (02-paint-vault, screen 4).
const props = defineProps<{ id?: string }>()

const { t } = useI18n()
const router = useRouter()
const notify = useNotify()

const catalog = ref<PaintCatalogValue>({ brand_id: null, range_id: null, type_id: null })
const name = ref('')
const code = ref('')
const barcode = ref('')
const hex = ref('')
const saving = ref(false)
const error = ref<string | null>(null)

const editing = computed(() => props.id !== undefined)
// Preview only what is already a valid #RRGGBB (the server normalizes and validates).
const preview = computed(() => {
  const value = hex.value.trim().replace(/^#?/, '#')
  return /^#[0-9a-f]{6}$/i.test(value) ? value : null
})

onMounted(async () => {
  if (!props.id) return
  try {
    const paint = await api.getPaint(Number(props.id))
    catalog.value = {
      brand_id: paint.brand.id,
      range_id: paint.range?.id ?? null,
      type_id: paint.type?.id ?? null,
    }
    name.value = paint.name
    code.value = paint.manufacturer_code ?? ''
    barcode.value = paint.barcode ?? ''
    hex.value = paint.hex ?? ''
  } catch (caught) {
    error.value = notify.errorText(caught)
  }
})

async function save() {
  saving.value = true
  error.value = null
  try {
    const input = {
      name: name.value.trim(),
      manufacturer_code: code.value.trim() || null,
      barcode: barcode.value.trim() || null,
      hex: hex.value.trim() || null,
      paint_brand_id: catalog.value.brand_id,
      paint_range_id: catalog.value.range_id,
      paint_type_id: catalog.value.type_id,
    }
    const saved = props.id
      ? await api.updatePaint(Number(props.id), input)
      : await api.createPaint(input)
    notify.success(t('common.saved'))
    await router.replace({ name: 'paint', params: { id: saved.id } })
  } catch (caught) {
    error.value = notify.errorText(caught)
  } finally {
    saving.value = false
  }
}

const backTo = computed(() =>
  props.id ? { name: 'paint', params: { id: props.id } } : { name: 'paints' },
)
</script>

<template>
  <PageHeader
    :title="editing ? t('paints.form.editTitle') : t('paints.form.newTitle')"
    :back-to="backTo"
  />
  <form class="form" novalidate data-test="paint-form" @submit.prevent="save">
    <Message v-if="error" severity="error" role="alert">{{ error }}</Message>

    <PaintCatalogFields v-model="catalog" id-prefix="paint" allow-create />

    <div class="form-field">
      <label for="paint-name">{{ t('paints.form.name') }}</label>
      <InputText v-model="name" id="paint-name" autocomplete="off" required fluid />
    </div>
    <div class="form-field">
      <label for="paint-code">{{ t('paints.form.code') }}</label>
      <InputText v-model="code" id="paint-code" autocomplete="off" fluid />
    </div>
    <div class="form-field">
      <label for="paint-barcode">{{ t('paints.form.barcode') }}</label>
      <InputText
        v-model="barcode"
        id="paint-barcode"
        inputmode="numeric"
        autocomplete="off"
        fluid
      />
    </div>
    <div class="form-field">
      <label for="paint-hex">{{ t('paints.form.hex') }}</label>
      <div class="paint-form__hex">
        <InputText v-model="hex" id="paint-hex" autocomplete="off" placeholder="#C0392B" fluid />
        <PaintSwatch :hex="preview" :size="36" data-test="hex-preview" />
      </div>
      <span class="form-field__hint">{{ t('paints.form.hexHint') }}</span>
    </div>

    <div class="form-actions">
      <Button :label="t('common.cancel')" severity="secondary" text @click="router.push(backTo)" />
      <Button
        type="submit"
        :label="t('common.save')"
        :loading="saving"
        :disabled="!name.trim() || !catalog.brand_id"
      />
    </div>
  </form>
</template>

<style scoped>
.paint-form__hex {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
</style>
