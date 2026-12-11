import { computed, useAttrs } from 'vue'

/**
 * Reparte los atributos que caen en un field del form entre su raíz y su control real.
 *
 * `FormControl` (shadcn) pone `id`, `aria-describedby`, `aria-invalid` y `data-slot` en la raíz del
 * componente que envuelve; en los fields de nadota esa raíz es un `<div>`, así que la etiqueta
 * (`<label for=id>`) apuntaba al div: un click en ella no enfocaba nada y el lector de pantalla no
 * las asociaba. Con `defineOptions({ inheritAttrs: false })` en el componente:
 *
 * - `rootAttrs` (`class`, `style`) van a la raíz.
 * - `controlAttrs` (todo lo demás: `id`, `name`, `aria-*`, `data-slot`) van al `<input>`/trigger.
 */
export function useControlAttrs() {
  const attrs = useAttrs()

  const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }))

  const controlAttrs = computed(() => {
    const { class: _class, style: _style, ...rest } = attrs
    return rest
  })

  return { rootAttrs, controlAttrs }
}
