import { notifyActionFailure } from './actionError'
import { errorsWithLabels } from './messageWithLabel'

/** Los textos del aviso: el título (`nadota.actionError`) y el respaldo (`nadota.unexpectedError`), ya traducidos. */
export interface ActionFailureTexts {
  title: string
  fallback: string
}

interface ValidationFailure {
  response?: { status?: number; data?: { errors?: Record<string, string[]> } }
}

/**
 * El `catch` de `executeApiAction` en `ShowView` e `IndexView` (acción del API con dialog: campos,
 * confirmación o componente):
 * - un 422 con `errors` devuelve los errores por campo para el dialog, con la etiqueta traducida del
 *   field en vez del atributo (G10, ver `errorsWithLabels`), y no avisa;
 * - cualquier otro fallo (403, 404, 422 sin `errors`, 500, red) avisa con `notifyActionFailure` (el
 *   `message` del servidor) y devuelve `null`.
 *
 * En los dos casos el dialog sigue abierto: lo cierra la vista solo cuando la acción sale bien.
 */
export function apiActionDialogFailure(
  error: unknown,
  fields: readonly { attribute: string; label: string }[],
  translateLabel: (label: string) => string,
  texts: ActionFailureTexts,
): Record<string, string[]> | null {
  const response = error && typeof error === 'object' ? (error as ValidationFailure).response : undefined
  const errors = response?.status === 422 ? response.data?.errors : undefined

  if (errors) {
    return errorsWithLabels(errors, (attribute) => {
      const label = fields.find((field) => field.attribute === attribute)?.label
      return label ? translateLabel(label) : ''
    })
  }

  notifyActionFailure(error, texts.title, texts.fallback)
  return null
}

/**
 * Una acción del API sin dialog lanzada desde el índice falló. Desde una **fila** avisa
 * (`useIndexActions.runAction` no avisa: las acciones de CRUD del índice lo hacen ellas mismas); en
 * **lote** (`target` es una lista) no, porque ya avisa `runBulkAction`. La vista relanza el error después.
 */
export function notifyApiActionRowFailure(error: unknown, target: unknown, texts: ActionFailureTexts): void {
  if (Array.isArray(target)) return
  notifyActionFailure(error, texts.title, texts.fallback)
}
