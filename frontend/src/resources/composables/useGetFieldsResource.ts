import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { nadotaHttp } from '@/modules/nadota/runtime'
import type {
  ResourceFieldConfig,
  ResourceFieldsResponse
} from '../interfaces/ResourceFieldConfig'

/**
 * Composable para obtener los fields de un recurso
 *
 * Usa el nuevo endpoint GET /nadota-api/{resource}/fields
 * que devuelve la configuración de campos limpia y desacoplada
 *
 * @param resourceName - Nombre del recurso
 * @param params - Parámetros adicionales para la query
 * @returns Fields del recurso con estados de loading/error
 *
 * @example
 * ```ts
 * const { fields, isLoading, error } = useGetFieldsResource(
 *   computed(() => route.params.resourceName as string)
 * )
 * ```
 */
export function useGetFieldsResource(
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
    return ['resource-fields', name, ...paramsArray] as const
  })

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch
  } = useQuery<ResourceFieldsResponse>({
    queryKey,
    queryFn: async () => {
      const name = toValue(resourceName)
      const paramsValue = toValue(params)
      const { data } = await nadotaHttp().get<ResourceFieldsResponse>(
        `/nadota-api/${name}/fields`,
        paramsValue
      )
      return data
    },
    enabled: computed(() => !!toValue(resourceName))
  })

  /**
   * Fields del recurso
   */
  const fields = computed<ResourceFieldConfig[]>(() => {
    return data.value?.data ?? []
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

  return {
    // Data
    fields,
    indexFields,
    detailFields,
    createFields,
    updateFields,
    sortableFields,
    filterableFields,

    // States
    isLoading,
    isFetching,
    error,

    // Actions
    refetch
  }
}
