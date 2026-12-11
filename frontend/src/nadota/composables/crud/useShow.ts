import { useQuery, type UseQueryOptions, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { BaseRepository, ApiResponse, QueryParams } from '../../interfaces'
import type { AxiosResponse } from 'axios'

/**
 * Opciones para el composable useShow
 */
export interface UseShowOptions<T> {
  /**
   * Parámetros de query adicionales para la petición
   */
  params?: MaybeRefOrGetter<QueryParams | undefined>

  /**
   * Opciones adicionales de TanStack Query
   * Se pueden sobrescribir queryKey y queryFn si es necesario
   */
  queryOptions?: Omit<
    UseQueryOptions<AxiosResponse<ApiResponse<T>>, Error, T>,
    'queryKey' | 'queryFn'
  > &
    Partial<Pick<UseQueryOptions<AxiosResponse<ApiResponse<T>>, Error, T>, never>>
}

/**
 * Composable para obtener un recurso individual (show)
 * Wrapper de TanStack Query para operaciones GET /resources/:id
 *
 * Características:
 * - Reactivo: si resourceId cambia, se hace una nueva petición automáticamente
 * - Type-safe: garantiza que el repository tenga el método show
 * - Cache: integración completa con TanStack Query
 * - Flexible: permite sobrescribir opciones de query
 *
 * @example
 * ```ts
 * // Básico
 * const studentId = ref(1)
 * const { data: student, isLoading } = useShow(
 *   studentId,
 *   ApiStudentRepository
 * )
 *
 * // Con params reactivos
 * const params = ref({ include: 'grades' })
 * const { data: student } = useShow(studentId, ApiStudentRepository, {
 *   params
 * })
 *
 * // Con opciones de TanStack Query
 * const { data: student } = useShow(studentId, ApiStudentRepository, {
 *   queryOptions: {
 *     enabled: computed(() => studentId.value > 0),
 *     staleTime: 5000,
 *     refetchOnWindowFocus: false
 *   }
 * })
 *
 * // Con computed
 * const studentId = computed(() => route.params.id)
 * const { data: student } = useShow(studentId, ApiStudentRepository)
 * ```
 *
 * @template T - Tipo del recurso
 * @param resourceId - ID del recurso (puede ser ref, computed, o valor directo)
 * @param repository - Repository que implementa el método show
 * @param options - Opciones adicionales (params, queryOptions)
 * @returns Resultado de useQuery con el recurso y estado de carga
 */
export function useShow<T>(
  resourceId: MaybeRefOrGetter<number | string | null | undefined>,
  repository: Required<Pick<BaseRepository<T>, 'show' | 'queryKey'>>,
  options?: UseShowOptions<T>,
) {
  const { params, queryOptions = {} } = options || {}

  // Ejecutar query
  return useQuery({
    // Query key reactiva - cuando cambia, se hace una nueva petición
    queryKey: computed(() => {
      const baseKey = repository.queryKey()
      const id = toValue(resourceId)
      const p = toValue(params)

      return [...baseKey, 'show', id, p]
    }),

    // Query function
    queryFn: async ({ signal }) => {
      const id = toValue(resourceId)
      if (id === null || id === undefined) {
        throw new Error('Resource ID is required')
      }

      // TypeScript sabe que id no es null/undefined después del if
      const response = await repository.show(id, toValue(params))
      return response
    },

    // Selector para extraer solo el data
    select: (response) => response.data,

    // Merge con opciones del usuario
    ...queryOptions,
  })
}
