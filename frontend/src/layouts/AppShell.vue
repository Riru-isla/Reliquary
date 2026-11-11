<script setup lang="ts">
import AppNav from '@/components/AppNav.vue'
</script>

<template>
  <div class="app-shell">
    <main class="app-shell__main">
      <RouterView />
    </main>
    <AppNav />
  </div>
</template>

<style scoped>
.app-shell__main {
  min-height: 100dvh;
  padding-bottom: calc(var(--app-nav-height) + env(safe-area-inset-bottom));
}

@media (min-width: 768px) {
  .app-shell__main {
    max-width: 60rem;
    padding-bottom: 0;
    margin-left: var(--app-rail-width);
  }
}
</style>
