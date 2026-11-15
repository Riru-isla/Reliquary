<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Pencil } from 'lucide-vue-next'
import { notePlaceParts, notePlaceRoute, type Note } from '@/api/notes'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatDate } from '@/i18n/format'

// Notes as cards: stage, where they belong (a link, when `showPlace`), the text,
// linked paints and photos (03-workbench, "Phase 03b-1").
// `hideStage` when the list is already grouped by stage (a miniature's timeline).
defineProps<{ notes: Note[]; showPlace?: boolean; hideStage?: boolean }>()
const emit = defineEmits<{ edit: [Note] }>()

const { t, locale } = useI18n()
</script>

<template>
  <ul class="list-reset note-list" data-test="note-list">
    <li
      v-for="note in notes"
      :key="note.id"
      class="note-list__note"
      :class="{ 'note-list__note--archived': note.status === 'archived' }"
      :data-test="`note-${note.id}`"
    >
      <div class="note-list__meta">
        <StatusBadge v-if="note.stage && !hideStage" :label="t(`statuses.${note.stage}`)" />
        <StatusBadge
          v-if="note.status !== 'open'"
          :label="t(`workbench.notes.status.${note.status}`)"
          :tone="note.status === 'converted' ? 'success' : 'neutral'"
        />
        <RouterLink
          v-if="showPlace"
          :to="notePlaceRoute(note)"
          class="note-list__place"
          data-test="note-place-link"
          >{{ notePlaceParts(note.place).join(' · ') }}</RouterLink
        >
        <span class="muted note-list__date">{{ formatDate(note.created_at, locale) }}</span>
        <button
          type="button"
          class="note-list__edit"
          :aria-label="t('workbench.notes.edit')"
          data-test="note-edit"
          @click="emit('edit', note)"
        >
          <Pencil :size="14" aria-hidden="true" />
        </button>
      </div>
      <p v-if="note.body" class="note-list__body">{{ note.body }}</p>
      <ul v-if="note.paints.length" class="list-reset note-list__paints">
        <li v-for="paint in note.paints" :key="paint.id" class="note-list__paint">
          <PaintSwatch :hex="paint.hex" :size="12" />
          <span>{{ paint.name }}</span>
        </li>
      </ul>
      <ul v-if="note.photos.length" class="list-reset note-list__photos">
        <li v-for="photo in note.photos" :key="photo.id">
          <a :href="photo.urls.full" target="_blank" rel="noopener">
            <img :src="photo.urls.thumb" alt="" loading="lazy" />
          </a>
        </li>
      </ul>
    </li>
  </ul>
</template>

<style scoped>
.note-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.note-list__note {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
  background: var(--app-nav-background);
  border: 1px solid var(--app-border);
  border-radius: 0.75rem;
}

.note-list__note--archived {
  opacity: 0.6;
}

.note-list__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8125rem;
}

.note-list__place {
  color: var(--app-text);
  font-weight: 600;
}

.note-list__date {
  margin-left: auto;
}

.note-list__edit {
  display: inline-flex;
  padding: 0.25rem;
  color: var(--app-text-muted);
  background: none;
  border: none;
  border-radius: 0.375rem;
  cursor: pointer;
}

.note-list__edit:hover,
.note-list__edit:focus-visible {
  color: var(--app-text);
}

.note-list__body {
  margin: 0;
  white-space: pre-wrap;
}

.note-list__paints {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.note-list__paint {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.125rem 0.5rem;
  font-size: 0.8125rem;
  border: 1px solid var(--app-border);
  border-radius: 999px;
}

.note-list__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.note-list__photos img {
  display: block;
  width: 5rem;
  height: 5rem;
  object-fit: cover;
  border-radius: 0.375rem;
}
</style>
