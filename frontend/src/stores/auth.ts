import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as sessionApi from '@/api/session'
import type { Me } from '@/api/types'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<Me | null>(null)
  // True once we know whether a session cookie is valid (checked on first navigation).
  const checked = ref(false)

  const isAuthenticated = computed(() => user.value !== null)

  async function restore() {
    try {
      user.value = await sessionApi.fetchMe()
    } catch {
      user.value = null
    } finally {
      checked.value = true
    }
  }

  async function login(emailAddress: string, password: string) {
    user.value = await sessionApi.login(emailAddress, password)
    checked.value = true
  }

  async function logout() {
    try {
      await sessionApi.logout()
    } finally {
      clear()
    }
  }

  // Forget the user locally, for example after a 401 from any request.
  function clear() {
    user.value = null
    checked.value = true
  }

  return { user, checked, isAuthenticated, restore, login, logout, clear }
})
