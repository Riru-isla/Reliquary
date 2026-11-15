<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Pencil } from 'lucide-vue-next'
import { notePlaceParts, notePlaceRoute, type Note } from '@/api/notes'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatDate } from '@/i18n/format'

// Notes as tiles: the first photo leads ("+2" for more), then stage, where they
// belong (a link, when `showPlace`), the text and linked paints (03b-1).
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
      <a
        v-if="note.photos.length"
        :href="note.photos[0]!.urls.full"
        target="_blank"
        rel="noopener"
        class="note-list__cover"
      >
        <img :src="note.photos[0]!.urls.medium" alt="" loading="lazy" />
        <span v-if="note.photos.length > 1" class="note-list__more" data-test="note-more-photos">{{
          t('workbench.notes.morePhotos', { count: note.photos.length - 1 })
        }}</span>
      </a>
      <div class="note-list__content">
        <div class="note-list__meta">
          <StatusBadge v-if="note.stage && !hideStage" :label="t(`statuses.${note.stage}`)" />
          <StatusBadge
            v-if="note.status !== 'open'"
            :label="t(`workbench.notes.status.${note.status}`)"
            :tone="note.status === 'converted' ? 'success' : 'neutral'"
          />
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
        <RouterLink
          v-if="showPlace"
          :to="notePlaceRoute(note)"
          class="note-list__place"
          data-test="note-place-link"
          >{{ notePlaceParts(note.place).join(' · ') }}</RouterLink
        >
        <p v-if="note.body" class="note-list__body" :title="note.body">{{ note.body }}</p>
        <ul v-if="note.paints.length" class="list-reset note-list__paints">
          <li v-for="paint in note.paints" :key="paint.id" class="note-list__paint">
            <PaintSwatch :hex="paint.hex" :size="12" />
            <span>{{ paint.name }}</span>
          </li>
        </ul>
      </div>
    </li>
  </ul>
</template>

<style scoped>
/* Tiles in a grid: one column on phones, as many ~15rem tiles as fit on wider screens,
   so a page of notes doesn't turn into a wall of full-width cards. */
.note-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
  align-items: start;
  gap: 0.75rem;
}

.note-list__note {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--app-nav-background);
  border: 1px solid var(--app-border);
  border-radius: 0.75rem;
}

.note-list__note--archived {
  opacity: 0.6;
}

.note-list__cover {
  position: relative;
  display: block;
}

.note-list__cover img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}

.note-list__more {
  position: absolute;
  right: 0.5rem;
  bottom: 0.5rem;
  padding: 0.125rem 0.5rem;
  color: var(--app-text);
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--app-nav-background);
  border-radius: 999px;
}

.note-list__content {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.75rem;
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
  font-size: 0.8125rem;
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

/* Long notes are shortened on the tile; the editor (pencil) shows everything. */
.note-list__body {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  white-space: pre-wrap;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 6;
  line-clamp: 6;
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
</style>
