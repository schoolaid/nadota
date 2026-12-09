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
 * Opciones para el composable useStore
 */
export interface UseStoreOptions<T, CreateDTO = Partial<T>> {
  /**
   * Opciones adicionales de TanStack Mutation (sin onSuccess, onError, onSettled)
   */
  mutationOptions?: Omit<
    UseMutationOptions<AxiosResponse<ApiResponse<T>>, Error, CreateDTO, unknown>,
    'mutationFn' | 'onSuccess' | 'onError' | 'onSettled'
  >

  /**
   * Función para transformar/preparar los datos antes de enviarlos al servidor
   * Se ejecuta antes de llamar a repository.store()
   *
   * @example
   * ```ts
   * const { mutate } = useStore(ApiUserRepository, {
   *   prepare: (data) => ({
   *     ...data,
   *     // Agregar timestamp de creación
   *     createdAt: new Date().toISOString()
   *   })
   * })
   * ```
   */
  prepare?: (data: CreateDTO) => CreateDTO

  /**
   * Callback cuando la creación es exitosa
   */
  onSuccess?: (data: AxiosResponse<ApiResponse<T>>, variables: CreateDTO, context: unknown) => void

  /**
   * Callback cuando la creación falla
   */
  onError?: (error: Error, variables: CreateDTO, context: unknown) => void

  /**
   * Callback que se ejecuta siempre (éxito o error)
   */
  onSettled?: (
    data: AxiosResponse<ApiResponse<T>> | undefined,
    error: Error | null,
    variables: CreateDTO,
    context: unknown,
  ) => void

  /**
   * Si es true, invalida automáticamente las queries relacionadas después de crear
   * @default true
   */
  invalidateOnSuccess?: boolean

  /**
   * Query keys adicionales para invalidar después de crear
   * Por defecto invalida: [repository.queryKey(), 'index'] y [repository.queryKey(), 'all']
   */
  additionalInvalidateKeys?: Array<readonly unknown[]>

  /**
   * Opciones para el manejo automático de errores
   * Si se proporciona, se ejecutará handleApiError automáticamente en onError
   */
  errorHandler?: ErrorHandlerOptions | boolean
}

/**
 * Composable para crear recursos (store)
 * Wrapper de TanStack Mutation para operaciones POST /resources
 *
 * Características:
 * - Type-safe: garantiza que el repository tenga el método store
 * - Invalidación automática: actualiza el cache después de crear
 * - Callbacks: onSuccess, onError, onSettled
 * - Flexible: permite sobrescribir opciones de mutation
 *
 * @example
 * ```ts
 * // Básico
 * const { mutate: createStudent, isPending } = useStore(ApiStudentRepository)
 *
 * const handleSubmit = () => {
 *   createStudent({ name: 'John Doe', email: 'john@example.com' })
 * }
 *
 * // Con callbacks
 * const { mutateAsync: createStudent } = useStore(ApiStudentRepository, {
 *   onSuccess: (response) => {
 *     toast.success('Student created!')
 *     router.push(`/students/${response.data.data.id}`)
 *   },
 *   onError: (error) => {
 *     toast.error(error.message)
 *   }
 * })
 *
 * // Con DTOs personalizados
 * interface CreateStudentDTO {
 *   name: string
 *   email: string
 *   grade_id: number
 * }
 *
 * const { mutate } = useStore<Student, CreateStudentDTO>(ApiStudentRepository)
 * mutate({ name: 'John', email: 'john@example.com', grade_id: 10 })
 *
 * // Async/await
 * const { mutateAsync: createStudent } = useStore(ApiStudentRepository)
 * try {
 *   const response = await createStudent({ name: 'John' })
 *   console.log(response.data.data) // Student creado
 * } catch (error) {
 *   console.error(error)
 * }
 *
 * // Sin invalidación automática
 * const { mutate } = useStore(ApiStudentRepository, {
 *   invalidateOnSuccess: false
 * })
 * ```
 *
 * @template T - Tipo del recurso
 * @template CreateDTO - Tipo para datos de creación (por defecto Partial<T>)
 * @param repository - Repository que implementa el método store
 * @param options - Opciones adicionales
 * @returns Resultado de useMutation
 */
export function useStore<T, CreateDTO = Partial<T>>(
  repository: Required<Pick<BaseRepository<T, CreateDTO>, 'store' | 'queryKey'>>,
  options?: UseStoreOptions<T, CreateDTO>,
): UseMutationReturnType<AxiosResponse<ApiResponse<T>>, Error, CreateDTO, unknown> {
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

  return useMutation<AxiosResponse<ApiResponse<T>>, Error, CreateDTO>({
    // Merge con opciones del usuario primero
    ...mutationOptions,

    // Mutation function
    mutationFn: async (data: CreateDTO) => {
      // Aplicar transformación si existe
      const preparedData = prepare ? prepare(data) : data
      const response = await repository.store(preparedData)
      return response
    },

    // Invalidación automática del cache
    onSuccess: (data, variables, context) => {
      if (invalidateOnSuccess) {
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
      userOnSuccess?.(data, variables, context)
    },

    // Callback de error
    onError: (error, variables, context) => {
      // Manejo automático de errores si está habilitado
      if (errorHandler) {
        const handlerOptions = typeof errorHandler === 'boolean' ? undefined : errorHandler
        handleApiError(error, { origin: 'create', ...handlerOptions })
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
