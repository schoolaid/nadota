import type { Component } from 'vue'
import type { DateValue } from '@internationalized/date'

/**
 * Tipos de campos de filtro disponibles
 */
export type FilterFieldType =
  | 'text'           // Input de texto
  | 'number'         // Input numérico
  | 'numberRange'    // Rango numérico (min-max)
  | 'date'           // Selector de fecha única
  | 'dateRange'      // Selector de rango de fechas
  | 'datetime'       // Selector de fecha y hora
  | 'quickDate'      // Presets de fechas rápidas (Hoy, Esta semana, etc.)
  | 'year'           // Selector de año
  | 'month'          // Selector de mes
  | 'time'           // Una hora (HH:mm)
  | 'timeRange'      // Rango de horas
  | 'weekDay'        // Selector de días de la semana
  | 'select'         // Select simple
  | 'selectAsync'    // Select con carga asíncrona
  | 'selectMultiple' // Select múltiple
  | 'selectAsyncMultiple' // Select múltiple con carga asíncrona
  | 'morphToSelectAsync'  // Select asíncrono para MorphTo con placeholder en endpoint
  | 'selectMeilisearch'   // Select con búsqueda en Meilisearch
  | 'status'         // Select de estados con badges de colores
  | 'toggle'         // Toggle group
  | 'tags'           // Tags input
  | 'checkbox'       // Checkbox simple
  | 'boolean'        // Filtro booleano visual (switch/segmented)
  | 'radio'          // Radio buttons group
  | 'custom'         // Campo personalizado

/**
 * Modo de aplicación de filtros
 */
export type ApplyMode = 'auto' | 'manual'

/**
 * Ubicación del filtro
 */
export type FilterLocation = 'quick' | 'advanced'

/**
 * Formato de salida para fechas
 */
export type DateOutputFormat =
  | 'object'        // DateValue object (default)
  | 'iso'           // ISO 8601: "2020-10-20"
  | 'YYYY-MM-DD'    // Alias para ISO
  | 'datetime-local' // "2020-10-20T14:30"

/**
 * Operadores de condición para visibilidad
 */
export type VisibilityConditionOperator =
  | 'equals'        // El valor debe ser igual
  | 'notEquals'     // El valor debe ser diferente
  | 'in'            // El valor debe estar en el array
  | 'notIn'         // El valor no debe estar en el array
  | 'truthy'        // El valor debe ser truthy (para checkboxes, toggles, etc)
  | 'falsy'         // El valor debe ser falsy
  | 'isEmpty'       // El valor debe estar vacío (null, undefined, '', [])
  | 'isNotEmpty'    // El valor no debe estar vacío
  | 'greaterThan'   // El valor debe ser mayor que
  | 'lessThan'      // El valor debe ser menor que
  | 'contains'      // Para arrays: debe contener el valor
  | 'custom'        // Función personalizada

/**
 * Configuración de visibilidad condicional
 */
export interface VisibilityCondition {
  /** Campo del cual depende la visibilidad */
  field: string

  /** Operador de comparación */
  operator: VisibilityConditionOperator

  /** Valor a comparar (no requerido para 'truthy', 'falsy', 'isEmpty', 'isNotEmpty') */
  value?: any

  /** Función personalizada para evaluación (solo cuando operator es 'custom') */
  customFn?: (fieldValue: any, allFilters: Record<string, any>) => boolean
}

/**
 * Múltiples condiciones con lógica AND/OR
 */
export interface MultipleVisibilityConditions {
  /** Lógica para combinar condiciones */
  logic: 'AND' | 'OR'

  /** Lista de condiciones */
  conditions: VisibilityCondition[]
}

/**
 * Opciones para selects
 */
export interface SelectOption {
  label: string
  value: string | number
  icon?: Component
  color?: string
  disabled?: boolean
}

/**
 * Configuración base para todos los campos de filtro
 */
export interface BaseFilterFieldConfig {
  /** Clave única del campo en el objeto de filtros */
  key: string

  /** Tipo de campo */
  type: FilterFieldType

  /** Label visible del campo */
  label: string

  /** Placeholder del campo */
  placeholder?: string

  /** Ubicación del filtro: 'quick' (afuera) o 'advanced' (dropdown) */
  location: FilterLocation

