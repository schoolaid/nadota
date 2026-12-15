import { nadotaT } from '@/modules/nadota/runtime'
import { getApiErrorMessage } from '@/modules/nadota/utils/errorHandler'

interface FailedRequest {
  response?: { data?: unknown }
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
 * records…»). Un 5xx no muestra su texto, como en los CRUD (`getApiErrorMessage`): el export no tiene
 * un 500 genérico ya traducido como el de las acciones y, sin `app.debug`, solo diría «Server Error».
 * Con respuesta pero sin eso queda el texto del error, el de axios, como antes. Sin respuesta (red
 * caída, timeout) sale `nadota.connectionError`: el «Network Error» de axios está en inglés fijo.
 */
export function exportErrorMessage(error: Error): string {
  if (!(error as FailedRequest | null | undefined)?.response) return nadotaT('nadota.connectionError')

  return getApiErrorMessage(error, error.message)
}
