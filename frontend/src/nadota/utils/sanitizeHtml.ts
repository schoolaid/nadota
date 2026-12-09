import { createPagePurifier, PAGE_FORBID_ATTR, PAGE_FORBID_TAGS } from './htmlPagePolicy'

// Una instancia propia, con la política de página (htmlPagePolicy).
let purifier: ReturnType<typeof createPagePurifier> | null = null

/**
 * Sanitiza HTML antes de renderizarlo con v-html. Usar en cualquier field (Html, RichText) que
 * muestre HTML guardado en el backend: ese HTML puede venir de cualquier usuario con permiso de
 * edición, no es contenido confiable.
 *
 * Quita scripts, handlers (`onclick`…) y demás vectores de XSS, y lo que toma la página sin script
 * (`<style>`, formularios, popovers, `position: fixed`), conservando el formato habitual. Falla
 * cerrado: sin DOM, DOMPurify devolvería la entrada intacta, así que devuelve ''.
 */
export function sanitizeHtml(html: string): string {
  purifier ??= createPagePurifier()
  if (!html || !purifier.isSupported) return ''
  return purifier.sanitize(html, { FORBID_TAGS: PAGE_FORBID_TAGS, FORBID_ATTR: PAGE_FORBID_ATTR })
}
