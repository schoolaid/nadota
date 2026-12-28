import { toast } from 'vue-sonner'
import { resolveErrorHandling } from '../runtime/errors'
import { noticeOptions, showRefusal } from './noticeOptions'
import type { ActionResponse } from '../types/ActionTypes'

interface ActionFailure {
  response?: { data?: unknown }
}

/** Tope del texto del servidor en el aviso (como `apiErrorDetail`). */
const MAX_LENGTH = 300

/**
 * El texto del aviso cuando falla ejecutar una acción (`POST …/actions/{key}`): el `message` de la
 * respuesta si trae uno (string no vacío), con **cualquier** código: 403, 404, 422 sin `errors`, 500…
 * Sin `message` (error de red, timeout, una respuesta sin JSON) queda el texto del error (el de axios)
 * y, si no es un `Error`, el `fallback`.
 *
 * A diferencia de `apiErrorDetail` y `resourceActionErrorMessage`, **un 5xx sí muestra su texto**:
 * `ActionController::execute()` responde un 500 con un `message` genérico ya traducido
 * (`FAILURE_MESSAGE`) y solo pone la excepción con `app.debug`; el `ScopedActionController` de
 * SchoolAid hace lo mismo. Un 404 de un `findOrFail` trae el texto de Laravel con la clase del modelo
 * («No query results for model […]»): se muestra igual.
 */
export function actionErrorMessage(error: unknown, fallback: string): string {
  const data = error && typeof error === 'object' ? (error as ActionFailure).response?.data : undefined
  const message = data && typeof data === 'object' ? (data as { message?: unknown }).message : undefined

  if (typeof message === 'string' && message.trim() !== '') return message.trim().slice(0, MAX_LENGTH)
  if (error instanceof Error && error.message) return error.message

  return fallback
}

/**
 * Avisa que una acción falló: pregunta antes a los handlers de la app (`resolveErrorHandling`, origen
 * `action`) y, si ninguno la atendió, un `toast.error` con `title` y el texto de `actionErrorMessage`,
 * que se queda hasta que lo cierren.
 */
export function notifyActionFailure(error: unknown, title: string, fallback: string): void {
  const handling = resolveErrorHandling(error, 'action')
  if (handling.handled) return

  showRefusal(title, {
    description: actionErrorMessage(error, fallback),
    ...handling.toast,
  })
}

/** Si lo que devolvió el handler de una acción es un rechazo del servidor (`Action::danger`), ya avisado. */
export function wasRefused(answer: void | ActionResponse): boolean {
  return answer?.type === 'danger'
}

/**
 * Muestra lo que contestó una acción (`Action::message` / `Action::danger`). Un `danger` es un rechazo: se
 * queda hasta que lo cierren. Un `message`, solo si es largo.
 */
export function notifyActionAnswer(type: 'message' | 'danger', message: string): void {
  if (type === 'danger') showRefusal(message)
  else toast.success(message, noticeOptions(message))
}
