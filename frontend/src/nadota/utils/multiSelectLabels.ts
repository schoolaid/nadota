export interface MultiSelectOption {
  value: unknown
  label: string
}

/**
 * Etiquetas de un Select `->multiple()` (o de un campo personalizado multi_select) para detalle y
 * lista. El valor llega como lista de valores, como lista de `{value, label}` (`->withLabel()`) o
 * como un valor suelto. La opción se busca con `==` (el backend puede mandar `1` y la opción `'1'`)
 * y la etiqueta pasa por `translate` (las de `translateLabels` son claves i18n).
 */
export function multiSelectLabels(
  value: unknown,
  options: MultiSelectOption[] | undefined,
  translate: (label: string) => string = (label) => label,
): string[] {
  if (value === null || value === undefined || value === '') return []
  const values = Array.isArray(value) ? value : [value]

  return values.map((val) => {
    if (typeof val === 'object' && val !== null && 'label' in val) {
      return translate(String((val as { label: unknown }).label))
    }
    // == a propósito: `1` y `'1'` son la misma opción
    const option = options?.find((opt) => opt.value == val)
    return option ? translate(option.label) : String(val)
  })
}
