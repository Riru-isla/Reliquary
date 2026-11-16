import { createRouter, createWebHistory, type Router, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import AppShell from '@/layouts/AppShell.vue'

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean // reachable without signing in
  }
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true },
  },
  {
    path: '/',
    component: AppShell,
    children: [
      { path: '', redirect: { name: 'collection' } },
      {
        path: 'collection',
        name: 'collection',
        component: () => import('@/views/CollectionView.vue'),
      },
      {
        path: 'collection/models/new',
        name: 'model-new',
        component: () => import('@/views/collection/ModelFormView.vue'),
      },
      {
        path: 'collection/models/:id',
        name: 'model',
        component: () => import('@/views/collection/ModelDetailView.vue'),
        props: true,
      },
      {
        path: 'collection/models/:id/edit',
        name: 'model-edit',
        component: () => import('@/views/collection/ModelFormView.vue'),
        props: true,
      },
      {
        path: 'collection/boxes/new',
        name: 'box-new',
        component: () => import('@/views/collection/BoxFormView.vue'),
      },
      {
        path: 'collection/boxes/:id',
        name: 'box',
        component: () => import('@/views/collection/BoxDetailView.vue'),
        props: true,
      },
      {
        path: 'collection/boxes/:id/edit',
        name: 'box-edit',
        component: () => import('@/views/collection/BoxFormView.vue'),
        props: true,
      },
      { path: 'paints', name: 'paints', component: () => import('@/views/PaintsView.vue') },
      {
        path: 'paints/new',
        name: 'paint-new',
        component: () => import('@/views/paints/PaintFormView.vue'),
      },
      {
        path: 'paints/import',
        name: 'paint-import',
        component: () => import('@/views/paints/PaintImportView.vue'),
      },
      {
        path: 'paints/:id',
        name: 'paint',
        component: () => import('@/views/paints/PaintDetailView.vue'),
        props: true,
      },
      {
        path: 'paints/:id/edit',
        name: 'paint-edit',
        component: () => import('@/views/paints/PaintFormView.vue'),
        props: true,
      },
      {
        path: 'workbench',
        name: 'workbench',
        component: () => import('@/views/WorkbenchView.vue'),
      },
      {
        path: 'workbench/armies/new',
        name: 'army-new',
        component: () => import('@/views/workbench/ArmyFormView.vue'),
      },
      {
        path: 'workbench/armies/:id',
        name: 'army',
        component: () => import('@/views/workbench/ArmyView.vue'),
        props: true,
      },
      {
        path: 'workbench/armies/:id/edit',
        name: 'army-edit',
        component: () => import('@/views/workbench/ArmyFormView.vue'),
        props: true,
      },
      {
        path: 'workbench/projects/new',
        name: 'project-new',
        component: () => import('@/views/workbench/ProjectFormView.vue'),
      },
      {
        path: 'workbench/projects/:id',
        name: 'project',
        component: () => import('@/views/workbench/ProjectView.vue'),
        props: true,
      },
      {
        path: 'workbench/projects/:id/edit',
        name: 'project-edit',
        component: () => import('@/views/workbench/ProjectFormView.vue'),
        props: true,
      },
      {
        path: 'workbench/kits/:kitId/miniatures/:id',
        name: 'miniature',
        component: () => import('@/views/workbench/MiniatureView.vue'),
        props: true,
      },
      {
        path: 'workbench/kits/:id',
        name: 'kit',
        component: () => import('@/views/workbench/PaintingView.vue'),
        props: true,
      },
      {
        path: 'workbench/schemes/:id',
        name: 'scheme',
        component: () => import('@/views/workbench/SchemeEditorView.vue'),
        props: true,
      },
      {
        path: 'workbench/recipes/new',
        name: 'recipe-new',
        component: () => import('@/views/workbench/RecipeEditorView.vue'),
      },
      {
        path: 'workbench/recipes/:id',
        name: 'recipe',
        component: () => import('@/views/workbench/RecipeEditorView.vue'),
        props: true,
      },
      { path: 'more', name: 'more', component: () => import('@/views/MoreView.vue') },
      {
        path: 'more/paint-catalog',
        name: 'paint-catalog',
        component: () => import('@/views/paints/PaintCatalogView.vue'),
      },
      {
        path: 'more/games',
        name: 'games-factions',
        component: () => import('@/views/collection/GamesFactionsView.vue'),
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: { name: 'collection' } },
]

export function installAuthGuard(router: Router) {
  router.beforeEach(async (to) => {
    const auth = useAuthStore()
    if (!auth.checked) await auth.restore()

    if (to.meta.public) {
      return auth.isAuthenticated && to.name === 'login' ? { name: 'collection' } : true
    }
    if (!auth.isAuthenticated) {
      return { name: 'login', query: { redirect: to.fullPath } }
    }
    return true
  })
}

export function createAppRouter() {
  const router = createRouter({ history: createWebHistory(import.meta.env.BASE_URL), routes })
  installAuthGuard(router)
  return router
}