  /** Si el campo es requerido */
  required?: boolean

  /** Si el campo está deshabilitado */
  disabled?: boolean

  /** Clase CSS adicional */
  class?: string

  /** Si el campo es visible (valor estático) */
  visible?: boolean

  /**
   * Condición de visibilidad dinámica basada en otros filtros
   * @example
   * // Mostrar solo si checkbox está marcado:
   * visibleWhen: { field: 'showAdvanced', operator: 'truthy' }
   *
   * // Mostrar solo si tipo es 'transport_change' o 'fixed_change':
   * visibleWhen: { field: 'permission_type', operator: 'in', value: ['transport_change', 'fixed_change'] }
   *
   * // Múltiples condiciones con AND:
   * visibleWhen: {
   *   logic: 'AND',
   *   conditions: [
   *     { field: 'showAdvanced', operator: 'truthy' },
   *     { field: 'permission_type', operator: 'equals', value: 'transport_change' }
   *   ]
   * }
   */
  visibleWhen?: VisibilityCondition | MultipleVisibilityConditions

  /** Función para transformar el valor antes de emitirlo */
  transform?: (value: any) => any

  /** Validación personalizada */
  validate?: (value: any) => boolean | string
}

/**
 * Configuración específica para campos de texto
 */
export interface TextFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'text'
  maxLength?: number
  minLength?: number
  clearable?: boolean
}

/**
 * Configuración específica para campos numéricos
 */
export interface NumberFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'number'
  min?: number
  max?: number
  step?: number
  clearable?: boolean
}

/**
 * Configuración específica para fechas
 */
export interface DateFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'date'
  minDate?: DateValue
  maxDate?: DateValue
  clearable?: boolean
  /**
   * Formato de salida de la fecha
   * @default 'object' - Devuelve objeto DateValue
   * @example 'iso' o 'YYYY-MM-DD' - Devuelve "2020-10-20"
   */
  outputFormat?: DateOutputFormat
}

/**
 * Configuración específica para rango de fechas
 */
export interface DateRangeFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'dateRange'
  /** Clave para la fecha desde */
  keyFrom: string
  /** Clave para la fecha hasta */
  keyTo: string
  /** Labels personalizados */
  labelFrom?: string
  labelTo?: string
  minDate?: DateValue
  maxDate?: DateValue
  clearable?: boolean
  /**
   * Formato de salida de las fechas
   * @default 'object' - Devuelve objetos DateValue
   * @example 'iso' o 'YYYY-MM-DD' - Devuelve "2020-10-20"
   */
  outputFormat?: DateOutputFormat
}

/**
 * Configuración específica para datetime
 */
export interface DateTimeFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'datetime'
  clearable?: boolean
  /**
   * Formato de salida de la fecha/hora
   * @default 'datetime-local' - Formato nativo del input
   * @example 'iso' - Devuelve "2020-10-20T14:30:00"
   */
  outputFormat?: DateOutputFormat
}

/**
 * Configuración específica para selects simples
 */
export interface SelectFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'select'
  options: SelectOption[]
  clearable?: boolean

  /**
   * Campo del cual depende este select (para deshabilitar hasta que tenga valor)
   * @example 'ecaId' - Este select se deshabilitará si ecaId no tiene valor
   */
  dependsOn?: string
}

/**
 * Configuración específica para selects asíncronos
 */
export interface SelectAsyncFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'selectAsync'
  /** URL para cargar las opciones (puede ser string o ComputedRef<string> para reactividad) */
  optionsUrl: string | (() => string)
  clearable?: boolean
  searchPlaceholder?: string

  /**
   * ID de un valor inicial que necesita ser precargado
   * Cuando se proporciona, el componente hará una petición para obtener el label
   * Útil para casos de prefill donde solo tenemos el ID (ej: desde URL query params)
   */
  initialValueId?: string | number | null | (() => string | number | null | undefined)

  /**
   * Campo del cual depende este select (para filtrado en cascada)
   * @example 'gradeId' - Este select se filtrará según el valor de gradeId
   */
  dependsOn?: string

  /**
   * Parámetro que se enviará en la URL con el valor del campo dependiente
   * @example 'grade_id' - Se agregará ?grade_id=X a la URL
   * @default El mismo nombre del campo dependsOn
   */
  filterParam?: string

  /**
   * Lista de filtros a enviar como parámetros en la URL
   * @example ['targetable_type', 'status'] - Se agregará ?targetable_type=X&status=Y
   */
  filtersToSend?: string[]

  /**
   * Si es opcional, el select puede cargar opciones sin valor en dependsOn
   * @default false - Requiere valor en dependsOn para cargar
   */
  optional?: boolean

  /**
   * Muestra un hint indicando que no se muestran todos los resultados.
   * true usa el texto por defecto del i18n, string usa ese texto directamente.
   */
  searchHint?: boolean | string
}

