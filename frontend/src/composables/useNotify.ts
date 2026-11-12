import { useToast } from 'primevue/usetoast'
import { useI18n } from 'vue-i18n'
import { ApiError } from '@/api/client'

const KNOWN_ERRORS = [
  'unauthenticated',
  'not_found',
  'bad_request',
  'validation_failed',
  'rate_limited',
  'network_error',
  'server_error',
  'in_use',
  'empty_box',
  'invalid_quantity',
  'invalid_file',
  'owned_stock',
  'not_on_wishlist',
  'invalid_csv',
  'root_part',
] as const

// Short confirmation and error messages at the bottom of the screen.
export function useNotify() {
  const toast = useToast()
  const { t } = useI18n()

  function errorText(error: unknown): string {
    const code = error instanceof ApiError ? error.code : 'unknown'
    return t(
      (KNOWN_ERRORS as readonly string[]).includes(code) ? `errors.${code}` : 'errors.unknown',
    )
  }

  return {
    success: (summary: string) => toast.add({ severity: 'success', summary, life: 3000 }),
    error: (error: unknown) =>
      toast.add({ severity: 'error', summary: errorText(error), life: 5000 }),
    errorText,
  }
}
