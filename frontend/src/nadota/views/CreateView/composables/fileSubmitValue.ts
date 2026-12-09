/**
 * Lo que el form manda por un File/Image.
 *
 * - Un archivo elegido (File/Blob) o `clear` (quitar el guardado, `File::CLEAR_VALUE`) van tal cual.
 * - Sin tocar, el valor del form es lo guardado (`{path, url (firmada), name…}`) o null. El paquete
 *   con validación de upload rechaza eso con «debe ser un archivo»; vacío conserva el archivo
 *   (`fill()` no hace nada), así que va vacío.
 * - Salvo que el backend diga que el field es obligatorio en ese edit: con nadota 1.3.0 un File
 *   obligatorio solo pasa `required` con un valor, y lo guardado es lo único que hay. El paquete
 *   nuevo ya no lo marca obligatorio en el edit (conserva el guardado), así que este front sirve con
 *   las dos versiones, sin orden de despliegue.
 */
export const FILE_CLEAR_VALUE = 'clear'

export function fileSubmitValue(value: unknown, required: boolean | undefined): unknown {
  if (value instanceof Blob || value === FILE_CLEAR_VALUE) return value

  return required ? value : null
}
