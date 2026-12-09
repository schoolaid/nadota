/**
 * Rutas de resources (`/resources/:resourceName/...`). Viven con resources, que va camino al paquete
 * de nadota; la app las esparce en su router (`...resourceRoutes` en `src/router/index.ts`).
 */
import ResourceIndex from './views/ResourceIndex.vue'
import ResourceCreateWrapper from './views/ResourceCreateWrapper.vue'
import ResourceEditWrapper from './views/ResourceEditWrapper.vue'
import ResourceShowWrapper from './views/ResourceShowWrapper.vue'
import ResourceDelete from './views/ResourceDelete.vue'
import ResourceForceDelete from './views/ResourceForceDelete.vue'
import ResourceRestore from './views/ResourceRestore.vue'
import type { RouteLocationNormalized } from 'vue-router'
import { getResourceTitle } from './utils/resourceTitles'

/**
 * `route.meta.breadcrumb` de estas rutas. Misma forma (estructural) que `BreadcrumbRouteMeta` de la
 * app, sin importarla: solo lo que usan estas rutas.
 */
export interface ResourceBreadcrumbMeta {
  /** Clave i18n o texto literal; una función recibe la ruta y devuelve el texto final. */
  label?: string | ((route: RouteLocationNormalized) => string)
  /** Este nivel es el registro: recibe el título que pone la vista (`usePageTitle`). */
  dynamic?: boolean
}

/**
 * Helper para formatear nombre de recurso
 */
function formatResourceName(name: string): string {
  if (!name) return ''
  return name
    .split(/[-_]/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

/**
 * Configuraciones de breadcrumb para rutas de resources
 */
const resourceBreadcrumb: ResourceBreadcrumbMeta = {
  // Título traducido de la config del recurso; el slug formateado solo mientras llega (o si
  // la clave no tiene traducción).
  label: (route: RouteLocationNormalized) => {
    const resourceName = route.params.resourceName as string
    return getResourceTitle(resourceName) ?? formatResourceName(resourceName)
  },
}

const resourceCreateBreadcrumb: ResourceBreadcrumbMeta = {
  label: 'resources.breadcrumb.create'
}

const resourceShowBreadcrumb: ResourceBreadcrumbMeta = {
  // `dynamic`: aquí cae el nombre del registro que pone `ResourceShow` (`useBreadcrumbTitle`); `#id`
  // es el fallback mientras carga.
  dynamic: true,
  label: (route: RouteLocationNormalized) => {
    const resourceId = route.params.resourceId as string
    return `#${resourceId}`
  },
}

const resourceEditBreadcrumb: ResourceBreadcrumbMeta = {
  label: 'resources.breadcrumb.edit',
}

const resourceDeleteBreadcrumb: ResourceBreadcrumbMeta = {
  label: 'resources.breadcrumb.delete',
}

const resourceForceDeleteBreadcrumb: ResourceBreadcrumbMeta = {
  label: 'resources.breadcrumb.forceDelete',
}

const resourceRestoreBreadcrumb: ResourceBreadcrumbMeta = {
  label: 'resources.breadcrumb.restore',
}

export const resourceRoutes = [
  {
    name: 'resources',
    path: '/resources/:resourceName',
    component: ResourceIndex,
    meta: {
      breadcrumb: resourceBreadcrumb,
    },
    children: [
      {
        name: 'resources.create',
        path: 'create',
        component: ResourceCreateWrapper,
        meta: {
          breadcrumb: resourceCreateBreadcrumb,
        },
        props: (route: { params: { resourceName: string } }) => ({
          resourceName: route.params.resourceName,
        }),
      },
      {
        name: 'resources.show',
        path: ':resourceId',
        component: ResourceShowWrapper,
        meta: {
          breadcrumb: resourceShowBreadcrumb,
        },
        props: (route: { params: { resourceName: string; resourceId: string } }) => ({
          resourceName: route.params.resourceName,
          resourceId: route.params.resourceId,
        }),
        children: [
          {
            name: 'resources.edit',
            path: 'edit',
            component: ResourceEditWrapper,
            meta: {
              breadcrumb: resourceEditBreadcrumb,
            },
            props: (route: { params: { resourceName: string; resourceId: string } }) => ({
              resourceName: route.params.resourceName,
              resourceId: route.params.resourceId,
            }),
          },
          {
            name: 'resources.delete',
            path: 'delete',
            component: ResourceDelete,
            meta: {
              breadcrumb: resourceDeleteBreadcrumb,
            },
            props: (route: { params: { resourceName: string; resourceId: string } }) => ({
              resourceName: route.params.resourceName,
              resourceId: route.params.resourceId,
            }),
          },
          {
            name: 'resources.force.delete',
            path: 'force-delete',
            component: ResourceForceDelete,
            meta: {
              breadcrumb: resourceForceDeleteBreadcrumb,
            },
            props: (route: { params: { resourceName: string; resourceId: string } }) => ({
              resourceName: route.params.resourceName,
              resourceId: route.params.resourceId,
            }),
          },
          {
            name: 'resources.restore',
            path: 'restore',
            component: ResourceRestore,
            meta: {
              breadcrumb: resourceRestoreBreadcrumb,
            },
            props: (route: { params: { resourceName: string; resourceId: string } }) => ({
              resourceName: route.params.resourceName,
              resourceId: route.params.resourceId,
            }),
          },
        ],
      },
    ],
  },
]