/**
 * El `href` de un valor que se pinta como enlace (FieldUrl de listado y detalle), o null si no es
 * seguro hacerlo clicable. Solo http(s), mailto y tel, y rutas relativas: un `javascript:` o un
 * `data:` en un `<a href>` corre al hacer click (Vue no lo filtra). El valor llega de la base, y el
 * backend no siempre fue el único que la escribió.
 */
const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])

export function linkHref(value: string): string | null {
  const trimmed = value.trim()
  if (trimmed === '') return null

  try {
    // Base ficticia: una ruta relativa ("/attachments/1") resuelve a http y se deja como vino
    return SAFE_PROTOCOLS.has(new URL(trimmed, 'http://relative.invalid').protocol) ? trimmed : null
  } catch {
    return null
  }
}
