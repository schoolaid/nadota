/**
 * Contratos y requisitos para tipos de filtros
 *
 * Este archivo define los contratos de cada tipo de filtro:
 * - Qué propiedades son REQUERIDAS
 * - Qué valor retorna
 * - Qué dependencias necesita
 * - Qué formato espera
 */

import type { DateValue } from '@internationalized/date'
import type { Component } from 'vue'

// ============================================
// Contratos de Valores de Entrada/Salida
// ============================================

/**
 * Define qué tipo de valor acepta y retorna cada filtro
 */
export interface FilterValueContract<TInput = any, TOutput = any> {
  /** Tipo de valor que acepta el filtro */
  input: TInput
  /** Tipo de valor que retorna el filtro */
  output: TOutput
  /** Si el valor puede ser undefined */
  nullable: boolean
}

// ============================================
// Contratos por Tipo de Filtro
// ============================================

/**
 * TEXT - Campo de texto simple
 *
 * Requisitos:
 * - ✅ Ninguno adicional
 *
 * Retorna: string | undefined
 */
export interface TextFilterContract extends FilterValueContract<string, string> {
  input: string
  output: string
  nullable: true

  /** Propiedades opcionales que afectan el comportamiento */
  optional: {
    maxLength?: number
    minLength?: number
    clearable?: boolean
  }
}

/**
 * NUMBER - Campo numérico
 *
 * Requisitos:
 * - ✅ Ninguno adicional
 *
 * Retorna: number | undefined
 */
export interface NumberFilterContract extends FilterValueContract<number, number> {
  input: number
  output: number
  nullable: true

  optional: {
    min?: number
    max?: number
    step?: number
    clearable?: boolean
  }
}

/**
 * DATE - Fecha única
 *
 * Requisitos:
 * - ⚠️ Si usa outputFormat, el formato debe ser compatible
 *
 * Retorna: DateValue | string (según outputFormat)
 */
export interface DateFilterContract extends FilterValueContract<DateValue | string, DateValue | string> {
  input: DateValue | string
  output: DateValue | string
  nullable: true

  required: {
    /** Ninguno - todos son opcionales */
  }

  optional: {
    minDate?: DateValue
    maxDate?: DateValue
    clearable?: boolean
    outputFormat?: 'object' | 'iso' | 'YYYY-MM-DD' | 'datetime-local'
  }

  /** Comportamiento según outputFormat */
  outputBehavior: {
    'object': DateValue
    'iso': string        // "2025-11-18"
    'YYYY-MM-DD': string // "2025-11-18"
    'datetime-local': string // "2025-11-18T00:00"
  }
}

/**
 * DATERANGE - Rango de fechas
 *
 * Requisitos:
 * - ✅ DEBE tener keyFrom y keyTo
 * - ⚠️ NO usar la propiedad key para el valor, usar keyFrom/keyTo
 *
 * Retorna: { [keyFrom]: DateValue | string, [keyTo]: DateValue | string }
 */
export interface DateRangeFilterContract {
  required: {
    keyFrom: string  // ⚠️ CRÍTICO: key real para fecha inicio
    keyTo: string    // ⚠️ CRÍTICO: key real para fecha fin
  }

  optional: {
    labelFrom?: string
    labelTo?: string
    minDate?: DateValue
    maxDate?: DateValue
    clearable?: boolean
    outputFormat?: 'object' | 'iso' | 'YYYY-MM-DD' | 'datetime-local'
  }

  /** ⚠️ IMPORTANTE: El objeto de filtros usa keyFrom/keyTo, NO key */
  output: {
    [keyFrom: string]: DateValue | string | undefined
    [keyTo: string]: DateValue | string | undefined
  }

  example: {
    config: {
      key: 'dateRange',      // Solo para identificación interna
      keyFrom: 'startDate',  // ✅ Se usa en el objeto de filtros
      keyTo: 'endDate'       // ✅ Se usa en el objeto de filtros
    }
    outputFilters: {
      startDate: '2025-11-01',
      endDate: '2025-11-18'
      // dateRange NO existe en el objeto de filtros
    }
  }
}

/**
 * DATETIME - Fecha y hora
 *
 * Requisitos:
 * - ✅ Ninguno adicional
 *
 * Retorna: string (formato datetime-local por defecto)
 */
export interface DateTimeFilterContract extends FilterValueContract<string, string> {
  input: string
  output: string
  nullable: true

  optional: {
    clearable?: boolean
    outputFormat?: 'datetime-local' | 'iso'
  }

