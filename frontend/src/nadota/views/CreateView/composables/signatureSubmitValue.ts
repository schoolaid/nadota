/**
 * Lo que el form manda por un Signature (paquete con FLD-001: `fill()` corre).
 *
 * - Una firma nueva (data URL) va tal cual.
 * - Quitar una firma guardada manda `clear` (`Signature::CLEAR_VALUE`, el mismo de File).
 * - Sin tocar, el valor del form es lo guardado (`{type, path, url}` en disco, o el data URL): no se
 *   manda. Con el paquete nuevo `''` también borra, y multipart no tiene null (sale `''`), así que
 *   mandar lo guardado o vacío podía borrar la firma en un edit sin tocarla.
 *
 * Devuelve `undefined` cuando el campo no se manda.
 */
export const SIGNATURE_CLEAR_VALUE = 'clear'

const isDrawn = (value: unknown): value is string => typeof value === 'string' && value.startsWith('data:image/')

const isEmpty = (value: unknown) => value === null || value === undefined || value === ''

export function signatureSubmitValue(value: unknown, savedValue: unknown): unknown {
  if (value === SIGNATURE_CLEAR_VALUE) return value
  if (isEmpty(value)) return isEmpty(savedValue) ? undefined : SIGNATURE_CLEAR_VALUE
  if (isDrawn(value) && value !== savedValue) return value
  return undefined
}
