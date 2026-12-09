import { reactive } from 'vue'
import { nadotaI18n } from '@/modules/nadota/runtime'

/**
 * Títulos de recurso (clave i18n, p. ej. `pettyCashExpenseResource.title`) por `resourceName`,
 * tal como llegan en `resource.title` de `GET /nadota-api/{resource}/resource/config`.
 *
 * Existe para el breadcrumb: su `label` se resuelve desde `route.meta` con solo la ruta en la
 * mano, sin acceso a la query de la config. `useGetResourceConfig` registra acá el título al
 * recibirlo y, como el mapa es reactivo, el breadcrumb se re-pinta solo.
 */
const titles = reactive<Record<string, string>>({})

export function registerResourceTitle(resourceName: string, title: string | null | undefined) {
  if (resourceName && title) titles[resourceName] = title
}

/** La clave que nadota usa por convención: `purchase-order` → `purchaseOrderResource.title`. */
function conventionTitleKey(resourceName: string): string {
  const camel = resourceName.replace(/[-_](\w)/g, (_, char: string) => char.toUpperCase())
  return `${camel}Resource.title`
}

/**
 * Título traducido del recurso: el que mandó la config o, mientras no llega (al entrar directo a
 * una pantalla propia que cuelga del recurso), el de la clave por convención. `null` si ninguno
 * tiene traducción.
 */
export function getResourceTitle(resourceName: string): string | null {
  for (const key of [titles[resourceName], conventionTitleKey(resourceName)]) {
    if (!key) continue
    const translated = nadotaI18n().global.t(key)
    if (translated && translated !== key) return translated
  }
  return null
}

/** La clave i18n cruda que mandó el backend (para compararla con el `title` de un registro). */
export function getResourceTitleKey(resourceName: string): string | null {
  return titles[resourceName] ?? null
}

/**
 * El título de un registro para el breadcrumb, o `null` si en realidad es el título del *recurso*:
 * nadota lo manda en `item.title` cuando el registro no tiene uno propio («Horarios» en una ficha
 * de horario), y pintarlo repetiría el nivel padre. Si el título es una clave i18n se traduce, igual
 * que en el encabezado de la ficha (`ShowHeader`).
 *
 * Lee el mapa reactivo, así que dentro de un getter se re-evalúa al llegar la config: el registro
 * puede llegar antes que ella y, comparado una sola vez, la clave cruda quedaba en el breadcrumb.
 */
export function recordTitleOrNull(resourceName: string, title: string | null | undefined): string | null {
  if (!title) return null
  const text = nadotaI18n().global.te(title) ? nadotaI18n().global.t(title) : title
  const isResourceTitle =
    title === getResourceTitleKey(resourceName) || text === getResourceTitle(resourceName)
  return isResourceTitle ? null : text
}