/**
 * Configuración específica para selects múltiples
 */
export interface SelectMultipleFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'selectMultiple'
  options: SelectOption[]
  clearable?: boolean
  maxSelections?: number
}

/**
 * Configuración específica para selects múltiples asíncronos
 */
export interface SelectAsyncMultipleFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'selectAsyncMultiple'
  /** URL para cargar las opciones (puede ser string o función para reactividad) */
  optionsUrl: string | (() => string)
  clearable?: boolean
  searchPlaceholder?: string
  maxSelections?: number

  /**
   * Campo del cual depende este select (para filtrado en cascada)
   * @example 'gradeId' - Este select se filtrará según el valor de gradeId
   */
  dependsOn?: string

  /**
   * Parámetro que se enviará en la URL con el valor del campo dependiente
   * @example 'grade_id' - Se agregará ?grade_id=X a la URL
   * @default El mismo nombre del campo dependsOn
   */
  filterParam?: string

  /**
   * Si es opcional, el select puede cargar opciones sin valor en dependsOn
   * @default false - Requiere valor en dependsOn para cargar
   */
  optional?: boolean

  /**
   * Filtros cuyos valores se mandan en la petición de opciones (en vez de solo `filterParam`)
   */
  filtersToSend?: string[]
}

/**
 * Configuración específica para filtros MorphTo asíncronos
 * Este tipo especial reemplaza el placeholder {morphType} en el endpoint con el valor del tipo seleccionado
 */
export interface MorphToSelectAsyncFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'morphToSelectAsync'
  /**
   * Template del endpoint con placeholder {morphType}
   * @example '/nadota-api/comments/resource/field/commentable/morph-options/{morphType}'
   */
  endpointTemplate: string
  clearable?: boolean
  searchPlaceholder?: string

  /**
   * Campo del tipo MorphTo del cual depende (generalmente el campo *_type)
   * @example 'commentable_type' - El tipo de entidad polimórfica
   * @required Para MorphTo este campo es obligatorio
   */
  dependsOn: string

  /**
   * Si es opcional, el select puede cargar opciones sin valor en dependsOn
   * @default false - Requiere valor en dependsOn para cargar
   */
  optional?: boolean

  /**
   * Filtros adicionales que se enviarán al endpoint
   * @example ['commentable_type'] - Se envía el tipo al endpoint
   */
  filtersToSend?: string[]

  /**
   * Muestra un hint indicando que no se muestran todos los resultados.
   * true usa el texto por defecto del i18n, string usa ese texto directamente.
   */
  searchHint?: boolean | string
}

/**
 * Configuración específica para Meilisearch
 */
export interface SelectMeilisearchFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'selectMeilisearch'
  /** Nombre del índice en Meilisearch */
  indexName: string
  /** Campo a usar como label */
  labelField: string
  /** Campo a usar como value */
  valueField: string
  clearable?: boolean
  searchPlaceholder?: string
  useSchoolFilter?: boolean
}

/**
 * Configuración específica para toggle groups
 */
export interface ToggleFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'toggle'
  options: SelectOption[]
  /** Si permite selección múltiple */
  multiple?: boolean
}

/**
 * Configuración específica para tags input
 */
export interface TagsFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'tags'
  options: SelectOption[]
  maxTags?: number
}

/**
 * Configuración específica para checkbox
 */
export interface CheckboxFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'checkbox'
  description?: string
}

/**
 * Configuración específica para radio buttons
 */
export interface RadioFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'radio'
  options: SelectOption[]
  description?: string
}

/**
 * Configuración específica para campos personalizados
 */
