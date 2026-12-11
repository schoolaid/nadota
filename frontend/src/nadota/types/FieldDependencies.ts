/**
 * Tipos de operadores para condiciones de dependencia
 */
export type DependencyOperator =
  // Comparison
  | 'equals'
  | 'notEquals'
  | 'greaterThan'
  | 'lessThan'
  | 'greaterThanOrEquals'
  | 'lessThanOrEquals'
  // Presence
  | 'hasValue'
  | 'isEmpty'
  | 'isTruthy'
  | 'isFalsy'
  // Collection
  | 'in'
  | 'notIn'
  | 'contains'
  | 'notContains'
  // String
  | 'startsWith'
  | 'endsWith'
  | 'matches'

/**
 * Condición de dependencia
 * Define una regla para evaluar el estado de un campo
 */
export interface DependencyCondition {
  /**
   * Campo a evaluar
   */
  field: string

  /**
   * Operador de comparación
   */
  operator: DependencyOperator

  /**
   * Valor contra el cual comparar (opcional para algunos operadores)
   */
  value?: string | number | boolean | string[] | number[] | null
}

/**
 * Declaración de un scope de opciones (`scopedBy()` en el paquete PHP): «mis opciones se acotan con
 * el valor del campo `field`». El backend aplica la columna; el cliente solo manda el valor como
 * `scope[<field>]` en la petición de opciones.
 */
export interface OptionScope {
  /**
   * Key del campo observado en el formulario
   */
  field: string

  /**
   * Si es `false` (default), mientras el campo observado esté vacío el backend devuelve lista
   * vacía: el control se deshabilita y no se pide nada. Si es `true`, el scope simplemente no
   * acota mientras esté vacío.
   */
  optional?: boolean
}

/**
 * Configuración de opciones dinámicas
 */
export interface DependencyOptionsConfig {
  /**
   * Endpoint para cargar opciones
   */
  endpoint?: string

  /**
   * Campo del cual obtener el valor del parámetro
   */
  paramField?: string

  /**
   * Nombre del query parameter
   */
  paramName?: string

  /**
   * Usar optionsUrl de otro campo con su valor (cascada)
   */
  cascadeFrom?: string

  /**
   * Scopes de opciones (`scopedBy()` en el backend). Puede convivir con `cascadeFrom` /
   * `endpoint` / `paramField`.
   */
  scope?: OptionScope[]
}

/**
 * Configuración completa de dependencias de un campo
 */
export interface FieldDependencies {
  /**
   * Campos que este campo observa para cambios
   */
  fields?: string[]

  /**
   * Condiciones para mostrar/ocultar el campo
   * Todas las condiciones deben ser verdaderas (AND)
   */
  visibility?: DependencyCondition[]

  /**
   * Condiciones para deshabilitar el campo
   * Todas las condiciones deben ser verdaderas (AND)
   */
  disabled?: DependencyCondition[]

  /**
   * Condiciones para hacer el campo requerido
   * Todas las condiciones deben ser verdaderas (AND)
   */
  required?: DependencyCondition[]

  /**
   * Configuración de opciones dinámicas
   */
  options?: DependencyOptionsConfig

  /**
   * Fórmula para calcular el valor (evaluación en frontend)
   * Ej: "price * quantity"
   */
  compute?: string

  /**
   * Limpiar valor cuando cambie alguna dependencia
   */
  clearOnChange?: boolean

  /**
   * Debounce en milisegundos para evaluación
   */
  debounce?: number
}

/**
 * Estado computado de un campo basado en dependencias
 */
export interface FieldDependencyState {
  /**
   * Si el campo es visible
   */
  visible: boolean

  /**
   * Si el campo está deshabilitado
   */
  disabled: boolean

  /**
   * Si el campo es requerido
   */
  required: boolean
}

/**
 * Mapa de estados de dependencia por campo
 */
export type DependencyStateMap = Map<string, FieldDependencyState>

/**
 * Estado resuelto de los scopes de opciones de un campo
 */
export interface FieldScopeState {
  /**
   * Params a adjuntar a la petición de opciones, ej. `{ scope: { grade: 5 } }`. Solo incluye los
   * campos observados que tienen valor.
   */
  params: Record<string, unknown>

  /**
   * `false` mientras algún scope NO opcional siga sin valor: el control debe deshabilitarse y no
   * lanzar la petición de opciones.
   */
  satisfied: boolean

  /**
   * Keys de los campos observados (no opcionales) que aún no tienen valor
   */
  missing: string[]
}

/**
 * Valores truthy reconocidos
 */
export const TRUTHY_VALUES = [true, 1, '1', 'yes', 'true', 'on'] as const

/**
 * Valores falsy reconocidos
 */
export const FALSY_VALUES = [false, 0, '0', 'no', 'false', 'off', null, undefined, ''] as const
