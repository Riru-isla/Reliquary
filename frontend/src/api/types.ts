// Shapes shared by every endpoint (see 00-foundation, "API conventions").

export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details: Record<string, unknown>
  }
}

export interface PageMeta {
  page: number
  per_page: number
  total: number
  next: number | null
}

export interface Page<T> {
  data: T[]
  meta: PageMeta
}

export interface Me {
  id: number
  email_address: string
  account: { id: number; name: string }
}
