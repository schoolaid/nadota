import DOMPurify from 'dompurify'

/**
 * Lo que el HTML guardado NO puede meter en la página por `v-html`, lo pinte quien lo pinte (fields
 * Html/RichText de nadota y lo que use `sanitizeHtml`). Una sola lista, para que un valor nunca sea
 * seguro en una vista y en otra no. Viene de SchoolAid (199ee9f5).
 *
 * Script, handlers en línea y URLs `javascript:` ya los quita DOMPurify por defecto. Esto suma el
 * marcado que toma la página sin script: `<style>` (global dentro de un `v-html`), formularios y sus
 * controles (un login falso en nuestro propio origen), popovers y comandos de diálogo.
 *
 * Lo que mantiene el contenido dentro de su caja es la contención del contenedor (`HTML_CONTENT_CLASS`,
 * `contain: paint`): una lista negra de CSS no puede. Estas listas y el hook de `position` son la capa
 * de abajo.
 */
export const PAGE_FORBID_TAGS = ['style', 'form', 'input', 'button', 'textarea', 'select', 'option', 'dialog']
// `for`: un label reenviaría sus clics al control de la app que tenga ese id
export const PAGE_FORBID_ATTR = ['popover', 'popovertarget', 'commandfor', 'command', 'for']

/**
 * Contención del contenedor de un `v-html` con HTML guardado: diga lo que diga su CSS, no pinta
 * fuera de su caja; lo ancho (una tabla pegada) se desplaza en vez de cortarse. Clases de Tailwind,
 * para que el paquete no dependa del CSS de la app.
 */
export const HTML_CONTENT_CLASS = '[contain:paint] overflow-x-auto'

const IN_FLOW = new Set(['', 'static', 'relative'])

function isPositionedBox(el: HTMLElement): boolean {
  const { position, display } = el.style
  // display: contents no genera caja, así que no puede contener un hijo absolute
  return (position === 'relative' || position === 'absolute') && !display.includes('contents')
}

function hasPositionedAncestor(node: Element): boolean {
  for (let el = node.parentElement; el && el.nodeName !== 'BODY'; el = el.parentElement) {
    if ((el as HTMLElement).style && isPositionedBox(el as HTMLElement)) return true
  }
  return false
}

/**
 * Segunda capa bajo la contención: el estilo en línea conserva solo `position: static | relative`, y
 * `absolute` dentro de una caja posicionada del mismo HTML (lo que escribe el embed de video del
 * editor: un iframe absolute en un marco relative 16:9). Lo demás (`fixed`, `sticky`, un `var()`)
 * se quita, y también las custom properties, que podrían alimentar un `var()` en otro lado.
 */
function keepInFlow(node: Element): void {
  const style = (node as HTMLElement).style
  if (!style || !node.hasAttribute('style')) return
  for (const name of Array.from(style)) {
    if (name.startsWith('--')) style.removeProperty(name)
  }
  const position = style.position
  if (!IN_FLOW.has(position) && !(position === 'absolute' && hasPositionedAncestor(node))) {
    style.removeProperty('position')
  }
  if (!node.getAttribute('style')?.trim()) node.removeAttribute('style')
}

/**
 * Una instancia propia de DOMPurify con el hook de la política de página. Pasar `PAGE_FORBID_TAGS` /
 * `PAGE_FORBID_ATTR` a cada `sanitize` sobre ella (se les puede sumar, nunca quitar).
 */
export function createPagePurifier(): typeof DOMPurify {
  const purifier = DOMPurify(typeof window === 'undefined' ? undefined : window)
  // Sin DOM (SSR, tests en node) la instancia no trae hooks ni sanitiza: `sanitizeHtml` falla cerrado
  if (purifier.isSupported) purifier.addHook('afterSanitizeAttributes', keepInFlow)
  return purifier
}
