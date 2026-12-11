import { useQuery, type UseQueryOptions, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, toValue, unref, type MaybeRefOrGetter } from 'vue'
import type { AxiosResponse } from 'axios'
import type { BaseRepository } from '../../interfaces'

/**
 * Opciones para el composable useCustomQuery
 */
export interface UseCustomQueryOptions<TData = unknown, TParams = void> {
  /**
   * Parámetros para la query
   * Pueden ser reactivos (ref/computed)
   */
  params?: MaybeRefOrGetter<TParams>

  /**
   * Opciones adicionales de TanStack Query
   */
  queryOptions?: Omit<
    UseQueryOptions<AxiosResponse<TData>, Error, TData>,
    'queryKey' | 'queryFn'
  >

  /**
   * Sufijo para la query key (para diferenciar queries personalizadas)
   * @default 'custom-query'
   */
  queryKeySuffix?: string
}

/**
 * Composable genérico para ejecutar queries (GET) personalizadas en repositorios
 * Útil para endpoints de lectura que no son parte del CRUD estándar
 *
 * Características:
 * - Ejecuta cualquier método de lectura personalizado del repository
 * - Parámetros reactivos (se refresca automáticamente al cambiar)
 * - Integración completa con TanStack Query (cache, retry, refetch)
 * - Type-safe con genéricos
 * - Query key automática basada en el repository
 *
 * @example
 * ```ts
 * // 1. Query simple sin parámetros
 * const { data: stats, isLoading } = useCustomQuery(
 *   ApiStudentRepository,
 *   (repo) => repo.getStats()
 * )
 *
 * // 2. Query con parámetros
 * const gradeId = ref(10)
 * const { data: students } = useCustomQuery(
 *   ApiStudentRepository,
 *   (repo, params: { gradeId: number }) => repo.getByGrade(params.gradeId),
 *   {
 *     params: computed(() => ({ gradeId: gradeId.value }))
 *   }
 * )
 * // Se refresca automáticamente cuando gradeId cambia
 *
 * // 3. Query con opciones de TanStack Query
 * const { data: report } = useCustomQuery(
 *   ApiReportRepository,
 *   (repo, params: { month: string }) => repo.getMonthlyReport(params.month),
 *   {
 *     params: { month: '2024-01' },
 *     queryOptions: {
 *       staleTime: 60000,
 *       refetchOnWindowFocus: false,
 *       enabled: computed(() => !!selectedMonth.value)
 *     }
 *   }
 * )
 *
 * // 4. Query con cache diferenciado
 * const { data: filtered } = useCustomQuery(
 *   ApiStudentRepository,
 *   (repo, filters: FilterParams) => repo.search(filters),
 *   {
 *     params: searchFilters,
 *     queryKeySuffix: 'search' // Cache separado para búsquedas
 *   }
 * )
 *
 * // 5. Verificar permisos o disponibilidad
 * const { data: canApprove } = useCustomQuery(
 *   ApiPermissionRepository,
 *   (repo, id: number) => repo.canApprove(id),
 *   {
 *     params: permissionId,
 *     queryOptions: {
 *       enabled: computed(() => !!permissionId.value)
 *     }
 *   }
 * )
 *
 * // 6. Obtener recursos relacionados
 * const studentId = ref(123)
 * const { data: permissions } = useCustomQuery(
 *   ApiPermissionRepository,
 *   (repo, id: number) => repo.getByStudent(id),
 *   {
 *     params: studentId,
 *     queryKeySuffix: 'by-student'
 *   }
 * )
 *
 * // 7. Exportar datos o generar reportes
 * const { data: exportUrl, refetch: generateExport } = useCustomQuery(
 *   ApiStudentRepository,
 *   (repo, filters: ExportFilters) => repo.generateExport(filters),
 *   {
 *     params: exportFilters,
 *     queryOptions: {
 *       enabled: false, // No ejecutar automáticamente
 *       staleTime: 0 // Siempre fresh
 *     }
 *   }
 * )
 * // Ejecutar manualmente: generateExport()
 * ```
 *
 * @template TRepository - Tipo del repository
 * @template TData - Tipo de la respuesta de la API
 * @template TParams - Tipo de los parámetros de entrada
 * @param repository - Repository que contiene el método personalizado
 * @param queryFn - Función que ejecuta la query en el repository
 * @param options - Opciones adicionales (params, queryOptions, queryKeySuffix)
 * @returns Resultado de useQuery de TanStack Query
 */
export function useCustomQuery<
  TRepository extends Partial<BaseRepository>,
  TData = unknown,
  TParams = void,
>(
  repository: TRepository & { queryKey?: () => readonly string[] },
  queryFn: (repository: TRepository, params: TParams) => Promise<AxiosResponse<TData>>,
  options?: UseCustomQueryOptions<TData, TParams>,
): UseQueryReturnType<TData, Error> {
  const { params, queryOptions = {}, queryKeySuffix = 'custom-query' } = options || {}

  // Computed para params reactivos
  const computedParams = computed(() => unref(params))

  // Query key reactiva
  const queryKey = computed(() => {
    const baseKey = repository.queryKey?.() || ['custom']
    return [...baseKey, queryKeySuffix, computedParams.value] as const
  })

  // Ejecutar query
  return useQuery<AxiosResponse<TData>, Error, TData>({
    // Query key reactiva - cuando cambia params, se hace una nueva petición
    queryKey,

    // Query function
    queryFn: async ({ signal }) => {
      return await queryFn(repository, toValue(computedParams.value) as TParams)
    },

    // Selector para extraer solo el data de la respuesta
    select: (response) => response.data,

    // Default enabled (puede ser sobreescrito por queryOptions)
    enabled: true,

    // Merge con opciones del usuario (sobreescribe los defaults de arriba)
    ...queryOptions,
  })
}