  outputBehavior: {
    'datetime-local': string // "2025-11-18T14:30"
    'iso': string            // "2025-11-18"
  }
}

/**
 * SELECT - Select simple con opciones estáticas
 *
 * Requisitos:
 * - ✅ DEBE tener array de options
 * - ✅ Cada option debe tener label y value
 *
 * Retorna: string | number | undefined
 */
export interface SelectFilterContract extends FilterValueContract<string | number, string | number> {
  input: string | number
  output: string | number
  nullable: true

  required: {
    options: Array<{
      label: string
      value: string | number
    }>
  }

  optional: {
    clearable?: boolean
  }

  validation: {
    /** El array de options NO puede estar vacío */
    optionsNotEmpty: true
    /** Cada option DEBE tener label y value */
    optionsMustHaveProps: true
  }
}

/**
 * SELECTASYNC - Select con carga asíncrona
 *
 * Requisitos:
 * - ✅ DEBE tener optionsUrl
 * - ⚠️ Si usa dependsOn, el campo dependiente debe existir en la config
 * - ⚠️ La URL debe retornar formato: [{ label: string, value: string|number }]
 *
 * Retorna: string | number | undefined
 */
export interface SelectAsyncFilterContract extends FilterValueContract<string | number, string | number> {
  input: string | number
  output: string | number
  nullable: true

  required: {
    optionsUrl: string // ⚠️ CRÍTICO: URL del endpoint
  }

  optional: {
    clearable?: boolean
    searchPlaceholder?: string
    dependsOn?: string       // Campo del cual depende
    filterParam?: string     // Parámetro en la URL
    optional?: boolean       // Puede cargar sin dependencia
  }

  /** Formato esperado de respuesta del API */
  apiResponseFormat: Array<{
    label: string
    value: string | number
  }>

  /** Comportamiento de dependencias */
  dependencyBehavior: {
    withDependsOn: {
      /** Campo dependiente debe existir en fields */
      dependentFieldMustExist: true
      /** URL construida: optionsUrl + "?" + filterParam + "=" + valorDependiente */
      urlConstruction: 'optionsUrl?filterParam=dependentValue'
      /** Si dependencia está vacía y optional=false, select se deshabilita */
      disabledWhenEmpty: true
    }
    withoutDependsOn: {
      /** Carga opciones directamente de optionsUrl */
      loadDirectly: true
    }
  }
}

/**
 * SELECTMULTIPLE - Select múltiple con opciones estáticas
 *
 * Requisitos:
 * - ✅ DEBE tener array de options
 *
 * Retorna: Array<string | number>
 */
export interface SelectMultipleFilterContract extends FilterValueContract<Array<string | number>, Array<string | number>> {
  input: Array<string | number>
  output: Array<string | number>
  nullable: false // Siempre retorna array (vacío si no hay selección)

  required: {
    options: Array<{
      label: string
      value: string | number
    }>
  }

  optional: {
    clearable?: boolean
    maxSelections?: number
  }

  validation: {
    /** Si maxSelections está definido, valida que no se exceda */
    respectMaxSelections: true
  }
}

/**
 * SELECTASYNCMULTIPLE - Select múltiple con carga asíncrona
 *
 * Requisitos:
 * - ✅ DEBE tener optionsUrl
 * - ⚠️ Combina requisitos de SelectAsync y SelectMultiple
 *
 * Retorna: Array<string | number>
 */
export interface SelectAsyncMultipleFilterContract
  extends FilterValueContract<Array<string | number>, Array<string | number>> {
  input: Array<string | number>
  output: Array<string | number>
  nullable: false

  required: {
    optionsUrl: string
  }

  optional: {
    clearable?: boolean
    searchPlaceholder?: string
    maxSelections?: number
    dependsOn?: string
    filterParam?: string
    optional?: boolean
  }

  /** Hereda comportamiento de SelectAsync para dependencias */
  inheritsBehaviorFrom: 'SelectAsyncFilterContract'
}

/**
 * SELECTMEILISEARCH - Búsqueda instantánea con Meilisearch
 *
 * Requisitos:
 * - ✅ DEBE tener indexName
 * - ✅ DEBE tener labelField
 * - ✅ DEBE tener valueField
 * - ⚠️ El índice debe existir en Meilisearch
 * - ⚠️ Los fields deben existir en el esquema del índice
 *
 * Retorna: string | number | undefined
 */
