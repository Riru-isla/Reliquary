# Reliquary frontend

Vue 3 + Vite + TypeScript PWA, with PrimeVue 4.5, vue-i18n and Pinia.
See the [root README](../README.md) for setup, commands and conventions.

- `src/api/` typed API client (`apiRequest`, `ApiError`) and endpoint functions
- `src/stores/` Pinia stores (auth, preferences)
- `src/i18n/`, `src/locales/` translations (English and Spanish)
- `src/theme/` the PrimeVue preset and app color tokens (the only place colors are defined)
- `src/components/ui/` shared wrappers: PageHeader, EmptyState, StatusBadge, ListItem
- `src/navigation/tabs.ts` the main tabs (modules not built yet stay hidden)
