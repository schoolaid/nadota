import type { DynamicFiltersConfig, FiltersObject } from '@/modules/nadota/filters'

/** Keys que el recurso declara como filtro, incluidas las de rango (keyFrom/keyTo). */
function declaredFilterKeys(config: DynamicFiltersConfig): Set<string> {
  const keys = new Set<string>()
  for (const field of config.fields ?? []) {
    const f = field as { key?: string; keyFrom?: string; keyTo?: string }
    if (f.key) keys.add(f.key)
    if (f.keyFrom) keys.add(f.keyFrom)
    if (f.keyTo) keys.add(f.keyTo)
  }
  return keys
}

/**
 * Filtros a aplicar desde la URL (deep-link a una lista ya filtrada, ej. /resources/subscription?plan_id=3).
 * Solo toma keys que el recurso declara como filtro: params ajenos (page, sort) o filtros
 * inexistentes no se inyectan.
 *
 * Devuelve `null` mientras la config no está lista — incluida la config SIN campos que el adapter
 * arma antes de que responda `resource/filters`. Quien siembra debe esperar a un valor no nulo:
 * si toma esa primera vuelta como definitiva, el filtro de la URL se pierde.
 */
export function seedFiltersFromQuery(
  config: DynamicFiltersConfig | null | undefined,
  query: Record<string, unknown>,
): FiltersObject | null {
  if (!config?.fields?.length) return null

  const allowed = declaredFilterKeys(config)
  const seeded: FiltersObject = {}
  for (const [key, value] of Object.entries(query)) {
    if (value == null || !allowed.has(key)) continue
    seeded[key] = Array.isArray(value) ? value.filter((v) => v != null) : value
  }
  return seeded
}