export interface SelectMeilisearchFilterContract
  extends FilterValueContract<string | number, string | number> {
  input: string | number
  output: string | number
  nullable: true

  required: {
    indexName: string    // ⚠️ CRÍTICO: Nombre del índice en Meilisearch
    labelField: string   // ⚠️ CRÍTICO: Campo a mostrar
    valueField: string   // ⚠️ CRÍTICO: Campo a usar como valor
  }

  optional: {
    clearable?: boolean
    searchPlaceholder?: string
    useSchoolFilter?: boolean
  }

  dependencies: {
    /** Requiere que Meilisearch esté configurado */
    meilisearchSetup: true
    /** El índice debe existir */
    indexMustExist: true
    /** Los fields deben existir en el esquema */
    fieldsMustExistInSchema: true
  }
}

/**
 * TOGGLE - Toggle group (uno o múltiple)
 *
 * Requisitos:
 * - ✅ DEBE tener array de options
 *
 * Retorna: string | number | Array<string | number> (según multiple)
 */
export interface ToggleFilterContract {
  required: {
    options: Array<{
      label: string
      value: string | number
    }>
  }

  optional: {
    multiple?: boolean
  }

  output: {
    whenMultipleFalse: string | number | undefined
    whenMultipleTrue: Array<string | number>
  }
}

/**
 * TAGS - Tags input
 *
 * Requisitos:
 * - ✅ DEBE tener array de options (tags predefinidos)
 *
 * Retorna: Array<string | number>
 */
export interface TagsFilterContract extends FilterValueContract<Array<string | number>, Array<string | number>> {
  input: Array<string | number>
  output: Array<string | number>
  nullable: false

  required: {
    options: Array<{
      label: string
      value: string | number
    }>
  }

  optional: {
    maxTags?: number
  }

  validation: {
    respectMaxTags: true
  }
}

/**
 * CHECKBOX - Casilla de verificación
 *
 * Requisitos:
 * - ✅ Ninguno adicional
 *
 * Retorna: boolean
 */
export interface CheckboxFilterContract extends FilterValueContract<boolean, boolean> {
  input: boolean
  output: boolean
  nullable: false // Siempre retorna boolean (false por defecto)

  optional: {
    description?: string
  }
}

/**
 * RADIO - Radio buttons
 *
 * Requisitos:
 * - ✅ DEBE tener array de options
 *
 * Retorna: string | number | undefined
 */
export interface RadioFilterContract extends FilterValueContract<string | number, string | number> {
  input: string | number
  output: string | number
  nullable: true

  required: {
    options: Array<{
      label: string
      value: string | number
    }>
  }

  optional: {
    description?: string
  }
}

/**
 * CUSTOM - Campo personalizado
 *
 * Requisitos:
 * - ✅ DEBE tener component
 * - ⚠️ El componente debe aceptar modelValue y emitir update:modelValue
 *
 * Retorna: any (según el componente)
 */
export interface CustomFilterContract extends FilterValueContract<any, any> {
  input: any
  output: any
  nullable: true

  required: {
    component: Component // ⚠️ CRÍTICO: Componente Vue
  }

  optional: {
    props?: Record<string, any>
  }

  componentRequirements: {
    /** El componente DEBE aceptar estas props */
    mustAcceptProps: {
      modelValue: any
      field: 'FilterFieldConfig'
    }
    /** El componente DEBE emitir este evento */
    mustEmitEvents: {
      'update:modelValue': [value: any]
    }
  }
}

// ============================================
// Matriz de Requisitos
// ============================================

/**
 * Matriz de qué requiere cada tipo de filtro
 */
export interface FilterTypeRequirementsMatrix {
  text: {
    requiredProps: []
    optionalProps: ['maxLength', 'minLength', 'clearable']
    outputType: 'string | undefined'
    nullable: true
  }

  number: {
    requiredProps: []
    optionalProps: ['min', 'max', 'step', 'clearable']
    outputType: 'number | undefined'
    nullable: true
  }

  date: {
    requiredProps: []
    optionalProps: ['minDate', 'maxDate', 'clearable', 'outputFormat']
    outputType: 'DateValue | string | undefined'
    nullable: true
    notes: 'outputFormat afecta el tipo retornado'
  }

  dateRange: {
    requiredProps: ['keyFrom', 'keyTo']
    optionalProps: ['labelFrom', 'labelTo', 'minDate', 'maxDate', 'clearable', 'outputFormat']
    outputType: '{ [keyFrom]: DateValue | string, [keyTo]: DateValue | string }'
    nullable: true
    criticalNotes: 'USA keyFrom/keyTo, NO key en el objeto de filtros'
  }

