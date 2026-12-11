import {
  useMutation,
  useQueryClient,
  type UseMutationOptions,
  type UseMutationReturnType,
} from '@tanstack/vue-query'
import type { BaseRepository, ApiResponse } from '@/modules/nadota/interfaces'
import type { AxiosResponse } from 'axios'
import { handleApiError, type ErrorHandlerOptions } from '@/modules/nadota/utils/errorHandler'

/**
 * Variables para la mutación de update
 */
export interface UpdateVariables<UpdateDTO> {
  id: number | string
  data: UpdateDTO
}

/**
 * Opciones para el composable useUpdate
 */
export interface UseUpdateOptions<T, UpdateDTO = Partial<T>> {
  /**
   * Opciones adicionales de TanStack Mutation (sin onSuccess, onError, onSettled)
   */
  mutationOptions?: Omit<
    UseMutationOptions<AxiosResponse<ApiResponse<T>>, Error, UpdateVariables<UpdateDTO>, unknown>,
    'mutationFn' | 'onSuccess' | 'onError' | 'onSettled'
  >

  /**
   * Función para transformar/preparar los datos antes de enviarlos al servidor
   * Se ejecuta antes de llamar a repository.update()
   *
   * @example
   * ```ts
   * const { mutate } = useUpdate(ApiProfileRepository, {
   *   prepare: (data) => ({
   *     ...data,
   *     // Solo incluir password si fue proporcionado
   *     ...(data.password ? { password: data.password } : {})
   *   })
   * })
   * ```
   */
  prepare?: (data: UpdateDTO) => UpdateDTO

  /**
   * Callback cuando la actualización es exitosa
   */
  onSuccess?: (
    data: AxiosResponse<ApiResponse<T>>,
    variables: UpdateVariables<UpdateDTO>,
    context: unknown,
  ) => void

  /**
   * Callback cuando la actualización falla
   */
  onError?: (error: Error, variables: UpdateVariables<UpdateDTO>, context: unknown) => void

  /**
   * Callback que se ejecuta siempre (éxito o error)
   */
  onSettled?: (
    data: AxiosResponse<ApiResponse<T>> | undefined,
    error: Error | null,
    variables: UpdateVariables<UpdateDTO>,
    context: unknown,
  ) => void

  /**
   * Si es true, invalida automáticamente las queries relacionadas después de actualizar
   * @default true
   */
  invalidateOnSuccess?: boolean

  /**
   * Query keys adicionales para invalidar después de actualizar
   * Por defecto invalida: [repository.queryKey(), 'index'], [repository.queryKey(), 'all'], y [repository.queryKey(), 'show', id]
   */
  additionalInvalidateKeys?: Array<readonly unknown[]>

  /**
   * Opciones para el manejo automático de errores
   * Si se proporciona, se ejecutará handleApiError automáticamente en onError
   */
  errorHandler?: ErrorHandlerOptions | boolean
}

/**
 * Composable para actualizar recursos (update)
 * Wrapper de TanStack Mutation para operaciones PUT /resources/:id
 *
 * Características:
 * - Type-safe: garantiza que el repository tenga el método update
 * - Invalidación automática: actualiza el cache después de modificar
 * - Callbacks: onSuccess, onError, onSettled
 * - Flexible: permite sobrescribir opciones de mutation
 *
 * @example
 * ```ts
 * // Básico
 * const { mutate: updateStudent, isPending } = useUpdate(ApiStudentRepository)
 *
 * const handleSubmit = () => {
 *   updateStudent({
 *     id: 1,
 *     data: { name: 'Jane Doe' }
 *   })
 * }
 *
 * // Con callbacks
 * const { mutateAsync: updateStudent } = useUpdate(ApiStudentRepository, {
 *   onSuccess: (response) => {
 *     toast.success('Student updated!')
 *   },
 *   onError: (error) => {
 *     toast.error(error.message)
 *   }
 * })
 *
 * // Con DTOs personalizados
 * interface UpdateStudentDTO {
 *   name?: string
 *   email?: string
 * }
 *
 * const { mutate } = useUpdate<Student, UpdateStudentDTO>(ApiStudentRepository)
 * mutate({ id: 1, data: { name: 'John' } })
 *
 * // Async/await
 * const { mutateAsync: updateStudent } = useUpdate(ApiStudentRepository)
 * try {
 *   const response = await updateStudent({
 *     id: 1,
 *     data: { name: 'Updated Name' }
 *   })
 *   console.log(response.data.data) // Student actualizado
 * } catch (error) {
 *   console.error(error)
 * }
 *
 * // Invalidar keys adicionales
 * const { mutate } = useUpdate(ApiStudentRepository, {
 *   additionalInvalidateKeys: [
 *     ['classes', 'index'], // También invalida la lista de classes
 *   ]
 * })
 * ```
 *
 * @template T - Tipo del recurso
 * @template UpdateDTO - Tipo para datos de actualización (por defecto Partial<T>)
 * @param repository - Repository que implementa el método update
 * @param options - Opciones adicionales
 * @returns Resultado de useMutation
 */
export function useUpdate<T, UpdateDTO = Partial<T>>(
  repository: Required<Pick<BaseRepository<T, never, UpdateDTO>, 'update' | 'queryKey'>>,
  options?: UseUpdateOptions<T, UpdateDTO>,
): UseMutationReturnType<
  AxiosResponse<ApiResponse<T>>,
  Error,
  UpdateVariables<UpdateDTO>,
  unknown
> {
  const {
    mutationOptions = {},
    prepare,
    onSuccess: userOnSuccess,
    onError: userOnError,
    onSettled: userOnSettled,
    invalidateOnSuccess = true,
    additionalInvalidateKeys = [],
    errorHandler,
  } = options || {}

  const queryClient = useQueryClient()
  const baseKey = repository.queryKey()

  return useMutation<AxiosResponse<ApiResponse<T>>, Error, UpdateVariables<UpdateDTO>>({
    // Merge con opciones del usuario primero
    ...mutationOptions,

    // Mutation function
    mutationFn: async ({ id, data }: UpdateVariables<UpdateDTO>) => {
      // Aplicar transformación si existe
      const preparedData = prepare ? prepare(data) : data
      const response = await repository.update(id, preparedData)
      return response
    },

    // Invalidación automática del cache
    onSuccess: (data, variables, context) => {
      if (invalidateOnSuccess) {
        // Invalidar lista (index)
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'index'] })

        // Invalidar all
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'all'] })

        // Invalidar el recurso específico (show)
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'show', variables.id] })

        // Invalidar keys adicionales
        additionalInvalidateKeys.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: key })
        })
      }

      // Llamar al onSuccess del usuario si existe
      userOnSuccess?.(data, variables, context)
    },

    // Callback de error
    onError: (error, variables, context) => {
      // Manejo automático de errores si está habilitado
      if (errorHandler) {
        const handlerOptions = typeof errorHandler === 'boolean' ? undefined : errorHandler
        handleApiError(error, { origin: 'update', ...handlerOptions })
      }

      // Llamar al onError del usuario si existe
      userOnError?.(error, variables, context)
    },

    // Callback settled
    onSettled: (data, error, variables, context) => {
      userOnSettled?.(data, error, variables, context)
    },
  })
}