export interface CustomFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'custom'
  /** Componente personalizado a renderizar */
  component: Component
  /** Props adicionales para pasar al componente */
  props?: Record<string, any>
}

// ============================================================================
// NUEVOS TIPOS DE FILTROS
// ============================================================================

/**
 * Configuración específica para rango numérico
 * Útil para filtrar por rangos de edad, calificaciones, montos, etc.
 */
export interface NumberRangeFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'numberRange'
  /** Clave para el valor mínimo */
  keyFrom: string
  /** Clave para el valor máximo */
  keyTo: string
  /** Labels personalizados */
  labelFrom?: string
  labelTo?: string
  /** Valor mínimo permitido */
  min?: number
  /** Valor máximo permitido */
  max?: number
  /** Incremento */
  step?: number
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Opciones para status con colores
 */
export interface StatusOption {
  label: string
  value: string | number
  /** Color del badge */
  color: 'success' | 'warning' | 'error' | 'info' | 'default' | 'secondary'
  /** Mostrar punto de color en lugar de badge completo */
  dot?: boolean
  icon?: Component
  disabled?: boolean
}

/**
 * Configuración específica para filtro de estados con badges
 * Proporciona una visualización más clara de estados con colores
 */
export interface StatusFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'status'
  options: StatusOption[]
  /** Permitir selección múltiple */
  multiple?: boolean
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Presets disponibles para fechas rápidas
 */
export type QuickDatePreset =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_year'
  | 'last_year'
  | 'custom'

/**
 * Configuración de preset personalizado
 */
export interface QuickDatePresetOption {
  label: string
  value: QuickDatePreset | string
  /** Para presets personalizados, función que retorna el rango */
  getRange?: () => { from: string; to: string }
}

/**
 * Configuración específica para presets de fechas rápidas
 * Permite seleccionar rangos predefinidos como "Hoy", "Esta semana", etc.
 */
export interface QuickDateFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'quickDate'
  /** Clave para la fecha desde (cuando se expande a rango) */
  keyFrom: string
  /** Clave para la fecha hasta (cuando se expande a rango) */
  keyTo: string
  /** Presets disponibles */
  presets?: QuickDatePresetOption[]
  /** Permitir selección de fecha personalizada */
  allowCustom?: boolean
  /** Si mostrar botón de limpiar */
  clearable?: boolean
  /**
   * Formato de salida de las fechas
   * @default 'iso'
   */
  outputFormat?: DateOutputFormat
}

/**
 * Configuración específica para selector de año
 */
export interface YearFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'year'
  /** Año mínimo seleccionable */
  minYear?: number
  /** Año máximo seleccionable */
  maxYear?: number
  /**
   * Formato de visualización
   * - 'single': 2024
   * - 'academic': 2024-2025
   */
  format?: 'single' | 'academic'
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Configuración específica para selector de mes
 */
export interface MonthFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'month'
  /**
   * Formato de salida
   * - 'YYYY-MM': 2024-01
   * - 'MM': 01
   * - 'number': 1
   */
  outputFormat?: 'YYYY-MM' | 'MM' | 'number'
  /** Si mostrar selector de año junto al mes */
  showYear?: boolean
  /** Año por defecto cuando showYear es false */
  defaultYear?: number
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Configuración específica para una hora (`HH:mm`, 24 h)
 */
export interface TimeFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'time'
  /** Incremento de los minutos ofrecidos (default 1: los 60) */
  step?: number
  /** Si mostrar botón de limpiar (default true) */
  clearable?: boolean
}

/**
 * Configuración específica para rango de horas
 */
export interface TimeRangeFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'timeRange'
  /** Clave para la hora desde */
  keyFrom: string
  /** Clave para la hora hasta */
  keyTo: string
  /** Labels personalizados */
  labelFrom?: string
  labelTo?: string
  /**
   * Formato de visualización
   * - '12h': 08:00 AM
   * - '24h': 08:00
   */
  format?: '12h' | '24h'
  /** Incremento en minutos */
  step?: number
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Días de la semana disponibles
 */
export type WeekDayValue = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * Configuración específica para selector de días de la semana
 */
