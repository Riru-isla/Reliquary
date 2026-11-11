import { apiRequest } from './client'
import type { Me } from './types'

export async function login(emailAddress: string, password: string): Promise<Me> {
  const response = await apiRequest<{ data: Me }>('/session', {
    method: 'POST',
    body: { email_address: emailAddress, password },
    skipUnauthorizedHandler: true,
  })
  return response.data
}

export async function logout(): Promise<void> {
  await apiRequest<void>('/session', { method: 'DELETE', skipUnauthorizedHandler: true })
}

export async function fetchMe(): Promise<Me> {
  const response = await apiRequest<{ data: Me }>('/me', { skipUnauthorizedHandler: true })
  return response.data
}
