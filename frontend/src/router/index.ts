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
      { path: 'more', name: 'more', component: () => import('@/views/MoreView.vue') },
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