export interface WeekDayFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'weekDay'
  /** Permitir selección múltiple */
  multiple?: boolean
  /**
   * Formato de salida
   * - 'number': 0-6 (Domingo=0)
   * - 'iso': 1-7 (Lunes=1)
   * - 'short': 'mon', 'tue', etc.
   * - 'long': 'monday', 'tuesday', etc.
   */
  outputFormat?: 'number' | 'iso' | 'short' | 'long'
  /** Día de inicio de semana (0=Domingo, 1=Lunes) */
  weekStartsOn?: 0 | 1
  /** Si mostrar botón de limpiar */
  clearable?: boolean
}

/**
 * Configuración específica para filtro booleano visual
 * Más visual que un checkbox simple
 */
export interface BooleanFilterFieldConfig extends BaseFilterFieldConfig {
  type: 'boolean'
  /** Label cuando el valor es true */
  labelTrue?: string
  /** Label cuando el valor es false */
  labelFalse?: string
  /** Label cuando el valor es null/undefined (mostrar todos) */
  labelAll?: string
  /**
   * Variante de visualización
   * - 'switch': Toggle switch
   * - 'segmented': Botones segmentados
   * - 'buttons': Botones separados
   */
  variant?: 'switch' | 'segmented' | 'buttons'
  /** Permitir valor null para "mostrar todos" */
  allowNull?: boolean
}

/**
 * Unión de todos los tipos de configuración de campos
 */
export type FilterFieldConfig =
  | TextFilterFieldConfig
  | NumberFilterFieldConfig
  | NumberRangeFilterFieldConfig
  | DateFilterFieldConfig
  | DateRangeFilterFieldConfig
  | DateTimeFilterFieldConfig
  | QuickDateFilterFieldConfig
  | YearFilterFieldConfig
  | MonthFilterFieldConfig
  | TimeFilterFieldConfig
  | TimeRangeFilterFieldConfig
  | WeekDayFilterFieldConfig
  | SelectFilterFieldConfig
  | SelectAsyncFilterFieldConfig
  | SelectMultipleFilterFieldConfig
  | SelectAsyncMultipleFilterFieldConfig
  | MorphToSelectAsyncFilterFieldConfig
  | SelectMeilisearchFilterFieldConfig
  | StatusFilterFieldConfig
  | ToggleFilterFieldConfig
  | TagsFilterFieldConfig
  | CheckboxFilterFieldConfig
  | BooleanFilterFieldConfig
  | RadioFilterFieldConfig
  | CustomFilterFieldConfig

/**
 * Configuración general del componente de filtros dinámicos
 */
export interface DynamicFiltersConfig {
  /** Campos de filtro */
  fields: FilterFieldConfig[]

  /** Modo de aplicación: 'auto' aplica al cambiar, 'manual' requiere botón */
  applyMode?: ApplyMode

  /**
   * Tiempo de espera en milisegundos antes de aplicar filtros en modo 'auto'
   * Útil para evitar llamadas excesivas mientras el usuario escribe
   * @default 0 (sin debounce)
   * @example 500 - Espera 500ms después del último cambio
   */
  debounceTime?: number

  /**
   * Si mostrar el botón de aplicar
   * - En modo 'manual': true por defecto
   * - En modo 'auto': false por defecto (pero se puede mostrar si se desea)
   * @default true en modo manual, false en modo auto
   */
  showApplyButton?: boolean

  /**
   * Si mostrar el botón de limpiar
   * @default true
   */
  showClearButton?: boolean

  /**
   * Si aplicar filtros automáticamente al limpiar
   * - true: Al hacer clic en limpiar, limpia y aplica inmediatamente
   * - false: Al hacer clic en limpiar, solo limpia (útil en modo manual)
   * @default true
   */
  applyOnClear?: boolean

  /** Texto del botón de aplicar */
  applyButtonText?: string

  /** Texto del botón de limpiar */
  clearButtonText?: string

  /** Título para la sección de filtros avanzados */
  advancedFiltersTitle?: string

  /** Si mostrar contador de filtros activos */
  showActiveFiltersCount?: boolean

  /** Clase CSS personalizada para el contenedor */
  containerClass?: string

  /** Clase CSS personalizada para la barra de filtros rápidos */
  quickFiltersClass?: string
}

/**
 * Tipo genérico para el objeto de filtros
 */
export type FiltersObject = Record<string, any>
