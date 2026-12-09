/**
 * Una imagen guardada de un `MultiImage` (paquete PHP: `resolve()` devuelve `{path, name, url}` por
 * cada ruta del JSON del modelo).
 */
export interface MultiImageItem {
  url: string
  alt: string
}

/**
 * Las imágenes que se pueden pintar del valor de un `MultiImage`. Ignora lo que no tenga `url`
 * (texto suelto, objetos a medias) y usa `name`, `path` o el respaldo como `alt`.
 */
export function multiImageItems(value: unknown, fallbackAlt: string): MultiImageItem[] {
  if (!Array.isArray(value)) return []

  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const { url, name, path } = item as { url?: unknown; name?: unknown; path?: unknown }
    if (typeof url !== 'string' || url === '') return []
    const alt = [name, path].find((text): text is string => typeof text === 'string' && text !== '') ?? fallbackAlt
    return [{ url, alt }]
  })
}
