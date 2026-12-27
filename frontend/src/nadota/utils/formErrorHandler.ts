import { nextTick } from 'vue'
import { toast } from 'vue-sonner'
import { nadotaI18n } from '@/modules/nadota/runtime'
import type { AxiosResponse } from 'axios'
import type { ValidationErrors } from './errorHandler'
import type { ApiResponse } from '../interfaces'
import { noticeOptions } from './noticeOptions'

const t = (key: string) => nadotaI18n().global.t(key)

/**
 * Interfaz mínima requerida del formulario de vee-validate
 */
export interface VeeValidateForm {
  setErrors: (errors: Record<string, string>) => void
}

/**
 * Crea un handler de errores de validación para formularios de vee-validate
 *
 * Este helper automatiza el proceso de establecer errores de validación del servidor
 * en un formulario de vee-validate, marcando los campos como touched para que
 * los errores se muestren inmediatamente.
 *
 * @example
 * ```ts
 * const form = useForm({
 *   validationSchema: mySchema,
 * })
 *
 * const { mutate } = useStore(ApiUserRepository, {
 *   errorHandler: {
 *     onValidationError: createFormValidationHandler(form)
 *   }
 * })
 * ```
 *
 * @example
 * ```ts
 * // Con desestructuración
 * const { setErrors } = useForm({
 *   validationSchema: mySchema,
 * })
 *
 * const { mutate } = useUpdate(ApiProfileRepository, {
 *   errorHandler: {
 *     onValidationError: createFormValidationHandler({ setErrors })
 *   }
 * })
 * ```
 *
 * @param form - Objeto con el método setErrors de vee-validate
 * @returns Handler para errores de validación compatible con errorHandler options
 */
export function createFormValidationHandler(form: VeeValidateForm) {
  return async (message: string, validationErrors: ValidationErrors) => {
    // Convertir errores de Laravel (string[]) al formato de vee-validate (string)
    const formErrors: Record<string, string> = {}
    Object.entries(validationErrors).forEach(([field, messages]) => {
      formErrors[field] = messages[0]
    })

    // Esperar al siguiente tick para asegurar que el DOM está listo
    await nextTick()

    // Establecer todos los errores en el formulario
    // setErrors automáticamente marca los campos como touched
    form.setErrors(formErrors)
  }
}

/**
 * Crea un handler de éxito por defecto que muestra un toast con el mensaje del servidor
 *
 * @example
 * ```ts
 * const { mutate } = useStore(ApiUserRepository, {
 *   onSuccess: createSuccessHandler()
 * })
 * ```
 *
 * @example
 * ```ts
 * // Con mensaje personalizado
 * const { mutate } = useUpdate(ApiProfileRepository, {
 *   onSuccess: createSuccessHandler('Perfil actualizado correctamente')
 * })
 * ```
 *
 * @example
 * ```ts
 * // Con callback adicional
 * const { mutate } = useStore(ApiUserRepository, {
 *   onSuccess: createSuccessHandler('Usuario creado', (data) => {
 *     console.log('Usuario creado:', data.data.data)
 *   })
 * })
 * ```
 *
 * @param defaultMessage - Mensaje por defecto si el servidor no envía uno
 * @param callback - Función adicional a ejecutar después de mostrar el toast
 * @returns Handler para onSuccess compatible con mutation options
 */
export function createSuccessHandler<T>(
  defaultMessage?: string,
  callback?: (data: AxiosResponse<ApiResponse<T>>) => void,
) {
  return (data: AxiosResponse<ApiResponse<T>>) => {
    // Usar el mensaje del servidor si existe, sino usar el mensaje por defecto
    const message = data.data.message || defaultMessage || t('nadota.successOperation')

    // Mostrar toast de éxito
    toast.success(message, noticeOptions(message))

    // Ejecutar callback adicional si existe
    callback?.(data)
  }
}
