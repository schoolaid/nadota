import type { AxiosError } from 'axios'
import { toast, type ExternalToast } from 'vue-sonner'
import { nadotaI18n } from '@/modules/nadota/runtime'
import { resolveErrorHandling } from '../runtime/errors'
import { refusalOptions } from './noticeOptions'
import type { ErrorOrigin } from '../runtime/types'

const t = (key: string) => nadotaI18n().global.t(key)

/** Lo pedido no se pudo: el aviso se queda hasta que lo cierren. */
const refuse = (message: string, options?: ErrorToastOptions) => toast.error(message, refusalOptions(message, options))

/**
 * Opciones extra del toast de error (p. ej. un botón de acción). Las suman los handlers de error de
 * dominio que la app pasa en `createNadota({ errors: { handlers } })`.
 */
export type ErrorToastOptions = ExternalToast

// Los 5xx reportados (schoolaid: Sentry) y su texto viven en el runtime; se reexportan para la app.
export { reportServerError, serverErrorText } from '../runtime/errors'
export type { ServerErrorReport } from '../runtime/types'

/**
 * Estructura de errores de validación de Laravel (422)
 */
export interface ValidationErrors {
  [field: string]: string[]
}

/**
 * Respuesta de error estándar de Laravel
 */
export interface LaravelErrorResponse {
  message: string
  errors?: ValidationErrors
}

/**
 * Opciones para el manejo de errores
 */
export interface ErrorHandlerOptions {
  /**
   * Función personalizada para manejar errores de validación (422)
   * Si no se proporciona, usa el handler por defecto
   */
  onValidationError?: (message: string, errors: ValidationErrors) => void

  /**
   * Función personalizada para manejar errores del servidor (500)
   * Si no se proporciona, usa el handler por defecto
   */
  onServerError?: (message: string) => void

  /**
   * Función personalizada para manejar errores de cliente (400, 401, 403, 404, etc)
   * Si no se proporciona, usa el handler por defecto
   */
  onClientError?: (message: string, statusCode: number) => void

  /**
   * Función personalizada para manejar errores de red
   * Si no se proporciona, usa el handler por defecto
   */
  onNetworkError?: (message: string) => void

  /**
   * Función que se ejecuta siempre, después de los handlers específicos
   */
  onError?: (error: Error) => void

  /**
   * Qué estaba haciendo nadota cuando falló (crear, editar, una acción…). Lo reciben los handlers de
   * error de dominio de la app. Default: `'other'`.
   */
  origin?: ErrorOrigin
}

/**
 * Handler por defecto para errores de validación (422)
 * Muestra el mensaje principal y los errores de cada campo
 */
export function defaultValidationErrorHandler(
  message: string,
  errors: ValidationErrors,
  toastOptions?: ErrorToastOptions,
): void {
  console.error('Validation Error:', message)
  console.error('Field Errors:', errors)

  // Mostrar mensaje principal
  refuse(message, toastOptions)

  // Mostrar el primer error de cada campo
  Object.values(errors).forEach((messages) => {
    const first = messages[0]
    if (first) refuse(first)
  })
}

/**
 * Handler por defecto para errores del servidor (500)
 */
export function defaultServerErrorHandler(message: string, toastOptions?: ErrorToastOptions): void {
  console.error('Server Error:', message)
  refuse(message || t('nadota.serverError'), toastOptions)
}

/**
 * Handler por defecto para errores de cliente (400, 401, 403, 404, etc)
 */
export function defaultClientErrorHandler(
  message: string,
  statusCode: number,
  toastOptions?: ErrorToastOptions,
): void {
  console.error(`Client Error (${statusCode}):`, message)

  switch (statusCode) {
    case 401:
      refuse(t('nadota.unauthorized'), toastOptions)
      break
    case 403:
      refuse(t('nadota.noPermissions'), toastOptions)
      break
    case 404:
      refuse(t('nadota.resourceNotFound'), toastOptions)
      break
    default:
      // Los handlers de dominio de la app pueden sumar opciones (p. ej. caja por turno: «Abrir turno»).
      refuse(message || t('nadota.errorOccurred'), toastOptions)
  }
}

/**
 * Handler por defecto para errores de red
 */
export function defaultNetworkErrorHandler(message: string, toastOptions?: ErrorToastOptions): void {
  console.error('Network Error:', message)
  refuse(t('nadota.connectionError'), toastOptions)
}

/**
 * Función principal para manejar errores de API
 *
 * @example
 * ```ts
 * // Uso básico con handlers por defecto
 * handleApiError(error)
 *
 * // Con handlers personalizados
 * handleApiError(error, {
 *   onValidationError: (message, errors) => {
 *     toast.error(message)
 *     setFormErrors(errors)
 *   },
 *   onServerError: (message) => {
 *     toast.error('Error del servidor')
 *   }
 * })
 *
 * // Con handler global adicional
 * handleApiError(error, {
 *   onError: (error) => {
 *     // Log a servicio de tracking
 *     trackError(error)
 *   }
 * })
 * ```
 */
