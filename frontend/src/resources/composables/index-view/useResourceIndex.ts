import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { IndexViewConfig, SearchConfig, TableAction } from '@/modules/nadota'
import { resourcePagination } from '@/modules/resources/utils/resourcePagination'
import type { DynamicFiltersConfig } from '@/modules/nadota/filters'
import { adaptFieldConfigsToColumns } from '@/modules/resources/utils/resourceFieldAdapter'
import { useResourceFiltersAdapter } from '@/modules/resources/adapters/filters'
import { useResourceIndexActions } from './useResourceIndexActions'
import { useResourceIndexBulkActions } from './useResourceIndexBulkActions'
import { useResourceIndexRepository } from './useResourceIndexRepository'
import { useGetResourceConfig } from '../useGetResourceConfig'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'
import {
  apiActionsToTableActions,
  apiActionsToBulkActions,
  type ApiActionToTableActionOptions
} from '@/modules/resources/adapters/resourceActionAdapter'

/**
 * Composable unificado para el ResourceIndex
 *
 * Obtiene toda la configuración del recurso en una sola request:
 * - Resource meta (info)
 * - Fields (para columnas)
 * - Filters (para DynamicFilters)
 *
 * @param resourceName - Nombre del recurso (opcional, por defecto usa la ruta)
 * @param options - Opciones de configuración
 * @returns Todo lo necesario para el IndexView
 *
 * @example
 * ```ts
 * const {
 *   repository,
 *   indexConfig,
 *   filtersConfig,
 *   resource,
 *   isLoading
 * } = useResourceIndex()
 * ```
 */
export function useResourceIndex(
  resourceName?: MaybeRefOrGetter<string>,
  options: {
    applyMode?: 'auto' | 'manual'
    debounceTime?: number
    showApplyButton?: boolean
    showClearButton?: boolean
    defaultLocation?: 'quick' | 'advanced'
  } = {}
) {
  const router = useRouter()
  const route = useRoute()
  const { t } = useI18n()

  // Resource name: usar el parámetro o el de la ruta
  const computedResourceName = computed(() => {
    if (resourceName) {
      return toValue(resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Repository para el IndexView
  const { repository } = useResourceIndexRepository(computedResourceName)

  // Obtener toda la configuración del recurso en una sola request
  const {
    resource,
    info,
    indexFields,
    filters,
    indexActions: apiIndexActions,
    exportConfig,
    canExport,
    pollingInterval,
    isLoading: configLoading,
    isFetching: configFetching,
    error: configError
  } = useGetResourceConfig(computedResourceName)

  // Actions hardcodeadas (CRUD básicas)
  const { rowActions: crudRowActions } = useResourceIndexActions()
  const { bulkActions: crudBulkActions } = useResourceIndexBulkActions()

  // Adaptar filtros para DynamicFilters
  const { dynamicFiltersConfig } = useResourceFiltersAdapter(filters, {
    baseUrl: '',
    translateFn: (key: string, params?: Record<string, unknown>) => (params ? t(key, params) : t(key)),
    applyMode: 'manual',
    showApplyButton: false,
    showClearButton: false,
    ...options
  })

  /**
   * Configuración de búsqueda adaptada desde resource meta
   */
  const searchConfig = computed<SearchConfig | undefined>(() => {
    const search = resource.value?.search
    if (!search) return undefined

    return {
      enabled: search.enabled,
      key: search.key
    }
  })

  /**
   * Configuración del IndexView
   * Nota: Las API actions no se incluyen aquí porque requieren callbacks
   * que deben ser manejados por ResourceIndex.vue
   */
  const indexConfig = computed<IndexViewConfig<Resource>>(() => {
    // Obtener configuración de selección desde la API (defaults: false)
    const selection = resource.value?.selection
    const showRowCheckbox = selection?.showRowCheckbox ?? false
    const showSelectAll = selection?.showSelectAll ?? false

    return {
      // Adaptar fields a columns de Nadota
      columns: adaptFieldConfigsToColumns(indexFields.value, false),

      // Configuración de búsqueda global
      search: searchConfig.value,

      // Tamaño de página: el del recurso y solo los que acepta (HTTP-002)
      ...resourcePagination(info.value),

      // Filtro de registros eliminados (withTrashed) si el recurso soporta soft deletes
      softDeletes: {
        enabled: resource.value?.allowedSoftDeletes === true,
      },

      // Row actions (solo CRUD por defecto, API actions se agregan en ResourceIndex)
      rowActions: crudRowActions.value,

      // Bulk actions (solo CRUD por defecto, API actions se agregan en ResourceIndex)
      bulkActions: crudBulkActions.value,

      // Click en fila -> navegar a show
      onRowClick: (item) => {
        if (item.permissions?.view) {
          if (!item.deletedAt) {
            void router.push({
              name: 'resources.show',
              params: { resourceId: item.id.toString() }
            })
          }
        }
      },

      // Empty state
      emptyMessage: '',

      // UI
      stickyHeader: true,
      showLoader: true,
      showPagination: true,

      // Selección de filas (desde la API)
      selectable: showRowCheckbox,
      showSelectAll: showSelectAll
    }
  })

  /**
   * API Actions filtradas para index
   * Estas acciones vienen del endpoint /config
   */
  const apiActions = computed<ApiAction[]>(() => {
    return apiIndexActions.value
  })

  /**
   * Configuración de filtros para DynamicFilters
   */
  const filtersConfig = computed<DynamicFiltersConfig | null>(() => {
    return dynamicFiltersConfig.value
  })

  return {
    // Repository
    repository,

    // Configs
    indexConfig,
    filtersConfig,

    // Resource meta
    resource,
    info, // Alias

    // Raw data
    fields: indexFields,
    filters,

    // API Actions (para integrar en IndexView)
    apiActions,

    // CRUD Actions (exportadas por si se necesitan por separado)
    crudRowActions,
    crudBulkActions,

    // Export
    exportConfig,
    canExport,

    // Polling
    pollingInterval,

    // States
    isLoading: configLoading,
    isFetching: configFetching,
    error: configError,

    // Helpers
    resourceName: computedResourceName
  }
}
