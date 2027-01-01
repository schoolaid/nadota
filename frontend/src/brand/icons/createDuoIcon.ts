import { createLucideIcon } from 'lucide-vue-next'
import { h, type FunctionalComponent, type SVGAttributes } from 'vue'

/**
 * Una pieza del dibujo. `tone`: su figura cerrada se rellena con el segundo tono.
 * `fill`: pieza solo de relleno, para los dibujos que no tienen una figura cerrada.
 */
export type DuoNode = [tag: string, attrs: Record<string, string>, tone?: 'tone' | 'fill']

// En `style` y no en `brand.css`: el ícono se ve igual aunque la hoja no esté puesta.
const SECOND_TONE = 'fill: var(--primary); fill-opacity: .2'

/** Un ícono con los props de lucide y el dibujo nuestro. */
export function createDuoIcon(name: string, nodes: DuoNode[]): FunctionalComponent<SVGAttributes> {
  const Drawing = createLucideIcon(
    name,
    nodes.map(([tag, attrs, tone]) => [
      tag,
      {
        ...attrs,
        ...(tone && { style: SECOND_TONE }),
        ...(tone === 'fill' && { stroke: 'none' }),
      },
    ]),
  )
  const DuoIcon: FunctionalComponent<SVGAttributes> = (_, { attrs, slots }) =>
    h(Drawing, { ...attrs, class: ['brand-drawn', attrs.class] }, slots)
  DuoIcon.inheritAttrs = false
  return DuoIcon
}
