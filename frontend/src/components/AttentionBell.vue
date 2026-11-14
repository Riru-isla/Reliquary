<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter, type RouteLocationRaw } from 'vue-router'
import Popover from 'primevue/popover'
import { Bell } from 'lucide-vue-next'
import type { AttentionItem, AttentionSectionKey } from '@/api/attention'
import { useAttentionStore } from '@/stores/attention'

// The bell at the bottom of the side rail: a small yellow dot when something needs
// attention, and a panel listing it by section (01-collection, "attention bell").
const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const attention = useAttentionStore()
const panel = ref<InstanceType<typeof Popover> | null>(null)
const open = ref(false)

// Where each section's entries open.
const TARGETS: Record<AttentionSectionKey, (id: number) => RouteLocationRaw> = {
  models: (id) => ({ name: 'model', params: { id } }),
}

watch(() => route.fullPath, attention.load, { immediate: true })

const sections = computed(() => attention.sections.filter((section) => section.total > 0))
const label = computed(() =>
  attention.total
    ? t('attention.bellPending', { count: attention.total }, attention.total)
    : t('attention.bell'),
)

// A plain link (it can still open in a new tab), but the panel closes and the
// app navigates in one step: RouterLink's own handler didn't run once the panel
// started closing.
function go(target: RouteLocationRaw) {
  panel.value?.hide()
  void router.push(target)
}

function missing(item: AttentionItem) {
  const fields = item.missing_fields.map((field) => t(`collection.missing.${field}`)).join(', ')
  return t('collection.missing.label', { fields })
}
</script>

<template>
  <div class="attention-bell-root">
    <button
      type="button"
      class="attention-bell"
      :aria-label="label"
      aria-haspopup="dialog"
      :aria-expanded="open"
      data-test="attention-bell"
      @click="panel?.toggle($event)"
    >
      <span class="attention-bell__icon">
        <Bell :size="24" aria-hidden="true" />
        <span v-if="attention.total" class="attention-bell__dot" data-test="attention-bell-dot" />
      </span>
      <span class="attention-bell__label">{{ t('nav.alerts') }}</span>
    </button>

    <Popover ref="panel" @show="open = true" @hide="open = false">
      <div
        class="attention"
        role="dialog"
        :aria-label="t('attention.title')"
        data-test="attention-panel"
      >
        <h2 class="attention__title">{{ t('attention.title') }}</h2>
        <p v-if="!sections.length" class="muted attention__empty">{{ t('attention.allClear') }}</p>
        <section
          v-for="section in sections"
          :key="section.key"
          class="attention__section"
          :data-test="`attention-${section.key}`"
        >
          <h3 class="section__title">
            {{ t(`attention.sections.${section.key}`) }} · {{ section.total }}
          </h3>
          <ul class="list-reset">
            <li v-for="item in section.items" :key="item.id">
              <a
                :href="router.resolve(TARGETS[section.key](item.id)).href"
                class="attention__item"
                @click.prevent="go(TARGETS[section.key](item.id))"
              >
                <span class="attention__name">{{ item.name }}</span>
                <span class="muted attention__missing">{{ missing(item) }}</span>
              </a>
            </li>
          </ul>
          <p v-if="section.total > section.items.length" class="muted attention__more">
            {{ t('attention.more', { count: section.total - section.items.length }) }}
          </p>
        </section>
      </div>
    </Popover>
  </div>
</template>

<style scoped>
.attention-bell-root {
  display: flex;
}

.attention-bell {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  padding: 0;
  color: var(--app-text-muted);
  font: inherit;
  font-size: 0.75rem;
  background: none;
  border: none;
  cursor: pointer;
}

.attention-bell:hover,
.attention-bell[aria-expanded='true'] {
  color: var(--app-text);
}

.attention-bell__icon {
  position: relative;
  display: flex;
}

.attention-bell__dot {
  position: absolute;
  top: 0;
  right: 0;
  width: 0.5rem;
  height: 0.5rem;
  background: var(--app-attention);
  border-radius: 50%;
}

.attention {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  width: min(22rem, 80vw);
  max-height: 70vh;
  overflow-y: auto;
}

.attention__title {
  margin: 0;
  font-size: 1rem;
}

.attention__empty,
.attention__more {
  margin: 0;
  font-size: 0.875rem;
}

.attention__section {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.attention__item {
  display: flex;
  flex-direction: column;
  padding: 0.5rem;
  color: var(--app-text);
  text-decoration: none;
  border-radius: 0.375rem;
}

.attention__item:hover,
.attention__item:focus-visible {
  background: var(--app-background);
}

.attention__missing {
  font-size: 0.8125rem;
}
</style>
