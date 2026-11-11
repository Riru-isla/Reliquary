import { mount, type ComponentMountingOptions } from '@vue/test-utils'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import PrimeVue from 'primevue/config'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import type { Component } from 'vue'
import { i18n } from '@/i18n'
import { routes } from '@/router'

export function makeRouter(): Router {
  return createRouter({ history: createMemoryHistory(), routes })
}

// Mounts a component with the same plugins as the app (i18n in English).
export function mountWithPlugins<C extends Component>(
  component: C,
  options: ComponentMountingOptions<C> & { router?: Router; pinia?: Pinia } = {},
) {
  const { router = makeRouter(), pinia = createPinia(), ...rest } = options
  setActivePinia(pinia)
  i18n.global.locale.value = 'en'
  const wrapper = mount(component, {
    ...rest,
    global: { plugins: [pinia, i18n, PrimeVue, router], ...rest.global },
  } as ComponentMountingOptions<C>)
  return { wrapper, router, pinia }
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export const ME = { id: 1, email_address: 'painter@example.com', account: { id: 1, name: 'Desk' } }
