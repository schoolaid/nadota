/**
 * Interface para la configuración de campos del endpoint /config
 *
 * Esta interface representa la configuración de campos que viene
 * del endpoint GET /nadota-api/{resource}/resource/config
 */

/**
 * Props para campos hasMany
 */
export interface HasManyFieldProps {
  limit?: number
  paginated?: boolean
  orderBy?: string | null
  orderDirection?: 'asc' | 'desc'
  relationType?: string
  resource?: string
  canCreate?: boolean
  attachment?: {
    enabled?: boolean
    searchFields?: string[]
    limit?: number | null
    showCountOnIndex?: boolean
    buttonLabel?: string | null
    displayFields?: string[]
  }
}

/**
 * Props para campos belongsTo
 */
export interface BelongsToFieldProps {
  resource?: string
  searchable?: boolean
  multiple?: boolean
}

/**
 * Props genéricas de campo
 */
export type ResourceFieldProps =
  | HasManyFieldProps
  | BelongsToFieldProps
  | Record<string, unknown>
  | unknown[] // La API puede enviar array vacío []

/**
 * Configuración de un campo del recurso
 */
export interface ResourceFieldConfig {
  /**
   * Clave única del campo (ej: "name", "user_id")
   */
  key: string

  /**
   * Etiqueta visible del campo (key de i18n)
   */
  label: string

  /**
   * Atributo del modelo al que mapea
   */
  attribute: string

  /**
   * Placeholder para inputs
   */
  placeholder?: string

  /**
   * Tipo del campo (text, belongsTo, hasMany, date, etc.)
   */
  type: string

  /**
   * Nombre del componente a renderizar
   */
  component: string

  /**
   * Si el campo es de solo lectura
   */
  readonly?: boolean

  /**
   * Si el campo está deshabilitado
   */
  disabled?: boolean

  /**
   * Si el campo es requerido
   */
  required?: boolean

  /**
   * Texto de ayuda para el campo
   */
  helpText?: string | null

  /**
   * Alerta del campo (info, warning, error, success)
   */
  alert?: {
    text: string
    type: 'info' | 'warning' | 'error' | 'success'
  } | null

  /**
   * Si el campo es ordenable en tablas
   */
  sortable?: boolean

  /**
   * Si el campo es buscable
   */
  searchable?: boolean

  /**
   * Si el campo es filtrable
   */
  filterable?: boolean

  /**
   * Visibilidad en vista index/tabla
   */
  showOnIndex?: boolean

  /**
   * Visibilidad en vista detalle/show
   */
  showOnDetail?: boolean

  /**
   * Visibilidad en formulario de creación
   */
  showOnCreation?: boolean

  /**
   * Visibilidad en formulario de edición
   */
  showOnUpdate?: boolean

  /**
   * Props adicionales del componente
   */
  props?: ResourceFieldProps

  /**
   * Reglas de validación
   */
  rules?: string[]

  /**
   * URL para cargar opciones dinámicamente (relaciones)
   */
  optionsUrl?: string | null

  /**
   * Opciones para campos de selección
   */
  options?: Array<{ value: unknown; label: string }>

  /**
   * Recurso relacionado (para belongsTo, hasMany) - puede estar en props
   */
  resource?: string

  /**
   * Atributo de la relación
   */
  relationAttribute?: string

  /**
   * Clave del atributo de la relación
   */
  relationAttributeKey?: string

  /**
   * Tipo de relación (belongsTo, hasMany, morphTo)
   */
  relationType?: string

  /**
   * Descripción del campo (alias de helpText para compatibilidad)
   */
  description?: string | null
}

/**
 * Respuesta del endpoint GET /nadota-api/{resource}/fields
 */
export interface ResourceFieldsResponse {
  data: ResourceFieldConfig[]
}
