import type { FieldConfig } from './FieldConfig'
import type { Component } from 'vue'

/**
 * Configuración de un campo para el formulario de creación
 * Extiende FieldConfig con propiedades específicas del form
 */
export interface FormFieldConfig extends FieldConfig {
  /**
   * Ícono junto a la etiqueta (componente o nombre registrado)
   */
  icon?: Component | string

  /**
   * Ancho del campo en el grid (1-12 o clases CSS)
   * @default 12 (full width)
   */
  colSpan?: number | string

  /**
   * Sección/grupo al que pertenece el campo
   */
  section?: string

  /**
   * Orden dentro de la sección
   */
  order?: number

  /**
   * Si el campo debe ocultarse condicionalmente
   * Puede ser una función que recibe los valores actuales del form
   */
  hidden?: boolean | ((values: Record<string, unknown>) => boolean)

  /**
   * Si el campo debe deshabilitarse condicionalmente
   * Puede ser una función que recibe los valores actuales del form
   */
  disabledWhen?: (values: Record<string, unknown>) => boolean

  /**
   * Dependencias de otros campos (para reactividad)
   * Cuando cambian estos campos, se re-evalúa el campo actual
   */
  dependsOn?: string[]

  /**
   * Transformación del valor antes de enviar al servidor
   */
  transform?: (value: unknown) => unknown

  /**
   * Valor por defecto para el campo
   */
  defaultValue?: unknown
}

/**
 * Configuración de una sección del formulario
 */
export interface FormSectionConfig {
  /**
   * Identificador único de la sección
   */
  id: string

  /**
   * Título de la sección
   */
  title?: string

  /**
   * Descripción de la sección
   */
  description?: string

  /**
   * Si la sección es colapsable
   */
  collapsible?: boolean

  /**
   * Si la sección está colapsada por defecto
   */
  defaultCollapsed?: boolean

  /**
   * Clase CSS adicional
   */
  className?: string

  /**
   * Número de columnas en el grid
   * @default 1
   */
  columns?: 1 | 2 | 3 | 4
}

/**
 * Configuración del footer del formulario
 */
export interface FormFooterConfig {
  /**
   * Texto del botón submit
   * @default 'Crear'
   */
  submitText?: string

  /**
   * Texto del botón cancelar
   * @default 'Cancelar'
   */
  cancelText?: string

  /**
   * Si se muestra el botón cancelar
   * @default true
   */
  showCancel?: boolean

  /**
   * Si se muestra el botón reset
   * @default false
   */
  showReset?: boolean

  /**
   * Texto del botón reset
   * @default 'Limpiar'
   */
  resetText?: string

  /**
   * Alineación de los botones
   * @default 'right'
   */
  align?: 'left' | 'center' | 'right'

  /**
   * Si el footer es sticky
   * @default false
   */
  sticky?: boolean
}

/**
 * Configuración completa para CreateView
 *
 * @example
 * ```ts
 * const config: CreateViewConfig = {
 *   fields: [...],
 *   sections: [
 *     { id: 'basic', title: 'Información Básica' },
 *     { id: 'contact', title: 'Contacto' }
 *   ],
 *   footer: {
 *     submitText: 'Guardar',
 *     showCancel: true
 *   },
 *   onSubmit: async (values) => {
 *     await api.post('/resource', values)
 *   }
 * }
 * ```
 */
export interface CreateViewConfig {
  /**
   * Campos del formulario
   */
  fields: FormFieldConfig[]

  /**
   * Secciones del formulario (opcional)
   * Si no se definen, todos los campos van en una sola sección
   */
  sections?: FormSectionConfig[]

  /**
   * Configuración del footer
   */
  footer?: FormFooterConfig

  /**
   * Handler cuando se hace submit
   * Recibe los valores transformados del formulario
   */
  onSubmit?: (values: Record<string, unknown>) => void | Promise<void>

  /**
   * Handler cuando se cancela
   */
  onCancel?: () => void

  /**
   * Handler después de un submit exitoso
   */
  onSuccess?: (response?: unknown) => void

  /**
   * Handler cuando hay un error en el submit
   */
  onError?: (error: unknown) => void

  /**
   * Si se muestra el loader durante el submit
   * @default true
   */
  showLoader?: boolean

  /**
   * Componente personalizado para el loader
   */
  loaderComponent?: Component

  /**
   * Clase CSS adicional para el formulario
   */
  className?: string

  /**
   * Número de columnas del grid principal
   * @default 1
   */
  columns?: 1 | 2 | 3 | 4

  /**
   * Modo del formulario
   * @default 'create'
   */
  mode?: 'create' | 'edit'

  /**
   * Si se debe validar al cambiar cada campo
   * @default true
   */
  validateOnChange?: boolean

  /**
   * Si se debe validar al hacer blur en cada campo
   * @default true
   */
  validateOnBlur?: boolean

  /**
   * Debounce para validación en ms
   * @default 300
   */
  validationDebounce?: number
}

/**
 * Estado del formulario
 */
export interface FormState {
  /**
   * Valores actuales del formulario
   */
  values: Record<string, unknown>

  /**
   * Errores de validación por campo
   */
  errors: Record<string, string | undefined>

  /**
   * Campos que han sido tocados (focus + blur)
   */
  touched: Record<string, boolean>

  /**
   * Si el formulario ha sido modificado
   */
  isDirty: boolean

  /**
   * Si el formulario es válido
   */
  isValid: boolean

  /**
   * Si el formulario está enviándose
   */
  isSubmitting: boolean
}
