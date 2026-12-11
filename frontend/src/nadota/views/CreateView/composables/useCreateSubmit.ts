import { ref, type Ref, type MaybeRefOrGetter, toValue } from 'vue'
import { useQueryClient } from '@tanstack/vue-query'
import { useStore, type UseStoreOptions } from '@/modules/nadota/composables/crud/useStore'
import type { BaseRepository, ApiResponse } from '@/modules/nadota/interfaces'
import type { AxiosResponse } from 'axios'
import { useObjectToFormData } from '@/modules/nadota/composables/utilities/useObjectToFormData'

/**
 * Tipo del repository para CreateView
 * Solo requiere store y queryKey
 */
export type CreateRepository<T = unknown, CreateDTO = FormData> = Required<
  Pick<BaseRepository<T, CreateDTO>, 'store' | 'queryKey'>
>

/**
 * Opciones para useCreateSubmit
 */
export interface UseCreateSubmitOptions<T = unknown> {
  /**
   * Si convertir automáticamente los valores a FormData
   * Útil para formularios con archivos
   * @default true
   */
  useFormData?: boolean

  /**
   * Función para transformar valores antes de enviar
   */
  transform?: (values: Record<string, unknown>) => Record<string, unknown>

  /**
   * Callback cuando el submit es exitoso
   */
  onSuccess?: (response: AxiosResponse<ApiResponse<T>>) => void

  /**
   * Callback cuando el submit falla
   */
  onError?: (error: Error) => void

  /**
   * Callback que se ejecuta siempre (éxito o error)
   */
  onSettled?: () => void

  /**
   * Si invalida las queries después de crear
   * @default true
   */
  invalidateOnSuccess?: boolean

  /**
   * Query keys adicionales para invalidar
   */
  additionalInvalidateKeys?: Array<readonly unknown[]>

  /**
   * ID del recurso en modo edición.
   * Si se proporciona, al guardar con éxito se invalida también la query
   * del detalle (`[...queryKey, 'show', resourceId]`) para que la vista show
   * (que en resources es ruta padre del edit y nunca se desmonta) muestre
   * los datos actualizados al regresar y no la versión anterior.
   */
  resourceId?: MaybeRefOrGetter<string | number | undefined>

  /**
   * Opciones para el manejo de errores
   */
  errorHandler?: UseStoreOptions<T, FormData>['errorHandler']
}

/**
 * Resultado de useCreateSubmit
 */
export interface UseCreateSubmitResult<T = unknown> {
  /**
   * Handler para el submit del formulario
   */
  handleSubmit: (values: Record<string, unknown>) => Promise<void>

  /**
   * Si está enviando el formulario
   */
  isSubmitting: Ref<boolean>

  /**
   * Si el submit fue exitoso
   */
  isSuccess: Ref<boolean>

  /**
   * Error del último submit
   */
  submitError: Ref<Error | null>

  /**
   * Errores de validación del servidor
   * Mapeados por nombre de campo
   */
  serverErrors: Ref<Record<string, string>>

  /**
   * Resetear el estado
   */
  reset: () => void

  /**
   * Datos de la última respuesta exitosa
   */
  data: Ref<T | null>
}

/**
 * Composable para manejar el submit de CreateView con repository
 *
 * Integra el patrón repository con el formulario de creación.
 * Similar a cómo IndexView usa repository.index, CreateView usa repository.store.
 *
 * @example
 * ```ts
 * // En CreateView o componente que lo use
 * const { handleSubmit, isSubmitting, serverErrors } = useCreateSubmit(repository, {
 *   onSuccess: (response) => {
 *     toast.success('Created!')
 *     router.push(`/resource/${response.data.data.id}`)
 *   }
 * })
 *
 * // Pasar handleSubmit al formulario
 * const onSubmit = async (values) => {
 *   await handleSubmit(values)
 * }
 * ```
 */
export function useCreateSubmit<T = unknown>(
  repository: MaybeRefOrGetter<CreateRepository<T, FormData> | undefined>,
  options: UseCreateSubmitOptions<T> = {}
): UseCreateSubmitResult<T> {
  const {
    useFormData = true,
    transform,
    onSuccess: userOnSuccess,
    onError: userOnError,
    onSettled: userOnSettled,
    invalidateOnSuccess = true,
    additionalInvalidateKeys = [],
    resourceId,
    errorHandler,
  } = options

  const queryClient = useQueryClient()

  // Estado local
  const isSubmitting = ref(false)
  const isSuccess = ref(false)
  const submitError = ref<Error | null>(null)
  const serverErrors = ref<Record<string, string>>({})
  const data = ref<T | null>(null) as Ref<T | null>

  /**
   * Parsea errores de validación del servidor
   */
  function parseServerErrors(error: Error): Record<string, string> {
    const err = error as { response?: { data?: { errors?: Record<string, string[]> } } }
    const errors: Record<string, string> = {}

    if (err.response?.data?.errors) {
      for (const [key, messages] of Object.entries(err.response.data.errors)) {
        errors[key] = Array.isArray(messages) ? messages.join(' ') : String(messages)
      }
    }

    return errors
  }

  /**
   * Handler de submit
   */
  async function handleSubmit(values: Record<string, unknown>): Promise<void> {
    const repo = toValue(repository)

    if (!repo) {
      console.warn('useCreateSubmit: No repository provided')
      return
    }

    // Reset estado
    isSubmitting.value = true
    isSuccess.value = false
    submitError.value = null
    serverErrors.value = {}

    try {
      // Transformar valores si es necesario
      const processedValues = transform ? transform(values) : values

      // Convertir a FormData si es necesario
      let payload: FormData
      if (useFormData) {
        payload = useObjectToFormData(processedValues)
      } else {
        // Si no queremos FormData, crear uno y añadir como JSON
        payload = new FormData()
        payload.append('data', JSON.stringify(processedValues))
      }

      // Crear mutation inline (no podemos usar useStore fuera de setup)
      const response = await repo.store(payload)

      // Éxito
      isSuccess.value = true
      data.value = response.data.data

      // Invalidar queries del index para que al volver se recargue la lista
      if (invalidateOnSuccess) {
        const baseKey = repo.queryKey()
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'index'] })
        queryClient.invalidateQueries({ queryKey: [...baseKey, 'all'] })

        // En modo edición, invalidar también el detalle (show) del recurso.
        // El show suele seguir montado (es ruta padre del edit), así que sin
        // esto mostraría datos viejos al regresar.
        const id = toValue(resourceId)
        if (id !== undefined && id !== null && id !== '') {
          queryClient.invalidateQueries({ queryKey: [...baseKey, 'show', id] })
        }

        additionalInvalidateKeys.forEach((key) => {
          queryClient.invalidateQueries({ queryKey: key })
        })
      }

      // Callback de éxito
      userOnSuccess?.(response)
    } catch (error) {
      // Error
      const err = error as Error
      submitError.value = err
      serverErrors.value = parseServerErrors(err)

      // Callback de error
      userOnError?.(err)

      // Re-throw para que el componente pueda manejarlo si quiere
      throw error
    } finally {
      isSubmitting.value = false
      userOnSettled?.()
    }
  }

  /**
   * Reset del estado
   */
  function reset(): void {
    isSubmitting.value = false
    isSuccess.value = false
    submitError.value = null
    serverErrors.value = {}
    data.value = null
  }

  return {
    handleSubmit,
    isSubmitting,
    isSuccess,
    submitError,
    serverErrors,
    reset,
    data,
  }
}