  datetime: {
    requiredProps: []
    optionalProps: ['clearable', 'outputFormat']
    outputType: 'string | undefined'
    nullable: true
  }

  select: {
    requiredProps: ['options']
    optionalProps: ['clearable']
    outputType: 'string | number | undefined'
    nullable: true
    validation: 'options no puede estar vacío'
  }

  selectAsync: {
    requiredProps: ['optionsUrl']
    optionalProps: ['clearable', 'searchPlaceholder', 'dependsOn', 'filterParam', 'optional']
    outputType: 'string | number | undefined'
    nullable: true
    apiRequirement: 'Endpoint debe retornar [{ label, value }]'
  }

  selectMultiple: {
    requiredProps: ['options']
    optionalProps: ['clearable', 'maxSelections']
    outputType: 'Array<string | number>'
    nullable: false
    notes: 'Siempre retorna array, vacío si no hay selección'
  }

  selectAsyncMultiple: {
    requiredProps: ['optionsUrl']
    optionalProps: ['clearable', 'searchPlaceholder', 'maxSelections', 'dependsOn', 'filterParam', 'optional']
    outputType: 'Array<string | number>'
    nullable: false
    apiRequirement: 'Endpoint debe retornar [{ label, value }]'
  }

  selectMeilisearch: {
    requiredProps: ['indexName', 'labelField', 'valueField']
    optionalProps: ['clearable', 'searchPlaceholder', 'useSchoolFilter']
    outputType: 'string | number | undefined'
    nullable: true
    externalDependency: 'Requiere Meilisearch configurado'
  }

  toggle: {
    requiredProps: ['options']
    optionalProps: ['multiple']
    outputType: 'string | number | Array<string | number> | undefined'
    nullable: true
    notes: 'outputType depende de multiple'
  }

  tags: {
    requiredProps: ['options']
    optionalProps: ['maxTags']
    outputType: 'Array<string | number>'
    nullable: false
  }

  checkbox: {
    requiredProps: []
    optionalProps: ['description']
    outputType: 'boolean'
    nullable: false
    notes: 'Siempre retorna boolean (false por defecto)'
  }

  radio: {
    requiredProps: ['options']
    optionalProps: ['description']
    outputType: 'string | number | undefined'
    nullable: true
  }

  custom: {
    requiredProps: ['component']
    optionalProps: ['props']
    outputType: 'any'
    nullable: true
    componentRequirement: 'Componente debe implementar v-model pattern'
  }
}

// ============================================
// Validadores de Contratos
// ============================================

/**
 * Función helper para validar que una configuración cumple con su contrato
 */
export type ValidateFilterConfig<T extends { type: string }> = T extends { type: infer U }
  ? U extends keyof FilterTypeRequirementsMatrix
    ? FilterTypeRequirementsMatrix[U]
    : never
  : never

/**
 * Type guard para verificar requisitos en tiempo de compilación
 */
export type RequiresOptions<T> = T extends { type: 'select' | 'selectMultiple' | 'toggle' | 'tags' | 'radio' }
  ? { options: Array<{ label: string; value: string | number }> }
  : {}

export type RequiresUrl<T> = T extends { type: 'selectAsync' | 'selectAsyncMultiple' }
  ? { optionsUrl: string }
  : {}

export type RequiresMeilisearch<T> = T extends { type: 'selectMeilisearch' }
  ? { indexName: string; labelField: string; valueField: string }
  : {}

export type RequiresDateRangeKeys<T> = T extends { type: 'dateRange' }
  ? { keyFrom: string; keyTo: string }
  : {}

export type RequiresComponent<T> = T extends { type: 'custom' }
  ? { component: Component }
  : {}

// ============================================
// Documentación de Formatos de API
// ============================================

/**
 * Formato esperado de respuesta para SelectAsync y SelectAsyncMultiple
 */
export interface SelectAsyncAPIResponse {
  /** Array de opciones */
  data: Array<{
    /** Label a mostrar al usuario */
    label: string
    /** Valor interno */
    value: string | number
    /** Icono opcional (no usado actualmente) */
    icon?: string
    /** Color opcional (no usado actualmente) */
    color?: string
    /** Si la opción está deshabilitada */
    disabled?: boolean
  }>
}

/**
 * Formato esperado del esquema de Meilisearch
 */
export interface MeilisearchIndexSchema {
  /** Nombre del índice */
  indexName: string
  /** Campos disponibles en el esquema */
  fields: {
    [fieldName: string]: {
      type: 'string' | 'number' | 'boolean' | 'array'
      searchable?: boolean
      filterable?: boolean
    }
  }
}
