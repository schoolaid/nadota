export interface InlineSearchModeInput {
  /** Prop del consumidor. Default true. */
  inlineSearch: boolean
  /** Prop `searchable` del consumidor. */
  searchable: boolean
  /** Si el consumidor pasó el slot `#selected`. */
  hasSelectedSlot: boolean
}

/**
 * Decide si el trigger de SelectAsync es un input de búsqueda (modo inline)
 * o el botón clásico que abre un popover con buscador dentro.
 *
 * El fallback al botón es automático en los casos donde el modo inline no
 * puede funcionar, para que los consumidores existentes no tengan que cambiar:
 * - `searchable: false` → no hay nada que buscar, un input engañaría al usuario.
 * - slot `#selected` → renderiza contenido rico que no cabe dentro de un <input>.
 */
export function resolveInlineSearch({
  inlineSearch,
  searchable,
  hasSelectedSlot,
}: InlineSearchModeInput): boolean {
  if (!inlineSearch) return false
  if (!searchable) return false
  if (hasSelectedSlot) return false
  return true
}
