import { nadotaT } from '@/modules/nadota/runtime'
import { apiErrorDetail } from '@/modules/nadota/utils/errorHandler'

interface FailedRequest {
  response?: { status?: number; data?: unknown }
}

/**
 * El export pide el archivo con `responseType: 'blob'`, así que el cuerpo de un error también llega
 * como `Blob` y no se puede leer su `message`. Si es un `Blob` con JSON, lo cambia **en el mismo
 * error** por el objeto leído: así lo ven también los handlers de la app (`resolveErrorHandling`).
 * Si no es JSON (una página de error del proxy, un archivo vacío), deja el `Blob` como estaba.
 */
export async function readBlobErrorBody(error: unknown): Promise<void> {
  const response = error && typeof error === 'object' ? (error as FailedRequest).response : undefined
  if (!response || !(response.data instanceof Blob)) return

  try {
    const parsed: unknown = JSON.parse(await response.data.text())
    if (parsed && typeof parsed === 'object') response.data = parsed
  } catch {
    // No es JSON: queda el Blob y el aviso usa el respaldo
  }
}

/**
 * El texto del aviso de un export fallido (con el cuerpo ya leído por `readBlobErrorBody`): el
 * `message` (o el primer error por campo) de un **4xx** (403 «Export is not enabled…», 422 «Too many
 * records…»). Un 5xx no muestra su texto, como en los CRUD (`apiErrorDetail`): el export no tiene
 * un 500 genérico ya traducido como el de las acciones y, sin `app.debug`, solo diría «Server Error».
 * El texto de axios está en inglés fijo («Request failed with status code 500», «Network Error») y nunca
 * sale: un 5xx da `nadota.serverError`; un 4xx sin `message`, `nadota.exportFailed`; sin respuesta (red
 * caída, timeout), `nadota.connectionError`.
 */
export function exportErrorMessage(error: Error): string {
  const response = (error as FailedRequest | null | undefined)?.response
  if (!response) return nadotaT('nadota.connectionError')

  return apiErrorDetail(error) ?? nadotaT((response.status ?? 0) >= 500 ? 'nadota.serverError' : 'nadota.exportFailed')
}
