/**
 * Opción para selects, radios, checkbox_list
 */
export interface ResourceFilterOption {
  label: string
  value: unknown
  /** Color de un Status (`green`, `yellow`…), en el filtro de un field Status */
  color?: string
}

/**
 * Props para DynamicSelectFilter
 */
export interface DynamicSelectFilterProps {
  endpoint?: string
  valueField?: string
  labelField?: string
  multiple?: boolean
  searchable?: boolean
  applyToQuery?: boolean
  dependsOn?: string[]
  softDependsOn?: string[]
  filtersToSend?: string[]
  relation?: string
}

/**
 * Props para DateFilter y NumberFilter
 */
export interface RangeFilterProps {
  isRange?: boolean
}

/**
 * Props para BooleanFilter
 */
export interface BooleanFilterProps {
  trueValue?: unknown
  falseValue?: unknown
}

/**
 * Props para DateTimeFilter
 */
export interface DateTimeFilterProps {
  format?: string
  min?: string | null
  max?: string | null
  dateOnly?: boolean
  timeOnly?: boolean
  isRange?: boolean
}

/**
 * Props genéricas de filtro (pueden ser cualquiera de las anteriores)
 */
export type ResourceFilterProps =
  | DynamicSelectFilterProps
  | RangeFilterProps
  | BooleanFilterProps
  | DateTimeFilterProps
  | Record<string, unknown>
  | unknown[] // La API puede enviar array vacío []

/**
 * Claves de filtro para enviar al backend
 * Define las claves reales que se usan en los query params
 *
 * @example
 * ```json
 * // Para filtros simples:
 * { "value": "title" }
 *
 * // Para rangos (fechas, números):
 * { "from": "created_at_from", "to": "created_at_to" }
 * ```
 */
export interface ResourceFilterKeys {
  /** Clave para el valor (filtros simples) */
  value?: string
  /** Clave para el valor mínimo (rangos) */
  from?: string
  /** Clave para el valor máximo (rangos) */
  to?: string
}

/**
 * Filtro de recurso desde la API de Nadota
 *
 * Estructura que viene del endpoint GET /nadota-api/{resource}/resource/config
 *
 * @example
 * ```json
 * {
 *   "key": "first_name",
 *   "label": "fields.firstName",
 *   "component": "FilterText",
 *   "type": "text",
 *   "options": [],
 *   "value": "",
 *   "props": [],
 *   "isRange": false,
 *   "filterKeys": { "value": "first_name" }
 * }
 * ```
 */
export interface ResourceFilter {
  /** Clave única para identificar el filtro */
  key: string

  /** Label del filtro (key de i18n) */
  label: string

  /** Componente frontend a usar (FilterText, FilterSelect, etc.) */
  component: string

  /** Tipo de filtro (text, select, number, date, datetime, boolean, belongsTo, etc.) */
  type: string

  /** Opciones disponibles (para selects) */
  options: ResourceFilterOption[]

  /** Valor por defecto */
  value: string | number | boolean | null | ''

  /** Propiedades adicionales del filtro */
  props: ResourceFilterProps

  /** Indica si el filtro es de tipo rango (fechas, números) */
  isRange?: boolean

  /**
   * Claves de filtro para enviar al backend
   * Define las claves reales que se usan en los query params
   */
  filterKeys?: ResourceFilterKeys

  /** Endpoint para filtros dinámicos (legacy, ahora viene en props) */
  endpoint?: string
}
