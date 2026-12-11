import { codeValue } from '../../../fields/codeValue'

/**
 * Un Code sobre una columna JSON (llega como objeto o lista) que el usuario no tocó: el form no lo
 * manda. nadota 1.3.0 asigna el texto tal cual y el cast `array` lo codifica otra vez (el modelo
 * vuelve a leer un string); sin la llave, `fill()` no toca la columna. El paquete nuevo decodifica
 * el texto (Code sobre una columna JSON), así que editarlo de verdad sí funciona con él.
 */
export function isUntouchedJsonCode(submitted: unknown, initial: unknown): boolean {
  return initial !== null && typeof initial === 'object' && submitted === codeValue(initial)
}
