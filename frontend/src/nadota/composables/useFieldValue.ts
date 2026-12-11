import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import type { FieldConfig } from '../types/FieldConfig'

/**
 * Composable para extraer el valor de un field desde un item
 *
 * Estrategia de extracción (en orden):
 * 1. Si field.value está definido → usar ese valor
 * 2. Acceso directo: item[field.key]
 * 3. Para Resources legacy: item.attributes[].value
 * 4. undefined
 *
 * @param field - Configuración del field (puede ser ref, getter o valor directo)
 * @param item - Item del cual extraer el valor (puede ser ref, getter o valor directo)
 * @returns Valor extraído
 *
 * @example
 * ```ts
 * // Uso en un field component
 * const props = defineProps<BaseFieldProps>()
 * const value = useFieldValue(props.field, props.item)
 *
 * // value.value contiene el valor extraído
 * console.log(value.value)
 * ```
 */
export function useFieldValue(
  field: MaybeRefOrGetter<FieldConfig>,
  item: MaybeRefOrGetter<any>
): ComputedRef<any> {
  return computed(() => {
    const fieldValue = toValue(field)
    const itemValue = toValue(item)

    // 1. Si field.value está explícitamente definido, usar ese
    if (fieldValue.value !== undefined) {
      return fieldValue.value
    }

    // 2. Intentar acceso directo: item[key]
    const directValue = itemValue?.[fieldValue.key]
    if (directValue !== undefined) {
      return directValue
    }

    // 3. Para Resources legacy: buscar en attributes
    if (itemValue?.attributes && Array.isArray(itemValue.attributes)) {
      const attr = itemValue.attributes.find((a: any) => a.key === fieldValue.key)
      if (attr !== undefined) {
        return attr.value
      }
    }

    // 4. No se encontró valor
    return undefined
  })
}
