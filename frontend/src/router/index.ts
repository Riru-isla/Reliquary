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
      { path: 'more', name: 'more', component: () => import('@/views/MoreView.vue') },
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
