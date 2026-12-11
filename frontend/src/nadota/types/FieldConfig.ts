import type { FieldType, FieldMode } from './FieldType'
import type { FieldDependencies } from './FieldDependencies'
import type { AnyCreateContext, AttachmentConfig, RelationUrls } from './RelationTypes'

/**
 * Valor de un campo - puede ser cualquier tipo primitivo o complejo
 */
export type FieldValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Record<string, any>
  | Array<any>

/**
 * Opciones para campos de selección
 */
export interface FieldOption {
  /**
   * Valor de la opción
   */
  value: any

  /**
   * Etiqueta visible
   */
  label: string

  /**
   * Descripción opcional
   */
  description?: string

  /**
   * Ícono opcional
   */
  icon?: string

  /**
   * Color del punto de la opción (Select con `->colors()`)
   */
  color?: string

  /**
   * Si la opción está deshabilitada
   */
  disabled?: boolean

  /**
   * Metadata adicional
   */
  meta?: Record<string, any>
}

/**
 * Configuración de relación (belongsTo, hasMany, morphTo)
 */
export interface RelationConfig {
  /**
   * Nombre del recurso relacionado
   */
  resource: string

  /**
   * Campo clave de la relación
   */
  keyAttribute: string

  /**
   * Campo label de la relación
   */
  labelAttribute: string

  /**
   * URL para cargar opciones (para selects dinámicos)
   */
  optionsUrl?: string

  /**
   * Parámetros adicionales para la query
   */
  queryParams?: Record<string, any>

  /**
   * Si permite búsqueda
   */
  searchable?: boolean

  /**
   * Si permite múltiple selección
   */
  multiple?: boolean

  /**
   * Contexto para crear items relacionados
   * Incluye prefill, lock, returnUrl, etc.
   */
  createContext?: AnyCreateContext

  /**
   * Configuración de attachment para relaciones
   */
  attachment?: AttachmentConfig

  /**
   * URLs de operaciones de relación
   */
  urls?: RelationUrls

  /**
   * Si puede crear nuevos items relacionados
   */
  canCreate?: boolean
}

/**
 * Configuración de morph relation
 */
export interface MorphConfig extends RelationConfig {
  /**
   * Atributo que guarda el tipo de la relación
   */
  typeAttribute: string

  /**
   * Atributo que guarda el ID de la relación
   */
  idAttribute: string

  /**
   * Tipos permitidos para el morph
   */
  types: Array<{
    type: string
    value?: string
    label: string
    resource: string
    optionsUrl?: string
  }>
}

/**
 * Configuración de archivo/imagen
 */
export interface FileConfig {
  /**
   * Si acepta múltiples archivos
   */
  multiple?: boolean

  /**
   * Tipos de archivo aceptados
   */
  accept?: string[]

  /**
   * Tamaño máximo en bytes
   */
  maxSize?: number

  /**
   * Si muestra preview
   */
  showPreview?: boolean

  /**
   * Tamaño del preview
   */
  previewSize?: 'sm' | 'md' | 'lg'

  /**
   * Si es imagen, permite crop
   */
  crop?: boolean

  /**
   * Dimensiones recomendadas
   */
  dimensions?: {
    width: number
    height: number
  }
}

/**
 * Configuración de alerta para un campo
 */
export interface FieldAlert {
  /**
   * Texto de la alerta (puede ser una key de traducción)
   */
  text: string

  /**
   * Tipo de alerta
   */
  type: 'info' | 'warning' | 'error' | 'success'
}

/**
 * Reglas de validación
 */
export interface ValidationRule {
  /**
   * Tipo de regla (required, email, min, max, etc.)
   */
  type: string

  /**
   * Valor de la regla (para min, max, etc.)
   */
  value?: any

  /**
   * Mensaje de error personalizado
   */
  message?: string
}

/**
 * Configuración base de un campo
 */
export interface FieldConfig {
  /**
   * Identificador único del campo
   */
  id: string

  /**
   * Clave del atributo (nombre del campo en el modelo)
   */
  key: string

  /**
   * Nombre visible del campo
   */
  label: string

  /**
   * Tipo del campo
   */
  type: FieldType

  /**
   * Valor del campo
   */
  value?: FieldValue

  /**
   * Placeholder
   */
  placeholder?: string

  /**
   * Texto de ayuda
   */
  helpText?: string

  /**
   * Alerta del campo (info, warning, error, success)
   */
  alert?: FieldAlert

  /**
   * Si es requerido
   */
  required?: boolean

  /**
   * Si está deshabilitado
   */
  disabled?: boolean

  /**
   * Si es de solo lectura
   */
  readonly?: boolean

  /**
   * Visibilidad en diferentes modos
   */
  visibility?: {
    index?: boolean
    show?: boolean
    form?: boolean
    filter?: boolean
    create?: boolean
    edit?: boolean
  }

  /**
   * Si es ordenable (para tablas)
   */
  sortable?: boolean

  /**
   * Si es buscable
   */
  searchable?: boolean

  /**
   * Si es filtrable
   */
  filterable?: boolean

  /**
   * Opciones para campos de selección
   */
  options?: FieldOption[]

  /**
   * Configuración de relación
   */
  relation?: RelationConfig | MorphConfig

  /**
   * Configuración de archivo
   */
  file?: FileConfig

  /**
   * Reglas de validación
   */
  validationRules?: ValidationRule[]

  /**
   * Props adicionales específicos del componente
   */
  componentProps?: Record<string, any>

  /**
   * Clase CSS adicional
   */
  className?: string

  /**
   * Ancho en grid (para layouts)
   */
  width?: string | number

  /**
   * Orden en el que se muestra
   */
  order?: number

  /**
   * Metadata adicional
   */
  meta?: Record<string, any>

  /**
   * Ruta del componente personalizado (para type=customComponent)
   * Ej: '/src/modules/accessesqr/views/DetailAccess.vue'
   */
  component?: string

  /**
   * Campos pivot para relaciones belongsToMany
   * Vienen directamente del campo de la API
   */
  pivotFields?: Array<{
    label: string
    attribute: string
    key: string
    type: string
    component: string
    props?: Record<string, unknown>
  }>

  /**
   * Configuración de dependencias con otros campos
   * Define visibilidad, disabled, required dinámicos y opciones en cascada
   */
  dependencies?: FieldDependencies

  /**
   * URL para cargar opciones dinámicas
   */
  optionsUrl?: string
}

/**
 * Configuración de campo con modo específico
 * Usado internamente por useFieldLoader
 */
export interface FieldConfigWithMode extends FieldConfig {
  /**
   * Modo de renderizado actual
   */
  mode: FieldMode
}
