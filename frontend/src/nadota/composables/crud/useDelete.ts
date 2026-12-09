import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
  type UseMutationReturnType,
} from '@tanstack/vue-query'
import type { BaseRepository, ApiMessageResponse } from '@/modules/nadota/interfaces'
import type { AxiosResponse } from 'axios'
import { handleApiError, type ErrorHandlerOptions } from '@/modules/nadota/utils/errorHandler'

/**
 * Opciones para el composable useDelete
 */
export interface UseDeleteOptions {
  /**
   * Opciones adicionales de TanStack Mutation (sin onSuccess, onError, onSettled)
   */
  mutationOptions?: Omit<
    UseMutationOptions<AxiosResponse<ApiMessageResponse | void>, Error, number | string, unknown>,
    'mutationFn' | 'onSuccess' | 'onError' | 'onSettled'
  >

  /**
   * Callback cuando la eliminación es exitosa
   */
  onSuccess?: (
    data: AxiosResponse<ApiMessageResponse | void>,
    id: number | string,
    context: unknown,
  ) => void

  /**
   * Callback cuando la eliminación falla
   */
  onError?: (error: Error, id: number | string, context: unknown) => void

  /**
   * Callback que se ejecuta siempre (éxito o error)
   */
  onSettled?: (
    data: AxiosResponse<ApiMessageResponse | void> | undefined,
    error: Error | null,
    id: number | string,
    context: unknown,
  ) => void

  /**
   * Si es true, invalida automáticamente las queries relacionadas después de eliminar
   * @default true
   */
  invalidateOnSuccess?: boolean

  /**
   * Query keys adicionales para invalidar después de eliminar
   * Por defecto invalida: [repository.queryKey(), 'index'], [repository.queryKey(), 'all'], y [repository.queryKey(), 'show', id]
   */
  additionalInvalidateKeys?: Array<readonly unknown[]>

  /**
   * Si es true, elimina directamente del cache en vez de invalidar
   * Más performante pero requiere que manejes la actualización del cache manualmente si es necesario
   * @default false
   */
  removeFromCache?: boolean

  /**
   * Opciones para el manejo automático de errores
   * Si se proporciona, se ejecutará handleApiError automáticamente en onError
   */
  errorHandler?: ErrorHandlerOptions | boolean
}

/**
 * Composable para eliminar recursos (delete)
 * Wrapper de TanStack Mutation para operaciones DELETE /resources/:id
 *
 * Características:
 * - Type-safe: garantiza que el repository tenga el método delete
 * - Invalidación automática: actualiza el cache después de eliminar
 * - Callbacks: onSuccess, onError, onSettled
 * - Flexible: permite sobrescribir opciones de mutation
 *
 * @example
 * ```ts
 * // Básico
 * const { mutate: deleteStudent, isPending } = useDelete(ApiStudentRepository)
 *
 * const handleDelete = (id: number) => {
 *   deleteStudent(id)
 * }
 *
 * // Con confirmación
 * const { mutateAsync: deleteStudent } = useDelete(ApiStudentRepository, {
 *   onSuccess: () => {
 *     toast.success('Student deleted!')
 *   },
 *   onError: (error) => {
 *     toast.error(error.message)
 *   }
 * })
 *
 * const handleDelete = async (id: number) => {
 *   if (confirm('Are you sure?')) {
 *     try {
 *       await deleteStudent(id)
 *       router.push('/students')
 *     } catch (error) {
 *       console.error(error)
 *     }
 *   }
 * }
 *
 * // Con optimistic update (eliminar del cache inmediatamente)
 * const { mutate } = useDelete(ApiStudentRepository, {
 *   removeFromCache: true
 * })
 *
 * // Invalidar keys adicionales
 * const { mutate } = useDelete(ApiStudentRepository, {
 *   additionalInvalidateKeys: [
 *     ['classes', 'index'], // También invalida la lista de classes
 *   ]
 * })
 *
 * // Con loading state en UI
 * const { mutate, isPending } = useDelete(ApiStudentRepository)
 *
 * <button @click="mutate(studentId)" :disabled="isPending">
 *   {{ isPending ? 'Deleting...' : 'Delete' }}
 * </button>
 * ```
 *
 * @template T - Tipo del recurso
 * @param repository - Repository que implementa el método delete
 * @param options - Opciones adicionales
 * @returns Resultado de useMutation
 */
export function useDelete<T>(
  repository: Required<Pick<BaseRepository<T>, 'delete' | 'queryKey'>>,
  options?: UseDeleteOptions,
): UseMutationReturnType<
  AxiosResponse<ApiMessageResponse | void>,
  Error,
  number | string,
  unknown
> {
  const {
    mutationOptions = {},
    onSuccess: userOnSuccess,
    onError: userOnError,
    onSettled: userOnSettled,
    invalidateOnSuccess = true,
    additionalInvalidateKeys = [],
    removeFromCache = false,
    errorHandler,
  } = options || {}

  const queryClient = useQueryClient()
  const baseKey = repository.queryKey()

  return useMutation<AxiosResponse<ApiMessageResponse | void>, Error, number | string>({
    // Merge con opciones del usuario primero
    ...mutationOptions,

    // Mutation function
    mutationFn: async (id: number | string) => {
      const response = await repository.delete(id)
      return response
    },

    // Invalidación automática del cache
    onSuccess: (data, id, context) => {
      if (invalidateOnSuccess) {
        if (removeFromCache) {
          // Eliminar directamente del cache
          queryClient.removeQueries({ queryKey: [...baseKey, 'show', id] })
        } else {
          // Invalidar para refetch
          queryClient.invalidateQueries({ queryKey: [...baseKey, 'show', id] })
        }

        // Invalidar lista (index)
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'index'] })

        // Invalidar all
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'all'] })

        // Invalidar keys adicionales
        additionalInvalidateKeys.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: key })
        })
      }

      // Llamar al onSuccess del usuario si existe
      userOnSuccess?.(data, id, context)
    },

    // Callback de error
    onError: (error, id, context) => {
      // Manejo automático de errores si está habilitado
      if (errorHandler) {
        const handlerOptions = typeof errorHandler === 'boolean' ? undefined : errorHandler
        handleApiError(error, { origin: 'delete', ...handlerOptions })
      }

      // Llamar al onError del usuario si existe
      userOnError?.(error, id, context)
    },

    // Callback settled
    onSettled: (data, error, id, context) => {
      userOnSettled?.(data, error, id, context)
    },
  })
}
