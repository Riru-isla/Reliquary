import type { Component } from 'vue'
import { Boxes, Brush, Ellipsis, Palette, Sparkles } from 'lucide-vue-next'

export interface Tab {
  name: string // route name
  labelKey: string // i18n key
  icon: Component
  enabled: boolean // tabs of modules not built yet stay hidden
}

// Order and names from 00-foundation, "Decisions" (names are provisional).
export const TABS: readonly Tab[] = [
  { name: 'collection', labelKey: 'nav.collection', icon: Boxes, enabled: true },
  { name: 'paints', labelKey: 'nav.paints', icon: Palette, enabled: false },
  { name: 'workbench', labelKey: 'nav.workbench', icon: Brush, enabled: false },
  { name: 'assistant', labelKey: 'nav.assistant', icon: Sparkles, enabled: false },
  { name: 'more', labelKey: 'nav.more', icon: Ellipsis, enabled: true },
]

export const visibleTabs = () => TABS.filter((tab) => tab.enabled)
