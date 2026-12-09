/**
 * Filtra un catálogo de opciones a las permitidas, preservando el orden del catálogo.
 *
 * **Fail-open**: sin lista, o cuando la intersección queda vacía (la configuración apunta a
 * valores que ya no existen), devuelve el catálogo entero. Un selector vacío dejaría al
 * usuario sin poder elegir nada: una preferencia local no puede inutilizar la pantalla.
 *
 * Vive en `shared/` (no en `orders/`) porque lo consumen componentes genéricos de
 * `shared/components/ui/select-async` — `SelectAsync` y `SelectAsyncSegmented` — usados por
 * ~60 módulos. El retorno es `T[]` (mutable), no `readonly T[]`: el array de origen ya es
 * mutable (`Ref<T[]>` de una query), así que un `readonly` de solo tipo no protegía nada real
 * y solo forzaba a los consumidores a castear.
 */
export function filterAllowedOptions<T extends { value: string | number }>(
  options: readonly T[],
  allowed: readonly (string | number)[] | undefined,
): T[] {
  if (!allowed || allowed.length === 0) return options as T[]
  const set = new Set(allowed.map(String))
  const filtered = options.filter((option) => set.has(String(option.value)))
  return (filtered.length > 0 ? filtered : options) as T[]
}

/**
 * La ÚNICA opción realmente elegible, o `null` si quedan cero o más de una.
 *
 * Es `filterAllowedOptions` + «¿quedó exactamente una?», junto acá porque es la pregunta que se
 * hace quien decide si vale la pena dibujar el selector: con una sola opción no hay nada que
 * elegir. Lo importante es que la cuenta sale de la intersección con el catálogo **real** y no
 * del largo de la lista permitida:
 *
 * - Una lista de un solo id que el catálogo ya no trae (dado de baja en el backend) dispara el
 *   fail-open y deja **todo** el catálogo elegible ⇒ `null` ⇒ hay que dibujar el selector. Contar
 *   `allowed.length === 1` escondería el selector con un valor muerto (ver `CustomerSelector`).
 * - Catálogo vacío (todavía cargando) ⇒ `null`: el lado seguro es dibujar el selector.
 */
export function soleAllowedOption<T extends { value: string | number }>(
  options: readonly T[],
  allowed: readonly (string | number)[] | undefined,
): T | null {
  const effective = filterAllowedOptions(options, allowed)
  return effective.length === 1 ? (effective[0] ?? null) : null
}
