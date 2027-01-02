import { nadotaT } from '../runtime/runtime'

/**
 * Los textos fijos en inglés con los que el servidor niega una acción, o dice que terminó
 * (`ActionController`, `ActionExecutionService` y los de Laravel), y el nuestro para cada uno. El spec comprueba que el
 * paquete los sigue mandando así.
 */
const OWN_TEXTS = new Map([
  ['Resource not found.', 'nadota.recordNotFound'],
  ['The selected resources were not found.', 'nadota.recordsNotFound'],
  ['You are not authorized to run this action on the selected resources.', 'nadota.actionNotAuthorized'],
  ['This action is unauthorized.', 'nadota.actionNotAuthorized'],
  ['Action not found.', 'nadota.actionNoLongerAvailable'],
  ['No resources selected.', 'nadota.noRecordsSelected'],
  ['Action executed successfully.', 'nadota.actionCompleted'],
])

/** El 404 de Laravel trae la clase del modelo: «No query results for model [App\Models\…] 7». */
const MODEL_NOT_FOUND = 'No query results for model'

/**
 * El texto propio, en el idioma elegido, para un `message` fijo del servidor; `null` si no es uno de
 * ellos. El idioma del servidor no siempre es el del panel, así que se traduce aquí. Un motivo que
 * escribió la app (una regla de negocio, su propia traducción) no está en la lista y se muestra igual.
 */
export function ownServerText(message: unknown): string | null {
  if (typeof message !== 'string') return null

  const text = message.trim()
  if (text.startsWith(MODEL_NOT_FOUND)) return nadotaT('nadota.recordNotFound')

  const key = OWN_TEXTS.get(text)
  return key === undefined ? null : nadotaT(key)
}
