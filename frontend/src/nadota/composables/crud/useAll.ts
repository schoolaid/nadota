import { useQuery, type UseQueryOptions, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { BaseRepository, ApiResponse, QueryParams } from '../../interfaces'
import type { AxiosResponse } from 'axios'

/**
 * Opciones para el composable useAll
 */
export interface UseAllOptions<T> {
  /**
   * Parámetros de query adicionales para la petición
   */
  params?: MaybeRefOrGetter<QueryParams | undefined>

  /**
   * Opciones adicionales de TanStack Query
   */
  queryOptions?: Omit<
    UseQueryOptions<AxiosResponse<ApiResponse<T[]>>, Error, T[]>,
    'queryKey' | 'queryFn'
  > &
    Partial<Pick<UseQueryOptions<AxiosResponse<ApiResponse<T[]>>, Error, T[]>, never>>
}

/**
 * Composable para obtener todos los recursos sin paginación (all)
 * Wrapper de TanStack Query para operaciones GET /resources/all
 *
 * Características:
 * - Reactivo: si params cambia, se hace una nueva petición automáticamente
 * - Type-safe: garantiza que el repository tenga el método all
 * - Cache: integración completa con TanStack Query
 * - Flexible: permite sobrescribir opciones de query
 *
 * @example
 * ```ts
 * // Básico
 * const { data: students, isLoading } = useAll(ApiStudentRepository)
 *
 * // Con params reactivos
 * const filters = ref({ active: true })
 * const { data: students } = useAll(ApiStudentRepository, {
 *   params: filters
 * })
 *
 * // Con opciones de TanStack Query
 * const { data: students } = useAll(ApiStudentRepository, {
 *   queryOptions: {
 *     staleTime: 60000, // Cache por 1 minuto
 *     refetchOnWindowFocus: false
 *   }
 * })
 *
 * // Para selects/dropdowns
 * const { data: students } = useAll(ApiStudentRepository, {
 *   params: { fields: 'id,name' },
 *   queryOptions: {
 *     staleTime: Infinity // Cache indefinido
 *   }
 * })
 * ```
 *
 * @template T - Tipo del recurso
 * @param repository - Repository que implementa el método all
 * @param options - Opciones adicionales (params, queryOptions)
 * @returns Resultado de useQuery con el array de recursos
 */
export function useAll<T>(
  repository: Required<Pick<BaseRepository<T>, 'all' | 'queryKey'>>,
  options?: UseAllOptions<T>,
) {
  const { params, queryOptions = {} } = options || {}

  return useQuery({
    // Query key reactiva - cuando cambia, se hace una nueva petición
    queryKey: computed(() => {
      const baseKey = repository.queryKey()
      const p = toValue(params)
      return [...baseKey, 'all', p]
    }),

    // Query function
    queryFn: async ({ signal }) => {
      const response = await repository.all(toValue(params))
      return response
    },

    // Selector para extraer solo el array de data
    select: (response) => response.data.data,

    // Merge con opciones del usuario
    ...queryOptions,
  })
}
