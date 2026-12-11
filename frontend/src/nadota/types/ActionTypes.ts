import type { FieldType } from './FieldType'

/**
 * Tipos de respuesta posibles al ejecutar una acción
 */
export type ActionResponseType = 'message' | 'danger' | 'redirect' | 'download' | 'openInNewTab'

/**
 * Respuesta de la API al ejecutar una acción
 */
export interface ActionResponse {
  /**
   * Tipo de respuesta
   */
  type: ActionResponseType

  /**
   * Mensaje para mostrar (usado en type: message, danger)
   */
  message?: string

  /**
   * URL para redirección o descarga
   */
  url?: string

  /**
   * Nombre del archivo para descargas
   */
  filename?: string

  /**
   * Si debe abrir en nueva pestaña
   */
  openInNewTab?: boolean
}

/**
 * Campo de formulario para una acción de la API
 */
export interface ApiActionField {
  /**
   * Etiqueta del campo
   */
  label: string

  /**
   * Atributo/key del campo (usado para v-model)
   */
  attribute: string

  /**
   * Tipo del campo (compatible con FieldType)
   */
  type: FieldType | string

  /**
   * Reglas de validación
   */
  rules?: string[]

  /**
   * Opciones para campos de selección
   */
  options?: Array<{
    label: string
    value: unknown
  }>

  /**
   * Placeholder del campo
   */
  placeholder?: string

  /**
   * Texto de ayuda
   */
  helpText?: string

  /**
   * Valor por defecto
   */
  default?: unknown

  /**
   * Si el campo es requerido
   */
  required?: boolean

  /**
   * Props adicionales específicas del tipo de campo
   */
  props?: Record<string, unknown>
}

/**
 * Definición de una acción de la API
 */
export interface ApiAction {
  /**
   * Clave única de la acción
   */
  key: string

  /**
   * Nombre visible de la acción
   */
  name: string

  /**
   * Campos del formulario de la acción
   */
  fields: ApiActionField[]

  /**
   * Si mostrar en la vista index (lista)
   */
  showOnIndex: boolean

  /**
   * Si mostrar en la vista detail (show)
   */
  showOnDetail: boolean

  /**
   * Si es una acción destructiva (se muestra en rojo)
   */
  destructive: boolean

  /**
   * Si puede ejecutarse sin seleccionar recursos
   */
  standalone: boolean

  /**
   * Texto de confirmación (null si no requiere confirmación)
   */
  confirmText: string | null

  /**
   * Texto del botón de confirmar
   */
  confirmButtonText: string

  /**
   * Texto del botón de cancelar
   */
  cancelButtonText: string

  /**
   * Icono de la acción (opcional)
   */
  icon?: string

  /**
   * Ruta del componente personalizado para el contenido del dialog
   * Si se especifica, se carga dinámicamente en lugar del formulario de fields
   * @example "/src/modules/notes/components/NoteForward"
   */
  component?: string | null
  /**
   * Solo por fila, nunca sobre una selección (p. ej. una acción con vista previa por registro). El
   * servidor rechaza la selección igual; esto la deja fuera de la barra de acciones masivas.
   */
  singleOnly?: boolean
}

/**
 * Contexto en el que se solicitan las acciones
 */
export type ActionContext = 'index' | 'detail'

/**
 * Respuesta del endpoint GET /actions
 */
export interface ActionsResponse {
  actions: ApiAction[]
}

/**
 * Payload para ejecutar una acción
 */
export interface ExecuteActionPayload {
  /**
   * IDs de los recursos sobre los que ejecutar la acción
   */
  resources: (string | number)[]

  /**
   * Datos adicionales del formulario de la acción
   */
  [key: string]: unknown
}

/**
 * Estado de una acción en ejecución
 */
export interface ActionExecutionState {
  /**
   * Si hay una acción ejecutándose
   */
  isExecuting: boolean

  /**
   * Key de la acción que se está ejecutando
   */
  executingActionKey: string | null

  /**
   * Error si la ejecución falló
   */
  error: Error | null
}
