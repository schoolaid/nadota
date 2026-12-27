import type { ExternalToast } from 'vue-sonner'
import { nadotaI18n } from '@/modules/nadota/runtime'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { showRefusal } from '@/modules/nadota/utils/noticeOptions'

interface ServerErrorBody {
  message?: unknown
  error?: unknown
  errors?: Record<string, unknown>
}

interface ServerError {
  response?: { status?: number; data?: ServerErrorBody }
}

/**
 * Textos fijos en inglés que nadota (o Laravel) pone en `message` cuando la operación revienta.
 * No dicen nada al usuario: el motivo, si lo hay, viene en `error`.
 */
const GENERIC_SERVER_MESSAGES = [
  'Failed to delete resource',
  'Failed to restore resource',
  'Failed to permanently delete resource',
  'Failed to create resource',
  'Failed to update resource',
  'Delete operation failed',
  'Validation failed',
  'Server Error',
  'This action is unauthorized.',
  'Forbidden',
]

/** Excepciones crudas que no se le muestran al usuario tal cual. */
const TECHNICAL_PATTERNS = ['SQLSTATE', 'No query results for model']

const FOREIGN_KEY_PATTERNS = ['foreign key constraint', 'Integrity constraint']

function serverResponse(error: unknown): ServerError['response'] {
  return error && typeof error === 'object' ? (error as ServerError).response : undefined
}

function readable(text: unknown): text is string {
  return (
    typeof text === 'string' &&
    text.trim() !== '' &&
    !GENERIC_SERVER_MESSAGES.includes(text.trim()) &&
    !TECHNICAL_PATTERNS.some(pattern => text.includes(pattern))
  )
}

/**
 * Mensaje para el toast cuando falla eliminar, restaurar o eliminar permanentemente un registro
 * nadota.
 *
 * - Una llave foránea (el registro tiene otros que dependen de él) → texto propio en español.
 * - 403 → «No tienes permiso…».
 * - Si el backend explicó el motivo en un 4xx, va ese texto: en `message` (un 422 de una regla de
 *   negocio, como el `beforeDelete` de un resource) o, si `message` es el genérico en inglés de
 *   nadota, en `error`.
 * - Un 5xx nunca muestra su texto: va el `fallback` traducido (solo se mira para reconocer la llave
 *   foránea de arriba, sin mostrarlo).
 */
export function resourceActionErrorMessage(error: unknown, fallback: string): string {
  const response = serverResponse(error)
  const data = response?.data
  const texts = [data?.message, data?.error].filter((text): text is string => typeof text === 'string')

  if (texts.some(text => FOREIGN_KEY_PATTERNS.some(pattern => text.includes(pattern)))) {
    return nadotaI18n().global.t('resources.cannotDeleteHasRelatedRecords')
  }

  if (response?.status === 403) {
    return nadotaI18n().global.t('resources.notAuthorizedForAction')
  }

  return explainedMessage(response) ?? fallback
}

/**
 * El motivo que el backend le explica al usuario. **Nunca el texto de un 5xx** (ni `message` ni
 * `error`: puede traer SQL, hashes o el nombre de la BD); un motivo de negocio llega como 4xx, p. ej.
 * el `beforeDelete` de un resource como 422.
 */
function explainedMessage(response: ServerError['response']): string | null {
  if ((response?.status ?? 0) >= 500) return null

  const message = response?.data?.message
  const detail = response?.data?.error

  if (readable(message)) return message
  if (readable(detail)) return detail

  return null
}

/** Cuántos campos marcó un 422 con `errors`; 0 si el error es otro. */
function fieldErrorCount(response: ServerError['response']): number {
  const fieldErrors = response?.data?.errors
  if (response?.status !== 422 || !fieldErrors || typeof fieldErrors !== 'object') return 0
  return Object.keys(fieldErrors).length
}

/**
 * Mensaje para el toast cuando falla crear o editar. Un 422 con `errors` ya dejó el texto en cada
 * campo (CreateView los pinta), así que el toast solo avisa que hay campos que revisar, igual que la
 * validación del navegador. Sin `errors`, el texto del backend si explica algo; si no, el respaldo.
 */
export function resourceSaveErrorMessage(error: unknown, fallback: string): string {
  const response = serverResponse(error)
  const count = fieldErrorCount(response)

  if (count > 0) return nadotaI18n().global.t('nadota.formHasErrors', { count }, count)

  if (response?.status === 403) {
    return nadotaI18n().global.t('resources.notAuthorizedForAction')
  }

  return explainedMessage(response) ?? fallback
}

/**
 * Muestra ese aviso. Un rechazo se queda hasta que lo cierren. «Revisa el campo marcado» no: el motivo ya
 * está en el campo, y el aviso seguiría ahí después de corregirlo y guardar.
 */
export function notifySaveFailure(error: unknown, message: string, options?: ExternalToast): void {
  if (fieldErrorCount(serverResponse(error)) > 0) useNotify().error(message, options)
  else showRefusal(message, options)
}
