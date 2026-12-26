import { ref, computed } from 'vue'
import { toast } from 'vue-sonner'
import { noticeOptions } from '@/modules/nadota/utils/noticeOptions'
import {
  handleApiError,
  type ValidationErrors,
  type ErrorHandlerOptions,
} from '@/modules/nadota/utils/errorHandler'

/**
 * Opciones para useValidationErrors
 */
export interface UseValidationErrorsOptions {
  /**
   * Si mostrar toast con el mensaje de error principal
   * @default true
   */
  showToast?: boolean

  /**
   * Handlers adicionales para otros tipos de errores
   */
  onServerError?: ErrorHandlerOptions['onServerError']
  onClientError?: ErrorHandlerOptions['onClientError']
  onNetworkError?: ErrorHandlerOptions['onNetworkError']
}

/**
 * Composable para manejar errores de validación de API (422)
 *
 * Proporciona un estado reactivo de errores que se puede bindear al template
 * y se integra con el sistema de handleApiError existente.
 *
 * @example
 * ```ts
 * // En un componente con dialog
 * const { errors, errorHandler, clearErrors, getError, hasError } = useValidationErrors()
 *
 * const { mutate, isPending } = useFormTargetsAssign(formId, {
 *   onSuccess: () => {
 *     clearErrors()
 *     closeDialog()
 *   },
 *   onError: errorHandler,
 * })
 *
 * // En el template
 * <Input :class="{ 'border-destructive': hasError('email') }" />
 * <p v-if="hasError('email')" class="text-destructive">{{ getError('email') }}</p>
 * ```
 *
 * @example
 * ```ts
 * // Sin toast automático
 * const { errors, errorHandler } = useValidationErrors({ showToast: false })
 * ```
 *
 * @example
 * ```ts
 * // Con handlers adicionales
 * const { errorHandler } = useValidationErrors({
 *   onServerError: () => {
 *     toast.error('Error del servidor, intenta más tarde')
 *   }
 * })
 * ```
 */
export function useValidationErrors(options: UseValidationErrorsOptions = {}) {
  const { showToast = true, onServerError, onClientError, onNetworkError } = options

  /**
   * Estado reactivo de errores de validación
   * Formato: { field: ['error1', 'error2'] }
   */
  const errors = ref<ValidationErrors>({})

  /**
   * Si hay algún error de validación
   */
  const hasErrors = computed(() => Object.keys(errors.value).length > 0)

  /**
   * Lista de campos con errores
   */
  const errorFields = computed(() => Object.keys(errors.value))

  /**
   * Limpia todos los errores
   */
  function clearErrors() {
    errors.value = {}
  }

  /**
   * Limpia el error de un campo específico
   */
  function clearFieldError(field: string) {
    const { [field]: _, ...rest } = errors.value
    errors.value = rest
  }

  /**
   * Obtiene el primer mensaje de error de un campo
   * @returns El mensaje de error o null si no hay error
   */
  function getError(field: string): string | null {
    const fieldErrors = errors.value[field]
    return fieldErrors?.[0] ?? null
  }

  /**
   * Obtiene todos los mensajes de error de un campo
   * @returns Array de mensajes o array vacío
   */
  function getErrors(field: string): string[] {
    return errors.value[field] ?? []
  }

  /**
   * Verifica si un campo tiene error
   */
  function hasError(field: string): boolean {
    return !!errors.value[field]?.length
  }

  /**
   * Setea errores manualmente (útil para validación client-side)
   */
  function setErrors(newErrors: ValidationErrors) {
    errors.value = newErrors
  }

  /**
   * Setea el error de un campo específico
   */
  function setFieldError(field: string, message: string | string[]) {
    errors.value = {
      ...errors.value,
      [field]: Array.isArray(message) ? message : [message],
    }
  }

  /**
   * Handler de errores para usar en onError de mutations
   * Maneja automáticamente errores 422 y otros tipos de errores
   */
  function errorHandler(error: Error) {
    handleApiError(error, {
      onValidationError: (message, validationErrors) => {
        errors.value = validationErrors
        if (showToast) {
          toast.error(message, noticeOptions(message))
        }
      },
      onServerError,
      onClientError,
      onNetworkError,
    })
  }

  /**
   * Opciones de errorHandler para pasar directamente a useStore/useUpdate/etc
   * cuando se usa el parámetro `errorHandler` de esos composables
   */
  const errorHandlerOptions: ErrorHandlerOptions = {
    onValidationError: (message, validationErrors) => {
      errors.value = validationErrors
      if (showToast) {
        toast.error(message, noticeOptions(message))
      }
    },
    onServerError,
    onClientError,
    onNetworkError,
  }

  return {
    // Estado
    errors,
    hasErrors,
    errorFields,

    // Acciones
    clearErrors,
    clearFieldError,
    setErrors,
    setFieldError,

    // Getters
    getError,
    getErrors,
    hasError,

    // Handlers
    errorHandler,
    errorHandlerOptions,
  }
}

export type UseValidationErrorsReturn = ReturnType<typeof useValidationErrors>
