import { useMutation, useQueryClient, type UseMutationOptions, type UseMutationReturnType } from '@tanstack/vue-query'
import { toValue, type MaybeRefOrGetter } from 'vue'
import type { AxiosResponse } from 'axios'
import type { BaseRepository } from '../../interfaces'

/**
 * Opciones para el composable useCustomAction
 */
export interface UseCustomActionOptions<TData = unknown, TVariables = void> {
  /**
   * Función de preparación de datos antes de enviar
   * Similar a prepare en useStore/useUpdate
   */
  prepare?: (variables: TVariables) => TVariables

  /**
   * Handler de error personalizado
   * @param error - Error de Axios
   */
  errorHandler?: (error: unknown) => void

  /**
   * Handler de éxito personalizado
   * @param data - Respuesta de la API
   */
  onSuccess?: (data: AxiosResponse<TData>) => void

  /**
   * Opciones adicionales de TanStack Query
   */
  mutationOptions?: Omit<
    UseMutationOptions<AxiosResponse<TData>, Error, TVariables, unknown>,
    'mutationFn' | 'onError' | 'onSuccess'
  >

  /**
   * Invalidar queries después de la mutación exitosa
   * Puede ser un array de query keys o una función que retorna query keys
   *
   * @example
   * invalidateQueries: [['students'], ['courses']]
   * invalidateQueries: (data) => [['students', data.data.id]]
   */
  invalidateQueries?: readonly (readonly string[])[] | ((data: AxiosResponse<TData>) => readonly (readonly string[])[])
}

/**
 * Composable genérico para ejecutar acciones personalizadas en repositorios
 * Útil para métodos que no son parte del CRUD estándar
 *
 * Características:
 * - Ejecuta cualquier método personalizado del repository
 * - Manejo de errores con handler personalizable
 * - Callback onSuccess
 * - Preparación de datos (transform antes de enviar)
 * - Integración completa con TanStack Query
 * - Invalidación automática de queries
 * - Type-safe con genéricos
 *
 * @example
 * ```ts
 * // 1. Acción simple sin parámetros
 * const { mutate: approve, isPending } = useCustomAction(
 *   ApiPermissionRepository,
 *   (repo, id: number) => repo.approve(id)
 * )
 * approve(123)
 *
 * // 2. Acción con parámetros complejos
 * interface BulkActionParams {
 *   ids: number[]
 *   action: 'approve' | 'reject'
 * }
 * const { mutateAsync: bulkAction } = useCustomAction(
 *   ApiPermissionRepository,
 *   (repo, params: BulkActionParams) => repo.bulkAction(params),
 *   {
 *     onSuccess: createSuccessHandler('Acción realizada'),
 *     errorHandler: createErrorHandler(),
 *     invalidateQueries: [['permissions']]
 *   }
 * )
 * await bulkAction({ ids: [1, 2, 3], action: 'approve' })
 *
 * // 3. Acción con preparación de datos
 * const { mutate: export } = useCustomAction(
 *   ApiStudentRepository,
 *   (repo, filters: ExportFilters) => repo.export(filters),
 *   {
 *     prepare: (filters) => ({
 *       ...filters,
 *       format: filters.format || 'xlsx'
 *     }),
 *     onSuccess: (response) => {
 *       // Descargar archivo
 *       downloadFile(response.data)
 *     }
 *   }
 * )
 *
 * // 4. Acción de repositorio con invalidación dinámica
 * const { mutate: assignTeacher } = useCustomAction(
 *   ApiCourseRepository,
 *   (repo, params: { courseId: number, teacherId: number }) =>
 *     repo.assignTeacher(params.courseId, params.teacherId),
 *   {
 *     invalidateQueries: (data) => [
 *       ['courses', data.data.courseId],
 *       ['teachers', data.data.teacherId]
 *     ]
 *   }
 * )
 * ```
 *
 * @template TRepository - Tipo del repository
 * @template TData - Tipo de la respuesta de la API
 * @template TVariables - Tipo de las variables/parámetros de entrada
 * @param repository - Repository que contiene el método personalizado
 * @param actionFn - Función que ejecuta la acción en el repository
 * @param options - Opciones adicionales (errorHandler, onSuccess, prepare, mutationOptions)
 * @returns Resultado de useMutation de TanStack Query
 */
export function useCustomAction<
  TRepository extends Partial<BaseRepository>,
  TData = unknown,
  TVariables = void,
>(
  repository: TRepository & { queryKey?: () => readonly string[] },
  actionFn: (repository: TRepository, variables: TVariables) => Promise<AxiosResponse<TData>>,
  options?: UseCustomActionOptions<TData, TVariables>,
): UseMutationReturnType<AxiosResponse<TData>, Error, TVariables, unknown> {
  const {
    prepare,
    errorHandler,
    onSuccess,
    mutationOptions = {},
    invalidateQueries,
  } = options || {}

  // Llamado aquí (en setup) para tener acceso al contexto de Vue
  const queryClient = useQueryClient()

  // Construir mutation key
  const mutationKey = repository.queryKey?.() || ['custom-action']

  return useMutation<AxiosResponse<TData>, Error, TVariables>({
    mutationKey: [...mutationKey, 'custom-action'] as const,

    mutationFn: async (variables: TVariables) => {
      // Preparar datos si se proporciona prepare
      const preparedVariables = prepare ? prepare(variables) : variables

      // Ejecutar la acción personalizada
      return await actionFn(repository, preparedVariables)
    },

    onError: (error) => {
      if (errorHandler) {
        errorHandler(error)
      }
    },

    onSuccess: async (data, variables, context) => {
      // Ejecutar callback de éxito
      if (onSuccess) {
        onSuccess(data)
      }

      // Invalidar queries si se especificó
      if (invalidateQueries) {
        const queriesToInvalidate = typeof invalidateQueries === 'function'
          ? invalidateQueries(data)
          : invalidateQueries

        for (const queryKey of queriesToInvalidate) {
          await queryClient.invalidateQueries({ queryKey })
        }
      }
    },

    ...mutationOptions,
  })
}
