/**
 * Props que un field custom (`FieldCustom` del form, `FieldCustomComponent` del detalle) le pasa al
 * componente de la app: las `props` del field menos lo que es del motor, con las `componentProps`
 * del backend (`->withProps()`) aplanadas encima.
 *
 * Fuera quedan `isCustomField` y `componentPath` (cómo encontrar el componente), `position` (dentro
 * o debajo de la card: lo decide ShowView) y el resultado de `->withData()`, que el backend repite en
 * `data` y `componentData` y ya llega como `value`. Sin declararlos en el componente caían como
 * atributos sueltos en el DOM (`position="inside"`, `data="[object Object]"`). Siguen disponibles en
 * `field.componentProps`.
 */
const ENGINE_KEYS = new Set(['isCustomField', 'componentPath', 'componentProps', 'position', 'data', 'componentData'])

export function customComponentProps(fieldProps: Record<string, unknown> | undefined): Record<string, unknown> {
  const own = Object.fromEntries(Object.entries(fieldProps ?? {}).filter(([key]) => !ENGINE_KEYS.has(key)))
  const nested = fieldProps?.componentProps
  // `->withProps()` sin nada llega como `[]` (array PHP vacío)
  const extra = nested && typeof nested === 'object' && !Array.isArray(nested) ? (nested as Record<string, unknown>) : {}

  return { ...own, ...extra }
}
