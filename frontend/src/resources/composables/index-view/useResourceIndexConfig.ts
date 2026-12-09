import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import type { IndexViewConfig, SearchConfig } from '@/modules/nadota'
import { adaptFieldConfigsToColumns } from '@/modules/resources/utils/resourceFieldAdapter'
import { useResourceIndexActions } from './useResourceIndexActions'
import { useResourceIndexBulkActions } from './useResourceIndexBulkActions'
import { useGetFieldsResource } from '../useGetFieldsResource'
import { useGetInfoResource } from '../useGetInfoResource'
import type { Resource } from '@/modules/resources/interfaces/Resource'

/**
 * Composable para la configuración completa del IndexView en Resources
 *
 * Combina todas las configuraciones necesarias:
 * - Columnas (desde el nuevo endpoint /fields)
 * - Row actions
 * - Bulk actions
 * - Handlers (onRowClick, etc.)
 * - UI settings
 *
 * @param resourceName - Nombre del recurso (opcional, por defecto usa la ruta)
 * @returns Configuración completa para IndexView + estados de loading
 *
 * @example
 * ```ts
 * const { indexConfig, isLoading } = useResourceIndexConfig()
 * ```
 */
export function useResourceIndexConfig(
  resourceName?: MaybeRefOrGetter<string>
) {
  const router = useRouter()
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const computedResourceName = computed(() => {
    if (resourceName) {
      return toValue(resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Obtener fields desde el nuevo endpoint /fields
  const {
    indexFields,
    isLoading: fieldsLoading,
    isFetching: fieldsFetching
  } = useGetFieldsResource(computedResourceName)

  // Obtener info del recurso (incluye search config)
  const {
    info: resourceInfo,
    loading: infoLoading
  } = useGetInfoResource(computedResourceName)

  const { rowActions } = useResourceIndexActions()
  const { bulkActions } = useResourceIndexBulkActions()

  /**
   * Configuración de búsqueda adaptada desde resourceInfo
   */
  const searchConfig = computed<SearchConfig | undefined>(() => {
    const search = resourceInfo.value?.search
    if (!search) return undefined

    return {
      enabled: search.enabled,
      key: search.key
    }
  })

  /**
   * Configuración de IndexView (usando el nuevo endpoint /fields)
   */
  const indexConfig = computed<IndexViewConfig<Resource>>(() => {
    return {
      // Adaptar fields a columns de Nadota
      columns: adaptFieldConfigsToColumns(indexFields.value, false), // Ya están filtrados por showOnIndex

      // Configuración de búsqueda global
      search: searchConfig.value,

      // Row actions
      rowActions: rowActions.value,

      // Bulk actions
      bulkActions: bulkActions.value,

      // Click en fila -> navegar a show
      onRowClick: (resource) => {
        if (resource.permissions?.view) {
          if (!resource.deletedAt) {
            router.push({
              name: 'resources.show',
              params: { resourceId: resource.id.toString() }
            })
          }
        }
      },

      // Empty state
      emptyMessage: 'No Data',

      // UI
      stickyHeader: true,
      showLoader: true,
      showPagination: true,
      selectable: true
    }
  })

  // Loading combinado de fields e info
  const isLoading = computed(() => fieldsLoading.value || infoLoading.value)

  return {
    indexConfig,
    isLoading,
    isFetching: fieldsFetching
  }
}
