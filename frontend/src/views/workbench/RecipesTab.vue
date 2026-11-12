<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Button from 'primevue/button'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import { BookOpen, Search } from 'lucide-vue-next'
import { listRecipes, type Recipe } from '@/api/workbench'
import EmptyState from '@/components/ui/EmptyState.vue'
import PaintSwatch from '@/components/paints/PaintSwatch.vue'
import { usePagedList } from '@/composables/usePagedList'

// The recipe library: search by name or by a paint the recipe uses.
const { t } = useI18n()
const query = ref('')
const list = usePagedList((page) => listRecipes(query.value.trim() || undefined, page))

let timer: ReturnType<typeof setTimeout> | undefined
watch(query, () => {
  clearTimeout(timer)
  timer = setTimeout(() => list.reload(), 300)
})

const swatches = (recipe: Recipe) =>
  [
    ...new Set(
      recipe.steps
        .flatMap((s) => s.paints)
        .map((p) => p.paint.hex)
        .filter(Boolean),
    ),
  ] as string[]

onMounted(() => list.reload())
</script>

<template>
  <div class="recipes__search">
    <IconField>
      <InputIcon><Search :size="16" aria-hidden="true" /></InputIcon>
      <InputText
        v-model="query"
        type="search"
        :aria-label="t('common.search')"
        :placeholder="t('workbench.searchRecipes')"
        data-test="search"
        fluid
      />
    </IconField>
  </div>
  <EmptyState
    v-if="!list.loading.value && !list.items.value.length"
    :icon="BookOpen"
    :title="query.trim() ? t('workbench.noResults') : t('workbench.empty.recipes.title')"
    :description="query.trim() ? undefined : t('workbench.empty.recipes.description')"
  />
  <ul v-else class="list-reset" data-test="recipes">
    <li v-for="recipe in list.items.value" :key="recipe.id">
      <RouterLink :to="{ name: 'recipe', params: { id: recipe.id } }" class="recipes__row">
        <span class="recipes__name">{{ recipe.name }}</span>
        <span class="recipes__swatches">
          <PaintSwatch
            v-for="hex in swatches(recipe).slice(0, 6)"
            :key="hex"
            :hex="hex"
            :size="16"
          />
        </span>
        <span class="muted recipes__count">{{
          t('workbench.recipe.stepsCount', recipe.steps.length)
        }}</span>
      </RouterLink>
    </li>
  </ul>
  <div v-if="list.nextPage.value" class="recipes__more">
    <Button
      :label="t('common.loadMore')"
      :loading="list.loading.value"
      text
      @click="list.loadMore()"
    />
  </div>
</template>

<style scoped>
.recipes__search {
  padding: 0 1rem 0.75rem;
}

.recipes__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-height: 3.25rem;
  padding: 0.625rem 1rem;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--app-border);
}

.recipes__name {
  flex: 1;
  font-weight: 600;
}

.recipes__swatches {
  display: flex;
  gap: 0.25rem;
}

.recipes__count {
  font-size: 0.8125rem;
}

.recipes__more {
  display: flex;
  justify-content: center;
  padding: 1rem;
}
</style>
