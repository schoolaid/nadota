/**
 * Claves i18n candidatas para el nombre de un tipo de un MorphTo. El alias del morph coincide con el
 * key del resource ('family' → familyResource.title), pero algunos vienen en kebab-case
 * ('item-category'), y su clave está en camelCase (itemCategoryResource.title). Sin ese segundo
 * intento el panel muestra el label del backend («Item Category») o el alias crudo.
 */
export function morphTypeTitleKeys(type: string | number): string[] {
  // Un MorphTo declarado como lista (`[OrderResource::class, …]`, sin alias) manda tipos numéricos
  // (0, 1): con `type.replace` el form entero se quedaba en blanco.
  type = String(type)
  const camel = type.replace(/[-_]([a-z])/g, (_, c: string) => c.toUpperCase())
  const keys = [`${type}Resource.title`, `${camel}Resource.title`]
  return [...new Set(keys)]
}

/** Traduce el tipo de un MorphTo con la primera clave que exista; si ninguna existe, `fallback`. */
export function resolveMorphTypeLabel(
  type: string | number,
  fallback: string,
  i18n: { t: (key: string) => string; te: (key: string) => boolean },
): string {
  const key = morphTypeTitleKeys(type).find((k) => i18n.te(k))
  return key ? i18n.t(key) : fallback
}
