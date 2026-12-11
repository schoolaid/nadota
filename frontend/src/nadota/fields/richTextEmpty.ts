/**
 * Si el HTML de un RichText no muestra nada: sin texto (solo etiquetas, espacios o &nbsp;) y sin
 * imagen, video, iframe, línea o tabla. Un editor vaciado deja `<p></p>` o `<p><br></p>`, que pasaba
 * por obligatorio (en marketaid se podía guardar un correo sin cuerpo). La misma regla que
 * `RichText::normalizeInput()` en el paquete.
 */
const MEDIA = /<(img|video|audio|iframe|embed|object|hr|table)\b/i

export function isRichTextEmpty(html: string): boolean {
  if (MEDIA.test(html)) return false

  const text = html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|&#160;| /gi, ' ')

  return text.trim() === ''
}
