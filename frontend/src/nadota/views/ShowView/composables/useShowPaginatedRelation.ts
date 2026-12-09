import { ref, computed, watch, type Ref, type ComputedRef } from 'vue'
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import type {
  ShowFieldConfig,
  PaginatedRelationConfig,
  PaginatedRelationResponse,
  PaginatedRelationItem,
  PivotFieldConfig,
} from '@/modules/nadota/types/ShowViewConfig'
import type { TableColumn } from '@/modules/nadota/types/IndexViewConfig'
import type { PaginationMeta } from '@/modules/nadota/interfaces/ApiResponses'
import type { FilterFieldConfig, FiltersObject } from '@/modules/nadota/filters/types'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'
import { usePagination } from '@/modules/nadota/composables/utilities/usePagination'
import { useAttachment } from '@/modules/nadota/composables/useAttachment'
import type { AttachmentUrls, PivotDataInput } from '@/modules/nadota/types/AttachmentTypes'
import { convertResourceFiltersToDynamicFiltersConfig } from '@/modules/resources/adapters/filters/useResourceFiltersAdapter'
import { nadotaHttp } from '@/modules/nadota/runtime'

/**
 * Permisos de campo para attach/detach
 */
export interface FieldPermissions {
  attach?: boolean
  detach?: boolean
}

/**
 * Opciones para el composable
 */
export interface UseShowPaginatedRelationOptions {
  /**
   * Configuración del campo de relación
   */
  field: ShowFieldConfig

  /**
   * ID del recurso padre
   */
  parentId: string | number

  /**
   * Nombre del recurso padre (para invalidación de cache)
   */
  parentResource?: string

  /**
   * Permisos de campo del recurso padre
   * Viene de permissions.fields[fieldKey] de la respuesta del recurso
   */
  fieldPermissions?: FieldPermissions
}

/**
 * Columna pivot para la tabla
 */
export interface PivotColumn {
  id: string
  key: string
  label: string
  type: FieldType
  componentProps?: Record<string, unknown>
  isPivot: true
}

/**
 * Resultado del composable
 */
export interface UseShowPaginatedRelationResult {
  // Estado de la query
  items: ComputedRef<PaginatedRelationItem[]>
  totalItems: ComputedRef<number>
  isLoading: Ref<boolean>
  isFetching: Ref<boolean>
  isError: Ref<boolean>
  error: Ref<Error | null>

  // Paginación - clave para PaginationApp
  paginationKey: string

  // Búsqueda
  searchQuery: Ref<string>
  setSearch: (query: string) => void

  // Filtros
  filters: Ref<FiltersObject>
  filterFields: ComputedRef<FilterFieldConfig[]>
  hasFilters: ComputedRef<boolean>
  updateFilters: (newFilters: Partial<FiltersObject>) => void
  clearFilters: () => void

  // Columnas para la tabla
  columns: ComputedRef<TableColumn<PaginatedRelationItem>[]>

  // Verifica si tiene columnas de atributos
  hasAttributeColumns: ComputedRef<boolean>

  // Columnas pivot
  pivotColumns: ComputedRef<PivotColumn[]>

  // Pivot fields config (para formularios)
  pivotFields: ComputedRef<PivotFieldConfig[]>

  // Verifica si tiene pivot
  hasPivot: ComputedRef<boolean>

  // URLs de attachment
  attachmentUrls: ComputedRef<AttachmentUrls>

  // Attach
  canAttach: ComputedRef<boolean>
  attach: (items: (number | string)[], pivot?: PivotDataInput) => Promise<void>
  isAttaching: ComputedRef<boolean>

  // Detach
  canDetach: (item: PaginatedRelationItem) => boolean
  detach: (items: (number | string)[]) => Promise<void>
  detachItem: (item: PaginatedRelationItem) => Promise<void>
  isDetaching: ComputedRef<boolean>

  // Estado general de operaciones
  isProcessing: ComputedRef<boolean>

  // Refetch
  refetch: () => void
}

/**
 * Composable para manejar relaciones paginadas en ShowView
 *
 * @param options - Opciones de configuración
 * @returns Estado y acciones para la relación paginada
 */
