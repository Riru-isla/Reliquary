<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Photo } from '@/api/collection'
import type { Note } from '@/api/notes'
import { MINIATURE_STATUSES, type MiniatureStatus } from '@/api/workbench'
import NoteList from '@/components/workbench/NoteList.vue'

// A miniature's notes and photos as a timeline by stage: in the box → done, then notes
// without a stage. Photos already shown in a note aren't repeated (03b-1).
const props = defineProps<{ notes: Note[]; photos: Photo[] }>()
const emit = defineEmits<{ edit: [Note] }>()

const { t } = useI18n()

const groups = computed(() => {
  const inNotes = new Set(props.notes.flatMap((note) => note.photos.map((photo) => photo.id)))
  const stages: (MiniatureStatus | null)[] = [...MINIATURE_STATUSES, null]
  return stages
    .map((stage) => ({
      stage,
      notes: props.notes.filter((note) => note.stage === stage),
      photos: props.photos.filter(
        (photo) => (photo.stage ?? null) === stage && !inNotes.has(photo.id),
      ),
    }))
    .filter((group) => group.notes.length || group.photos.length)
})
</script>

<template>
  <p v-if="!groups.length" class="muted timeline__empty">{{ t('workbench.notes.noneYet') }}</p>
  <section
    v-for="group in groups"
    :key="group.stage ?? 'none'"
    class="timeline__stage"
    :data-test="`stage-${group.stage ?? 'none'}`"
  >
    <h3 class="section__title">
      {{ group.stage ? t(`statuses.${group.stage}`) : t('workbench.notes.noStage') }}
    </h3>
    <NoteList
      v-if="group.notes.length"
      :notes="group.notes"
      hide-stage
      @edit="(note) => emit('edit', note)"
    />
    <ul v-if="group.photos.length" class="list-reset timeline__photos">
      <li v-for="photo in group.photos" :key="photo.id">
        <a :href="photo.urls.full" target="_blank" rel="noopener">
          <img :src="photo.urls.thumb" alt="" loading="lazy" />
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.timeline__empty {
  margin: 0;
  font-size: 0.875rem;
}

.timeline__stage {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.timeline__photos {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
}

.timeline__photos img {
  display: block;
  width: 7.5rem;
  height: 7.5rem;
  object-fit: cover;
  border-radius: 0.5rem;
}
</style>
