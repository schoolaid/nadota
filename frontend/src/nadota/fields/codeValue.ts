/**
 * El texto que muestra un Code (listado, detalle, form). Un Code sobre una columna JSON llega como
 * objeto o lista (p. ej. `checkout.items`, `registration-request.data`): con `String()` salía
 * «[object Object]», y en el form eso se guardaba encima de los datos. Ahora va como JSON con sangría.
 */
export function codeValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'object') return JSON.stringify(value, null, 2)

  return String(value)
}
