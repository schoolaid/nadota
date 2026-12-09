/**
 * Tamaño de página del index de un recurso según su config (`perPage`, `allowedPerPage`).
 *
 * Con el paquete nadota-auditoria (HTTP-002) un `perPage` fuera de `allowedPerPage` se ignora y la
 * respuesta trae el `perPage` del recurso: el selector del panel ofrecía 15 y 25, que el recurso
 * por defecto (`[10, 20, 50, 100]`) no acepta, y mostraba 15 con 20 filas.
 */
export function resourcePagination(
  meta: { perPage?: number; allowedPerPage?: number[] } | null | undefined,
): { perPage?: number; perPageOptions?: number[] } {
  const perPage = meta?.perPage && meta.perPage > 0 ? meta.perPage : undefined
  const allowed = (meta?.allowedPerPage ?? []).filter((n) => n > 0)

  if (allowed.length === 0) return perPage ? { perPage } : {}

  const options = perPage && !allowed.includes(perPage) ? [...allowed, perPage] : [...allowed]
  return { ...(perPage ? { perPage } : {}), perPageOptions: options.sort((a, b) => a - b) }
}
