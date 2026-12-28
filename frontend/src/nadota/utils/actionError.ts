import { toast } from 'vue-sonner'
import { nadotaT } from '../runtime/runtime'
import { resolveErrorHandling } from '../runtime/errors'

interface ActionFailure {
  isAxiosError?: boolean
  response?: { data?: unknown }
}

/** Tope del texto del servidor en el aviso (como `apiErrorDetail`). */
const MAX_LENGTH = 300

/**
 * El texto del aviso cuando falla ejecutar una acción (`POST …/actions/{key}`): el `message` de la
 * respuesta si trae uno (string no vacío), con **cualquier** código: 403, 404, 422 sin `errors`, 500…
 * El texto de axios («Request failed with status code 500», «Network Error») está en inglés fijo y nunca
 * sale: una respuesta sin `message` (la página del proxy) da el `fallback`, ya traducido, y una petición
 * sin respuesta (red, timeout), `nadota.connectionError`, como el export. Un `Error` que no es de una
 * petición (lo lanzó el handler de la acción) conserva su texto; sin él, el `fallback`.
 *
 * A diferencia de `apiErrorDetail` y `resourceActionErrorMessage`, **un 5xx sí muestra su texto**:
 * `ActionController::execute()` responde un 500 con un `message` genérico ya traducido
 * (`FAILURE_MESSAGE`) y solo pone la excepción con `app.debug`; el `ScopedActionController` de
 * SchoolAid hace lo mismo. Un 404 de un `findOrFail` trae el texto de Laravel con la clase del modelo
 * («No query results for model […]»): se muestra igual.
 */
export function actionErrorMessage(error: unknown, fallback: string): string {
  const failure = error && typeof error === 'object' ? (error as ActionFailure) : undefined
  const data = failure?.response?.data
  const message = data && typeof data === 'object' ? (data as { message?: unknown }).message : undefined

  if (typeof message === 'string' && message.trim() !== '') return message.trim().slice(0, MAX_LENGTH)
  if (failure?.response) return fallback
  if (failure?.isAxiosError) return nadotaT('nadota.connectionError')
  if (error instanceof Error && error.message) return error.message

  return fallback
}

/**
 * Avisa que una acción falló: pregunta antes a los handlers de la app (`resolveErrorHandling`, origen
 * `action`) y, si ninguno la atendió, un `toast.error` con `title` y el texto de `actionErrorMessage`.
 */
export function notifyActionFailure(error: unknown, title: string, fallback: string): void {
  const handling = resolveErrorHandling(error, 'action')
  if (handling.handled) return

  toast.error(title, {
    description: actionErrorMessage(error, fallback),
    ...handling.toast,
  })
}