export function useShowPaginatedRelation(
  options: UseShowPaginatedRelationOptions
): UseShowPaginatedRelationResult {
  const { field, parentId, parentResource, fieldPermissions } = options
  const config = field.paginatedRelation as PaginatedRelationConfig

  const queryClient = useQueryClient()
  const { t, te } = useI18n()

  // Helper para traducir con fallback
  const translateWithFallback = (key: string): string => {
    return te(key) ? t(key) : key
  }

  // Clave única para la paginación
  const paginationKey = `relation-${parentResource}-${parentId}-${field.key}`
  const paginationKeyRef = computed(() => paginationKey)

  // Usar usePagination para el estado de paginación
  const { getPagination, getMeta, setMeta, setPage } = usePagination(paginationKeyRef, {
    page: 1,
    perPage: config.limit || 15,
  })

  // Total de items desde el meta de paginación
  const totalItems = computed(() => getMeta.value.total)

  // Estado de búsqueda
  const searchQuery = ref('')

  // Estado de filtros
  const filters = ref<FiltersObject>({})
  const filterFields = ref<FilterFieldConfig[]>([])

  // Query key - incluye paginación, búsqueda y filtros
  const queryKey = computed(() => [
    'paginated-relation',
    parentResource,
    parentId,
    field.key,
    getPagination.value.page,
    getPagination.value.perPage,
    searchQuery.value,
    filters.value,
  ])

  // Fetch data
  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<PaginatedRelationResponse> => {
      const params: Record<string, any> = {
        page: getPagination.value.page,
        per_page: getPagination.value.perPage,
      }

      if (searchQuery.value) {
        params.search = searchQuery.value
      }

      if (config.orderBy) {
        params.sort_field = config.orderBy
      }
      if (config.orderDirection) {
        params.sort_direction = config.orderDirection
      }

      // Agregar filtros al request (formato: filters[key]=value)
      if (Object.keys(filters.value).length > 0) {
        params.filters = filters.value
      }

      const { data } = await nadotaHttp().get<PaginatedRelationResponse>(
        config.urls.paginationUrl,
        params
      )
      return data
    },
    staleTime: 30000,
  })

  // Items
  const items = computed(() => query.data.value?.data ?? [])

  // Sincronizar meta con usePagination cuando lleguen los datos
  watch(
    () => query.data.value?.meta,
    (newMeta) => {
      if (newMeta) {
        // Adaptar el meta al formato esperado por usePagination
        const adaptedMeta: PaginationMeta = {
          current_page: newMeta.current_page,
          from: newMeta.from,
          last_page: newMeta.last_page,
          links: [], // La API de relaciones no envía links en el mismo formato
          path: '',
          per_page: newMeta.per_page,
          to: newMeta.to,
          total: newMeta.total,
        }
        setMeta(adaptedMeta)

        // Adaptar filtros si vienen en el meta
        if (newMeta.filters && Array.isArray(newMeta.filters)) {
          const filtersConfig = convertResourceFiltersToDynamicFiltersConfig(
            newMeta.filters,
            {
              baseUrl: '', // Las URLs en los filtros ya vienen completas
              applyMode: 'auto',
              defaultLocation: 'quick',
              translateFn: translateWithFallback
            }
          )
          filterFields.value = filtersConfig.fields
        }
      }
    },
    { immediate: true }
  )

  // Función para buscar - resetea a página 1
  function setSearch(query: string) {
    searchQuery.value = query
    setPage(1) // Reset a primera página
  }

  // Funciones para manejar filtros
  function updateFilters(newFilters: Partial<FiltersObject>) {
    filters.value = {
      ...filters.value,
      ...newFilters,
    }
    setPage(1) // Reset a primera página cuando cambian filtros
  }

  function clearFilters() {
    filters.value = {}
    setPage(1)
  }

  // Computed para verificar si hay filtros disponibles
  const hasFilters = computed(() => filterFields.value.length > 0)

  // Pivot fields desde el field config (viene en el campo original del show)
  const pivotFields = computed<PivotFieldConfig[]>(() => {
    // Primero buscar en el field directamente (ShowFieldConfig tiene pivotFields)
    if (field.pivotFields && field.pivotFields.length > 0) {
      return field.pivotFields
    }

    // Luego buscar en componentProps
    const propsPivotFields = field.componentProps?.pivotFields as PivotFieldConfig[] | undefined
    if (propsPivotFields && propsPivotFields.length > 0) {
      return propsPivotFields
    }

    // Fallback a la respuesta de la API
    return query.data.value?.pivotFields ?? []
  })

  // Verifica si tiene pivot
  const hasPivot = computed(() => {
    return pivotFields.value.length > 0 ||
           config.withPivot === true ||
           query.data.value?.meta?.has_pivot === true
  })

  // Columnas pivot
  const pivotColumns = computed<PivotColumn[]>(() => {
    return pivotFields.value.map((field) => ({
      id: `pivot_${field.key}`,
      key: field.key,
      label: field.label,
      type: mapComponentToFieldType(field.component, field.type),
      componentProps: field.props,
      isPivot: true as const,
    }))
  })

  // Generar columnas dinámicamente desde los attributes del primer item
  const columns = computed<TableColumn<PaginatedRelationItem>[]>(() => {
    const firstItem = items.value[0]

    // Si no hay item, o no tiene attributes, o attributes está vacío
    if (!firstItem?.attributes || firstItem.attributes.length === 0) {
      // Retornamos array vacío - el componente mostrará columna "Nombre" como fallback
      return []
    }

    // Filtrar atributos que deben mostrarse en index
    const visibleAttributes = firstItem.attributes

    // Si después de filtrar no hay atributos visibles, retornar vacío
    if (visibleAttributes.length === 0) {
      return []
    }

    return visibleAttributes.map((attr) => ({
      id: attr.key,
      key: attr.key,
      label: attr.label,
      type: mapComponentToFieldType(attr.component, attr.type),
      componentProps: attr.props,
      // Accessor para obtener el valor del atributo
      accessor: (item: PaginatedRelationItem) => {
        const attribute = item.attributes?.find((a) => a.key === attr.key)
        return attribute?.value
      },
    }))
  })

  // Verifica si tiene columnas de atributos
  const hasAttributeColumns = computed(() => columns.value.length > 0)

  // URLs de attachment desde config
  const attachmentUrls = computed<AttachmentUrls>(() => ({
    options: config.urls.options,
    attachable: config.urls.attachable,
    attach: config.urls.attach,
    detach: config.urls.detach,
    sync: config.urls.sync,
    paginationUrl: config.urls.paginationUrl,
  }))

  // Usar el composable de attachment
  const {
    attach: attachItems,
    detach: detachItems,
    isAttaching,
    isDetaching,
    isProcessing,
    canAttach: canAttachFromUrls,
    canDetach: canDetachFromUrls,
  } = useAttachment({
    urls: attachmentUrls.value,
    fieldKey: field.key,
    parentId,
    parentResource,
    onAttachSuccess: () => {
      // Refrescar la lista de items
      query.refetch()
    },
    onDetachSuccess: () => {
      // Refrescar la lista de items
      query.refetch()
    },
  })

  // Permisos - combinar permisos de URLs con permisos del recurso padre
  const canAttach = computed(() => {
    // Si fieldPermissions.attach está definido, usarlo como override
    if (fieldPermissions?.attach !== undefined) {
      return fieldPermissions.attach && canAttachFromUrls.value
    }
    // Si no, solo verificar URLs
    return canAttachFromUrls.value
  })

  function canDetach(item: PaginatedRelationItem): boolean {
    // Si fieldPermissions.detach está definido, usarlo como override
    if (fieldPermissions?.detach !== undefined) {
      return fieldPermissions.detach && item.permissions?.detach === true && canDetachFromUrls.value
    }
    // Si no, verificar permiso del item y URLs
    return item.permissions?.detach === true && canDetachFromUrls.value
  }

  // Wrapper para attach que maneja el Promise<void>
  async function attach(items: (number | string)[], pivot?: PivotDataInput): Promise<void> {
    await attachItems(items, pivot)
  }

  // Wrapper para detach batch
  async function detach(items: (number | string)[]): Promise<void> {
    await detachItems(items)
  }

  // Wrapper para detach de un solo item (compatibilidad con UI existente)
  async function detachItem(item: PaginatedRelationItem): Promise<void> {
    await detachItems([item.id])
  }

  return {
    // Query state
    items,
    totalItems,
    // isPending es true cuando está cargando (sin importar si hay datos en cache)
    isLoading: computed(() => query.isPending.value) as unknown as Ref<boolean>,
    isFetching: computed(() => query.isFetching.value) as unknown as Ref<boolean>,
    isError: computed(() => query.isError.value) as unknown as Ref<boolean>,
    error: computed(() => query.error.value) as unknown as Ref<Error | null>,

    // Pagination key para PaginationApp
    paginationKey,

    // Search
    searchQuery,
    setSearch,

    // Filters
    filters,
    filterFields: computed(() => filterFields.value),
    hasFilters,
    updateFilters,
    clearFilters,

    // Columns
    columns,

    // Has attribute columns
    hasAttributeColumns,

    // Pivot columns
    pivotColumns,

    // Pivot fields config (para formularios en dialogs)
    pivotFields,

    // Has pivot
    hasPivot,

    // URLs de attachment
    attachmentUrls,

    // Attach
    canAttach,
    attach,
    isAttaching,

    // Detach
    canDetach,
    detach,
    detachItem,
    isDetaching,

    // Estado general de operaciones
    isProcessing,

    // Refetch
    refetch: query.refetch,
  }
}

/**
 * Tipo de una columna de la relación (se pinta con los componentes de index).
 */
function mapComponentToFieldType(component: string, type?: string): FieldType {
  return resolveFieldType({ type, component }, FieldMode.INDEX)
}
