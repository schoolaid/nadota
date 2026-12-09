import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRoute } from 'vue-router'
import { nadotaHttp } from '@/modules/nadota/runtime'
import type { Resource } from '../interfaces/Resource'
import { registerResourceTitle } from '../utils/resourceTitles'

/**
 * Respuesta del endpoint GET /nadota-api/{resource}/resource/create
 */
interface ResourceCreateResponse {
  data: Resource
}

/**
 * Composable para obtener el formulario de creación de un recurso
 *
 * Usa el endpoint GET /nadota-api/{resource}/resource/create
 * Obtiene el resourceName de la ruta automáticamente
 *
 * @param options - Opciones adicionales
 * @returns Resource (formulario vacío) con estados de loading/error
 *
 * @example
 * ```ts
 * const { resource, isLoading, refetch } = useGetResourceCreate()
 * ```
 */
export function useGetResourceCreate(options: {
  resourceName?: MaybeRefOrGetter<string>
  params?: MaybeRefOrGetter<Record<string, unknown>>
  enabled?: MaybeRefOrGetter<boolean>
} = {}) {
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const resourceName = computed(() => {
    if (options.resourceName) {
      return toValue(options.resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Query key reactivo
  const queryKey = computed(() => {
    const name = resourceName.value
    const paramsValue = toValue(options.params) || {}
    const paramsArray = Object.entries(paramsValue)
      .map(([k, v]) => `${k}:${v}`)
      .sort()
    return ['resource-create', name, ...paramsArray] as const
  })

  // Enabled
  const isEnabled = computed(() => {
    if (options.enabled !== undefined) {
      return toValue(options.enabled)
    }
    return true
  })

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch,
    isSuccess
  } = useQuery<ResourceCreateResponse>({
    queryKey,
    queryFn: async () => {
      const name = resourceName.value
      const paramsValue = toValue(options.params) || {}

      const { data } = await nadotaHttp().get<ResourceCreateResponse>(
        `/nadota-api/${name}/resource/create`,
        paramsValue
      )
      registerResourceTitle(name, data?.data?.title)
      return data
    },
    enabled: isEnabled,
    // Siempre refetch al montar para obtener formulario fresco
    refetchOnMount: 'always',
    // Evitar refetches automáticos mientras el usuario llena el formulario
    staleTime: 1000 * 60 * 10, // 10 minutos
    refetchOnWindowFocus: false
  })

  /**
   * Resource data (formulario vacío con campos para crear)
   */
  const resource = computed<Resource | undefined>(() => {
    return data.value?.data
  })

  /**
   * Atributos del recurso (fields vacíos para el formulario)
   */
  const attributes = computed(() => {
    return resource.value?.attributes ?? []
  })

  return {
    // Data
    resource,
    attributes,

    // States
    isLoading,
    isFetching,
    isSuccess,
    error,

    // Actions
    refetch,

    // Helpers
    resourceName
  }
}

// Alias para compatibilidad con imports existentes
export const useGetResourceCreateForm = useGetResourceCreate
