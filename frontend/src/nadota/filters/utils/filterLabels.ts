/**
 * Resolución de labels i18n para filtros.
 *
 * El backend manda los labels (de campo y de opción) como claves de i18n
 * — ej. `creditCardHistoryResource.options.transactionType.sale` — mientras que
 * las opciones cargadas por API (selects async) ya vienen traducidas.
 * Por eso la resolución es tolerante: traduce si la clave existe, si no deja el
 * texto tal cual.
 */

export interface LabelTranslator {
  t: (key: string) => string
  te: (key: string) => boolean
}

export function resolveLabel<T>(label: T, { t, te }: LabelTranslator): T | string {
  if (typeof label !== 'string' || label === '') return label

  return te(label) ? t(label) : label
}

export function resolveOptionLabels<T extends { label?: unknown }>(
  options: T[],
  i18n: LabelTranslator,
): T[] {
  return options.map((option) => ({
    ...option,
    label: resolveLabel(option.label, i18n),
  }))
}
