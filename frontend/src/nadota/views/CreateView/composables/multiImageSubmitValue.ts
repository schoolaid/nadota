/**
 * Lo que el form manda por un `MultiImage`, o `undefined` para no mandar la llave.
 *
 * El field del paquete es de solo agregar (v1): `fill()` suma las subidas nuevas a las guardadas y
 * no hace nada sin archivos. El valor del form arranca con lo guardado (`[{path, name, url}]`), que
 * el backend rechazaría con las reglas por ítem (`image|mimes|max`): solo se mandan los `File`
 * elegidos; sin archivos nuevos la llave no va.
 */
export function multiImageSubmitValue(value: unknown): Blob[] | undefined {
  if (!Array.isArray(value)) return undefined

  const files = value.filter((item): item is Blob => item instanceof Blob)

  return files.length > 0 ? files : undefined
}
