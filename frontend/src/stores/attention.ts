import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getAttention, type AttentionSection } from '@/api/attention'

// The bell's content, refreshed on every navigation and after changes that can
// complete a record (a photo upload). A failed refresh keeps what was shown: the
// bell is a quiet reminder, never an error source.
export const useAttentionStore = defineStore('attention', () => {
  const total = ref(0)
  const sections = ref<AttentionSection[]>([])

  async function load() {
    try {
      const attention = await getAttention()
      total.value = attention.total
      sections.value = attention.sections
    } catch {
      // keep the previous state
    }
  }

  return { total, sections, load }
})