export function handleApiError(error: Error, options?: ErrorHandlerOptions): void {
  // Primero los handlers de dominio de la app: pueden atender el error ellos (`handled`) o sumar
  // opciones al aviso de nadota (solo a los avisos por defecto, no a los handlers del llamador).
  const handling = resolveErrorHandling(error, options?.origin ?? 'other')
  if (handling.handled) {
    options?.onError?.(error)
    return
  }
  const toastOptions = handling.toast

  const axiosError = error as AxiosError<LaravelErrorResponse>

  // Si no hay respuesta del servidor (red caída, timeout): siempre el texto de conexión traducido. El
  // de axios («Network Error», «timeout of … exceeded») está en inglés fijo y no le dice nada al usuario.
  if (!axiosError.response) {
    const networkMessage = t('nadota.connectionError')
    if (options?.onNetworkError) options.onNetworkError(networkMessage)
    else defaultNetworkErrorHandler(networkMessage, toastOptions)
    options?.onError?.(error)
    return
  }

  const { status, data } = axiosError.response
  // Un 5xx nunca se muestra como texto: su `message`/`error` puede traer la excepción (SQL con
  // bindings, hashes, nombre de la BD). Sale el genérico; lo que explica algo al usuario llega como 4xx.
  const message =
    status >= 500 ? t('nadota.serverError') : data?.message || error.message || t('nadota.errorOccurred')

  // Error de validación (422)
  if (status === 422 && data?.errors) {
    if (options?.onValidationError) options.onValidationError(message, data.errors)
    else defaultValidationErrorHandler(message, data.errors, toastOptions)
    options?.onError?.(error)
    return
  }

  // Error del servidor (500+)
  if (status >= 500) {
    if (options?.onServerError) options.onServerError(message)
    else defaultServerErrorHandler(message, toastOptions)
    options?.onError?.(error)
    return
  }

  // Error de cliente (400-499)
  if (status >= 400 && status < 500) {
    if (options?.onClientError) options.onClientError(message, status)
    else defaultClientErrorHandler(message, status, toastOptions)
    options?.onError?.(error)
    return
  }

  // Cualquier otro error
  console.error('Unexpected Error:', error)
  options?.onError?.(error)
}

/**
 * Helper para extraer el primer error de validación
 * Útil para mostrar un solo mensaje de error
 */
export function getFirstValidationError(errors: ValidationErrors): string | null {
  const firstField = Object.keys(errors)[0]
  if (!firstField) return null

  const firstError = errors[firstField]?.[0]
  return firstError || null
}

/**
 * La razón que el API le da al usuario en un error 4xx: el primer error de validación (422 `errors`,
 * más específico que el `message` genérico de Laravel) o `message`. Recortada a 300 caracteres.
 *
 * **Un 5xx nunca da texto** (`null`): el 500 de nadota pone la excepción en `message`/`error`, y un
 * `QueryException` trae el SQL con sus bindings (hash de contraseña, nombre de la BD). Un mensaje de
 * negocio para el usuario llega como 422 (p. ej. el `beforeDelete` de un resource).
 */
export function apiErrorDetail(error: unknown): string | null {
  const response = (error as AxiosError<LaravelErrorResponse> | null | undefined)?.response
  const data = response?.data
  if (!response || !data || typeof data !== 'object' || (response.status ?? 0) >= 500) return null

  const firstFieldError = data.errors ? getFirstValidationError(data.errors) : null
  const detail = firstFieldError ?? (typeof data.message === 'string' && data.message.trim() ? data.message : null)

  return detail ? detail.slice(0, 300) : null
}

/**
 * Devuelve el mejor mensaje legible de un error de API, SIN mostrar toast.
 * Útil para feedback manual (diálogos de resultado, toasts propios).
 *
 * La razón del API si es un 4xx (ver `apiErrorDetail`); un 5xx o un error sin texto dan el
 * `fallback` o el genérico; sin respuesta, el de conexión.
 */
export function getApiErrorMessage(error: unknown, fallback?: string): string {
  if (!(error as AxiosError | null | undefined)?.response) {
    return fallback ?? t('nadota.connectionError')
  }

  return apiErrorDetail(error) ?? fallback ?? t('nadota.errorOccurred')
}

/**
 * Helper para convertir errores de validación a un objeto plano
 * Útil para formularios que esperan un error por campo
 */
export function flattenValidationErrors(errors: ValidationErrors): Record<string, string> {
  const flattened: Record<string, string> = {}

  Object.entries(errors).forEach(([field, messages]) => {
    flattened[field] = messages[0] || ''
  })

  return flattened
}
