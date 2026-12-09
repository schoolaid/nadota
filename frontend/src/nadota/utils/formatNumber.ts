/**
 * Número para mostrar en show/index: separador de miles «,» y decimal «.», como `formatMoney` y el
 * locale de los markets (es-GT). Antes era `es-ES`: 12.5 salía «12,5» y 1234 sin separador.
 *
 * Devuelve `null` si no hay número que mostrar.
 */
export function formatNumber(value: unknown, maximumFractionDigits = 6): string | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  return num.toLocaleString('en-US', { maximumFractionDigits })
}
