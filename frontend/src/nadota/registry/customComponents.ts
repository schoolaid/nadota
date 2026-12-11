/**
 * Resolvedor único de piezas custom: traduce lo que manda el backend (una ruta `/src/modules/x/views/Y`,
 * `@/modules/...`, con o sin `.vue`, o solo el nombre) a un componente del mapa que pasa la app en
 * `createNadota({ components })`.
 *
 * Reemplaza los 8 `import.meta.glob` que buscaban en la app desde nadota/resources. Cada consumidor
 * conserva sus reglas de antes (qué carpetas mira, si busca solo por nombre), aunque alguna sea
 * rara: se documentan, no se corrigen (ver docs/modules/nadota/README.md).
 */
import { nadotaComponents } from '../runtime'
import type { ComponentLoader, ComponentMap } from '../runtime'

/** Quién pide la pieza. Cada uno mira donde miraba su glob de antes. */
export type ComponentScope = 'resourceIndex' | 'resourceShow' | 'resourceCreate' | 'resourceEdit' | 'field' | 'actionForm'

type NameScope = 'resourceIndex' | 'resourceShow' | 'resourceCreate' | 'resourceEdit'
type PathScope = 'field' | 'actionForm'

const MODULE_COMPONENTS = /^\/src\/modules\/[^/]+\/components\/.+\.vue$/
const viewNamed = (pattern: string) => new RegExp(`^/src/modules/[^/]+/views/[^/]*(${pattern})[^/]*\\.vue$`)

/** Los globs de cada consumidor antes de la fase 1, sobre las claves `/src/...` del mapa. */
const SCOPES: Record<ComponentScope, RegExp[]> = {
  // FieldCustom / FieldCustomComponent: '/src/modules/**/{views,components,fields}/**/*.vue' + '/src/components/**/*.vue'
  field: [/^\/src\/modules\/.+\/(views|components|fields)\/.+\.vue$/, /^\/src\/components\/.+\.vue$/],
  // Index/ShowActionFormDialog: '/src/modules/**/components/**/*.vue'
  actionForm: [/^\/src\/modules\/.+\/components\/.+\.vue$/],
  // ResourceIndexWrapper: '@/modules/*/views/*.vue' + '@/modules/*/components/*.vue' (un solo nivel)
  resourceIndex: [/^\/src\/modules\/[^/]+\/(views|components)\/[^/]+\.vue$/],
  // ResourceShowWrapper: '@/modules/*/views/*Show*.vue' + '@/modules/*/components/**/*.vue'
  resourceShow: [viewNamed('Show'), MODULE_COMPONENTS],
  // ResourceCreateWrapper: '@/modules/*/views/*Create*.vue' + '@/modules/*/components/**/*.vue'
  resourceCreate: [viewNamed('Create'), MODULE_COMPONENTS],
  // ResourceEditWrapper: '@/modules/*/views/*{Edit,Update,Create}*.vue' + '@/modules/*/components/**/*.vue'
  resourceEdit: [viewNamed('Edit|Update|Create'), MODULE_COMPONENTS],
}

const LABELS: Record<ComponentScope, string> = {
  resourceIndex: 'ResourceIndexWrapper',
  resourceShow: 'ResourceShowWrapper',
  resourceCreate: 'ResourceCreateWrapper',
  resourceEdit: 'ResourceEditWrapper',
  field: 'FieldCustom',
  actionForm: 'ActionFormDialog',
}

export function scopeIncludes(scope: ComponentScope, key: string): boolean {
  return SCOPES[scope].some((pattern) => pattern.test(key))
}

/**
 * Por ruta exacta (fields custom y forms de acción). Agrega `.vue` si falta; solo un field convierte
 * `@/` en `/src/` y antepone `/src/` a una ruta relativa (los forms de acción nunca lo hicieron).
 */
export function findByPath(map: ComponentMap, path: string, scope: PathScope): ComponentLoader | null {
  let key = path
  if (scope === 'field') {
    if (key.startsWith('@/')) key = key.replace('@/', '/src/')
    else if (!key.startsWith('/')) key = `/src/${key}`
  }
  if (!key.endsWith('.vue')) key = `${key}.vue`
  return scopeIncludes(scope, key) ? map[key] ?? null : null
}

/**
 * Por nombre (vistas custom de un recurso), como hacían los wrappers: primero el componente con ese
 * nombre en el módulo del path; si no está, cualquiera con ese nombre (respaldo para un módulo mal
 * escrito en el backend o una pieza que se mudó). El listado nunca tuvo ese respaldo.
 */
export function findByName(map: ComponentMap, path: string, scope: NameScope): ComponentLoader | null {
  const parts = path.replace('.vue', '').split('/')
  const name = parts[parts.length - 1]
  const moduleName = parts.find((_, i, arr) =>
    arr[i - 1] === 'modules' && (arr[i + 1] === 'views' || arr[i + 1] === 'components'),
  )
  const keys = Object.keys(map).filter((key) => scopeIncludes(scope, key))
  const named = (key: string) => key.endsWith(`/${name}.vue`)

  if (moduleName) {
    const inModule = keys.find((key) => named(key) && key.includes(`/${moduleName}/`))
    if (inModule) return map[inModule] ?? null
  }
  if (!moduleName || scope !== 'resourceIndex') {
    const byName = keys.find(named)
    if (byName) return map[byName] ?? null
  }

  console.warn(`[${LABELS[scope]}] Component not found: ${name} (module: ${moduleName})`)
  console.warn(`[${LABELS[scope]}] Available:`, keys)
  return null
}

/** La pieza que pide el backend, del mapa de la app (que se carga la primera vez). */
export async function resolveCustomComponent(path: string, scope: ComponentScope): Promise<ComponentLoader | null> {
  const map = await nadotaComponents()
  return scope === 'field' || scope === 'actionForm'
    ? findByPath(map, path, scope)
    : findByName(map, path, scope)
}
