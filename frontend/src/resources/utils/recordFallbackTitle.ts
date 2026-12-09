import type { Resource } from '@/modules/resources/interfaces/Resource'

const MAX_LENGTH = 80

/**
 * Nombre del registro para el breadcrumb cuando el backend no manda uno propio: varios recursos de
 * nadota mandan en `title` la clave del *recurso* (`serviceResource.title`) y la ficha quedaba como
 * «#6». Toma el primer campo de texto con valor —por convención el nombre («Servicio», «Nombre»)—;
 * `null` si no hay ninguno (el breadcrumb se queda con el `#id`).
 */
export function recordFallbackTitle(item: Pick<Resource, 'attributes'> | null | undefined): string | null {
  for (const attr of item?.attributes ?? []) {
    if (attr.type !== 'text' || attr.showOnDetail === false) continue
    if (typeof attr.value !== 'string') continue
    const text = attr.value.trim()
    if (!text) continue
    return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 1)}…` : text
  }
  return null
}
