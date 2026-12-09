/**
 * Texto plano de un HTML guardado en el backend (p. ej. el preview de una celda).
 *
 * El HTML no es confiable (lo escribe cualquier usuario con permiso de edición), así que no se arma
 * con `document.createElement('div').innerHTML = html`: aunque el div nunca se pinte, el navegador
 * carga sus imágenes y corre sus handlers (`<img src=x onerror=…>`). `DOMParser` lo arma en un
 * documento inerte: no corre scripts, no carga recursos y no dispara eventos.
 */
export function htmlToPlainText(html: string): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  // `textContent` incluye el código de los <script>/<style>: no es texto que el usuario vea.
  doc.querySelectorAll('script, style, noscript, template').forEach((el) => el.remove())
  return doc.body.textContent ?? ''
}
