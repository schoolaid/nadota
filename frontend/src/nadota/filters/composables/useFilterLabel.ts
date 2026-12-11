import { computed, type ComputedRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { resolveLabel, resolveOptionLabels, type LabelTranslator } from '../utils/filterLabels'

/**
 * Adapta vue-i18n al contrato mínimo que usa la resolución de labels.
 */
function useLabelTranslator(): LabelTranslator {
  const { t, te } = useI18n()

  return {
    t: (key: string) => t(key),
    te: (key: string) => te(key),
  }
}

/**
 * Composable para traducir labels de filtros
 * Si la clave existe en i18n, la traduce. Si no, retorna el label original.
 */
export function useFilterLabel(label: string | ComputedRef<string> | (() => string)): ComputedRef<string> {
  const i18n = useLabelTranslator()

  return computed(() => {
    let labelValue: string

    if (typeof label === 'function') {
      labelValue = label()
    } else if (typeof label === 'string') {
      labelValue = label
    } else {
      labelValue = label.value
    }

    return resolveLabel(labelValue, i18n)
  })
}

/**
 * Composable para traducir los labels de las opciones de un filtro.
 * El backend las manda como claves de i18n (`resource.options.<campo>.<opcion>`);
 * las opciones que vienen de un endpoint ya llegan traducidas y pasan sin cambios.
 */
export function useFilterOptions<T extends { label?: unknown }>(
  options: () => T[] | undefined,
): ComputedRef<T[]> {
  const i18n = useLabelTranslator()

  return computed(() => resolveOptionLabels(options() ?? [], i18n))
}

/**
 * Composable para traducir placeholders de filtros
 * Si la clave existe en i18n, la traduce. Si no, retorna el placeholder original.
 */
export function useFilterPlaceholder(
  placeholder: string | undefined | ComputedRef<string | undefined> | (() => string | undefined)
): ComputedRef<string | undefined> {
  const i18n = useLabelTranslator()

  return computed(() => {
    let placeholderValue: string | undefined

    if (typeof placeholder === 'function') {
      placeholderValue = placeholder()
    } else if (typeof placeholder === 'string' || placeholder === undefined) {
      placeholderValue = placeholder
    } else {
      placeholderValue = placeholder.value
    }

    if (!placeholderValue) return undefined

    return resolveLabel(placeholderValue, i18n)
  })
}
