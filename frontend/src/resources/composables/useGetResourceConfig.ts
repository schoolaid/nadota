import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { nadotaHttp } from '@/modules/nadota/runtime'
import { registerResourceTitle } from '../utils/resourceTitles'
import type {
  ResourceConfigResponse,
  ResourceMeta,
  ResourceSection,
  ResourceSections,
  ResourceExportConfig
} from '../interfaces/ResourceConfig'
import type { ResourceFieldConfig } from '../interfaces/ResourceFieldConfig'
import type { ResourceFilter } from '../interfaces/ResourceFilter'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'

/**
 * Composable para obtener la configuración completa de un recurso
 *
 * Usa el endpoint unificado GET /nadota-api/{resource}/resource/config
 * que devuelve: resource (meta), fields, filters y actions en una sola request
 *
 * @param resourceName - Nombre del recurso
 * @param params - Parámetros adicionales para la query
 * @returns Configuración completa del recurso con estados de loading/error
 *
 * @example
 * ```ts
 * const {
 *   resource,
 *   fields,
 *   filters,
 *   indexFields,
 *   isLoading
 * } = useGetResourceConfig(
 *   computed(() => route.params.resourceName as string)
 * )
 * ```
 */
export function useGetResourceConfig(
  resourceName: MaybeRefOrGetter<string>,
  params: MaybeRefOrGetter<Record<string, unknown>> = {}
) {
  // Query key reactivo
  const queryKey = computed(() => {
    const name = toValue(resourceName)
    const paramsValue = toValue(params)
    const paramsArray = Object.entries(paramsValue)
      .map(([k, v]) => `${k}:${v}`)
      .sort()
    return ['resource-config', name, ...paramsArray] as const
  })

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch
  } = useQuery<ResourceConfigResponse>({
    queryKey,
    queryFn: async () => {
      const name = toValue(resourceName)
      const paramsValue = toValue(params)
      const { data } = await nadotaHttp().get<ResourceConfigResponse>(
        `/nadota-api/${name}/resource/config`,
        paramsValue
      )
      registerResourceTitle(name, data?.resource?.title)
      return data
    },
    enabled: computed(() => !!toValue(resourceName)),
    staleTime: 1000 * 60 * 5 // 5 minutos - la config no cambia frecuentemente
  })

  // ============================================================================
  // Resource Meta (antes "info")
  // ============================================================================

  /**
   * Metadata del recurso
   */
  const resource = computed<ResourceMeta | null>(() => {
    return data.value?.resource ?? null
  })

  /**
   * Alias para compatibilidad con código existente
   */
  const info = computed<ResourceMeta | null>(() => resource.value)

  // ============================================================================
  // Fields
  // ============================================================================

  /**
   * Todos los fields del recurso
   */
  const fields = computed<ResourceFieldConfig[]>(() => {
    return data.value?.fields ?? []
  })

  /**
   * Fields filtrados para mostrar en index
   */
  const indexFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.showOnIndex !== false)
  })

  /**
   * Fields filtrados para mostrar en detalle
   */
  const detailFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.showOnDetail !== false)
  })

  /**
   * Fields filtrados para formulario de creación
   */
  const createFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.showOnCreation !== false)
  })

  /**
   * Fields filtrados para formulario de edición
   */
  const updateFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.showOnUpdate !== false)
  })

  /**
   * Fields ordenables
   */
  const sortableFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.sortable === true)
  })

  /**
   * Fields filtrables
   */
  const filterableFields = computed<ResourceFieldConfig[]>(() => {
    return fields.value.filter(f => f.filterable === true)
  })

  // ============================================================================
  // Filters
  // ============================================================================

  /**
   * Filtros del recurso
   */
  const filters = computed<ResourceFilter[]>(() => {
    return data.value?.filters ?? []
  })

  // ============================================================================
  // Actions
  // ============================================================================

  /**
   * Acciones del recurso (API Actions)
   * Incluye fields para formularios dinámicos
   */
  const actions = computed<ApiAction[]>(() => {
    return data.value?.actions ?? []
  })

  /**
   * Acciones filtradas para index (showOnIndex: true)
   */
  const indexActions = computed<ApiAction[]>(() => {
    return actions.value.filter(a => a.showOnIndex)
  })

  /**
   * Acciones filtradas para detail (showOnDetail: true)
   */
  const detailActions = computed<ApiAction[]>(() => {
    return actions.value.filter(a => a.showOnDetail)
  })

  // ============================================================================
  // Sections
  // ============================================================================

  /**
   * Todas las secciones del recurso
   */
  const sections = computed<ResourceSections>(() => {
    return data.value?.sections ?? {}
  })

  /**
   * Secciones para la vista de detalle
   */
  const detailSections = computed<ResourceSection[]>(() => {
    return sections.value.detail ?? []
  })

  /**
   * Secciones para la vista de creación
   */
  const createSections = computed<ResourceSection[]>(() => {
    return sections.value.create ?? []
  })

  /**
   * Secciones para la vista de edición
   */
  const updateSections = computed<ResourceSection[]>(() => {
    return sections.value.update ?? []
  })

  // ============================================================================
  // Export
  // ============================================================================

  /**
   * Configuración de exportación del recurso
   */
  const exportConfig = computed<ResourceExportConfig | null>(() => {
    return data.value?.export ?? null
  })

  /**
   * Si la exportación está habilitada para este recurso
   */
  const canExport = computed<boolean>(() => {
    return exportConfig.value?.enabled === true
  })

  // ============================================================================
  // Detail Card Width
  // ============================================================================

  /**
   * Ancho del card de detalle para ShowView.
   *
   * Per-resource frontend overrides for resources whose detail view embeds
   * heavy tables (e.g. event accounts) and benefits from a wider canvas than
   * the default `'4xl'` provided by the backend resource config.
   */
  const DETAIL_WIDTH_OVERRIDES: Record<string, string> = {
    event: '7xl',
  }

  const detailCardWidth = computed(() => {
    const name = toValue(resourceName)
    return DETAIL_WIDTH_OVERRIDES[name] ?? resource.value?.detailCardWidth
  })

  // ============================================================================
  // Main Card Config
  // ============================================================================

  /**
   * Configuración completa del card principal
   */
  const mainCard = computed(() => {
    return resource.value?.mainCard
  })

  /**
   * Si el card principal es colapsable
   */
  const mainCardCollapsible = computed(() => {
    return resource.value?.mainCard?.collapsible
  })

  /**
   * Si el card principal inicia colapsado
   */
  const mainCardDefaultCollapsed = computed(() => {
    return resource.value?.mainCard?.defaultCollapsed
  })

  /**
   * Título del card principal colapsable
   */
  const mainCardTitle = computed(() => {
    return resource.value?.mainCard?.title
  })

  // ============================================================================
  // Polling
  // ============================================================================

  /**
   * Intervalo de polling en segundos para auto-refresh
   */
  const pollingInterval = computed(() => {
    return resource.value?.pollingInterval
  })

  return {
    // Raw data
    data,

    // Resource meta
    resource,
    info, // Alias para compatibilidad

    // Fields
    fields,
    indexFields,
    detailFields,
    createFields,
    updateFields,
    sortableFields,
    filterableFields,

    // Filters
    filters,

    // Actions
    actions,
    indexActions,
    detailActions,

    // Sections
    sections,
    detailSections,
    createSections,
    updateSections,

    // Export
    exportConfig,
    canExport,

    // Detail Card Width
    detailCardWidth,

    // Main Card Config
    mainCard,
    mainCardCollapsible,
    mainCardDefaultCollapsed,
    mainCardTitle,

    // Polling
    pollingInterval,

    // States
    isLoading,
    isFetching,
    error,

    // Methods
    refetch
  }
}
