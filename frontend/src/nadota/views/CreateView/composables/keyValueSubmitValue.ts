/**
 * Lo que el form manda por un KeyValue: un objeto sin pares va vacío (''), no como `{}`.
 *
 * FormData convierte el objeto vacío en el texto '{}', y nadota 1.3.0 lo asigna tal cual a la columna
 * (cast `array`): queda el string "{}" donde la app espera un arreglo. Vacío ('') se guarda null. El
 * paquete nuevo ya trata '{}' como vacío (KeyValue::fill()); esto protege con las dos versiones.
 */
export function keyValueSubmitValue(value: unknown): unknown {
  const isEmptyObject = value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0

  return isEmptyObject ? '' : value
}
