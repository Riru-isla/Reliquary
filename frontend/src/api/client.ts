import type { ApiErrorBody } from './types'

export const API_BASE = '/api/v1'

// Every failed request becomes an ApiError with a stable `code`, which the UI
// translates (`errors.<code>`). The backend never sends user-facing text.
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

type UnauthorizedHandler = () => void
let onUnauthorized: UnauthorizedHandler | null = null

// Called on any 401, except requests that opt out (login, the initial session check).
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  onUnauthorized = handler
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Record<string, string | number | undefined>
  skipUnauthorizedHandler?: boolean
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value))
  }
  const search = params.toString()
  return `${API_BASE}${path}${search ? `?${search}` : ''}`
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorBody).error?.code === 'string'
  )
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, skipUnauthorizedHandler = false } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'network_error', 'The request could not reach the server')
  }

  if (response.status === 204) return undefined as T

  const payload = await readJson(response)

  if (!response.ok) {
    if (response.status === 401 && !skipUnauthorizedHandler) onUnauthorized?.()
    if (isApiErrorBody(payload)) {
      const { code, message, details } = payload.error
      throw new ApiError(response.status, code, message, details)
    }
    const code = response.status >= 500 ? 'server_error' : 'unknown'
    throw new ApiError(response.status, code, `HTTP ${response.status}`)
  }

  return payload as T
}

// The i18n key for showing an error to the user.
export function errorMessageKey(error: unknown, knownCodes: readonly string[]): string {
  if (error instanceof ApiError && knownCodes.includes(error.code)) return `errors.${error.code}`
  return 'errors.unknown'
}
