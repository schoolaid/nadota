import { ref, computed, watch, type Ref, type ComputedRef, toValue, type MaybeRefOrGetter } from 'vue'
import type {
  DependencyCondition,
  FieldDependencyState,
  FieldScopeState,
  DependencyOptionsConfig,
  OptionScope
} from '../types/FieldDependencies'
import type { FieldConfig } from '../types/FieldConfig'

/**
 * Tipo para los valores del formulario
 */
export type FormValues = Record<string, unknown>

/**
 * Opciones para useDependencies
 */
export interface UseDependenciesOptions {
  /**
   * Callback cuando se deben cargar opciones de un campo
   */
  onLoadOptions?: (fieldKey: string, config: DependencyOptionsConfig, parentValue: unknown) => Promise<void>

  /**
   * Callback cuando el valor de un campo debe limpiarse
   */
  onClearValue?: (fieldKey: string) => void

  /**
   * Callback cuando el valor de un campo debe actualizarse (para compute)
   */
  onSetValue?: (fieldKey: string, value: unknown) => void
}

/**
 * Resultado del composable useDependencies
 */
export interface UseDependenciesResult {
  /**
   * Inicializa los estados de dependencia para todos los campos
   */
  initializeFields: () => void

  /**
   * Notifica que un campo ha cambiado (dispara evaluación de dependientes)
   */
  onFieldChange: (fieldKey: string) => void

  /**
   * Verifica si un campo es visible
   */
  isVisible: (fieldKey: string) => boolean

  /**
   * Verifica si un campo está deshabilitado por dependencias
   */
  isDisabledByDependency: (fieldKey: string) => boolean

  /**
   * Verifica si un campo es requerido por dependencias
   */
  isRequiredByDependency: (fieldKey: string) => boolean

  /**
   * Obtiene el estado completo de dependencia de un campo
   */
  getFieldState: (fieldKey: string) => FieldDependencyState

  /**
   * Estado de los scopes de opciones de un campo (`undefined` si no declara scopes)
   */
  getScopeState: (fieldKey: string) => FieldScopeState | undefined

  /**
   * Params a adjuntar a la petición de opciones del campo, ej. `{ scope: { grade: 5 } }`.
   * `undefined` si el campo no declara scopes o ninguno tiene valor todavía.
   */
  getScopeParams: (fieldKey: string) => Record<string, unknown> | undefined

  /**
   * `false` mientras algún scope NO opcional del campo siga sin valor.
   * Un campo sin scopes siempre está satisfecho.
   */
  isScopeSatisfied: (fieldKey: string) => boolean

  /**
   * Mapa de visibilidad de campos
   */
  fieldVisibility: Ref<Record<string, boolean>>

  /**
   * Mapa de campos deshabilitados
   */
  fieldDisabled: Ref<Record<string, boolean>>

  /**
   * Mapa de campos requeridos
   */
  fieldRequired: Ref<Record<string, boolean>>

  /**
   * Mapa de estados de scope de opciones por campo
   */
  fieldScope: Ref<Record<string, FieldScopeState>>

  /**
   * Mapa de dependencias: campo padre -> campos dependientes
   */
  dependencyMap: ComputedRef<Map<string, string[]>>
}

/**
 * Verifica si un valor es truthy según la definición del sistema
 */
function isTruthy(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value === 1
  if (typeof value === 'string') {
    return ['1', 'yes', 'true', 'on'].includes(value.toLowerCase())
  }
  return false
}

/**
 * Verifica si un valor es falsy según la definición del sistema
 */
function isFalsy(value: unknown): boolean {
  if (value === null || value === undefined || value === '') return true
  if (typeof value === 'boolean') return !value
  if (typeof value === 'number') return value === 0
  if (typeof value === 'string') {
    return ['0', 'no', 'false', 'off', ''].includes(value.toLowerCase())
  }
  return false
}

/**
 * Verifica si un valor tiene contenido (no es null, undefined o string vacío)
 */
function hasValue(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  return true
}

/**
 * Resuelve los scopes de opciones de un campo (`scopedBy()` en el paquete PHP) contra los valores
 * actuales del form.
 *
 * - Solo los campos observados CON valor entran en `params.scope`.
 * - Un scope no opcional sin valor deja el estado como no satisfecho (el control se deshabilita y
 *   no se pide nada al backend, que devolvería lista vacía).
 *
 * @returns `undefined` si el campo no declara scopes
 */
export function resolveScopeState(
  scopes: OptionScope[] | undefined,
  formValues: FormValues
): FieldScopeState | undefined {
  if (!scopes || scopes.length === 0) return undefined

  const scopeValues: Record<string, unknown> = {}
  const missing: string[] = []

  for (const scope of scopes) {
    const value = formValues[scope.field]
    if (hasValue(value)) {
      scopeValues[scope.field] = value
    } else if (!scope.optional) {
      missing.push(scope.field)
    }
  }

  return {
    params: Object.keys(scopeValues).length > 0 ? { scope: scopeValues } : {},
    satisfied: missing.length === 0,
    missing
  }
}

/**
 * Evalúa una condición de dependencia
 */
function evaluateCondition(
  condition: DependencyCondition,
  formValues: FormValues
): boolean {
  const value = formValues[condition.field]

  switch (condition.operator) {
    // Comparison
    case 'equals':
      return value === condition.value

    case 'notEquals':
      return value !== condition.value

    case 'greaterThan':
      return Number(value) > Number(condition.value)

    case 'lessThan':
      return Number(value) < Number(condition.value)

    case 'greaterThanOrEquals':
      return Number(value) >= Number(condition.value)

    case 'lessThanOrEquals':
      return Number(value) <= Number(condition.value)

    // Presence
    case 'hasValue':
      return hasValue(value)

    case 'isEmpty':
      return !hasValue(value)

    case 'isTruthy':
      return isTruthy(value)

    case 'isFalsy':
      return isFalsy(value)

    // Collection
    case 'in':
      if (!Array.isArray(condition.value)) return false
      // Comparación flexible: convertir ambos a string para comparar
      return condition.value.some(v => String(v) === String(value))

    case 'notIn':
      if (!Array.isArray(condition.value)) return true
      // Comparación flexible: convertir ambos a string para comparar
      return !condition.value.some(v => String(v) === String(value))

    case 'contains':
      return String(value || '').includes(String(condition.value))

    case 'notContains':
      return !String(value || '').includes(String(condition.value))

    // String
    case 'startsWith':
      return String(value || '').startsWith(String(condition.value))

    case 'endsWith':
      return String(value || '').endsWith(String(condition.value))

    case 'matches':
      try {
        return new RegExp(String(condition.value)).test(String(value || ''))
      } catch {
        return false
      }

    default:
      console.warn(`[useDependencies] Unknown operator: ${condition.operator}`)
      return true
  }
}

/**
 * Evalúa múltiples condiciones (AND logic)
 */
function evaluateConditions(
  conditions: DependencyCondition[] | undefined,
  formValues: FormValues
): boolean {
  if (!conditions || conditions.length === 0) return true
  return conditions.every(condition => evaluateCondition(condition, formValues))
}

/**
 * Evalúa una fórmula de cálculo
 * NOTA: En producción usar un parser de expresiones seguro
 */
function evaluateFormula(formula: string, formValues: FormValues): number | null {
  try {
    let expression = formula

    // Palabras reservadas que no deben reemplazarse
    const reserved = ['Math', 'abs', 'ceil', 'floor', 'round', 'min', 'max', 'pow', 'sqrt']

    // Reemplazar referencias a campos con sus valores
    expression = expression.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match) => {
      if (reserved.includes(match)) return match
      const value = formValues[match]
      return String(value != null ? Number(value) || 0 : 0)
    })

    // Evaluar la expresión de forma segura
     
    return Function(`"use strict"; return (${expression})`)()
  } catch (error) {
    console.warn('[useDependencies] Formula evaluation error:', formula, error)
    return null
  }
}

/**
 * Composable para manejar dependencias entre campos de formulario
 *
 * Maneja:
 * - Visibilidad condicional
 * - Disabled condicional
 * - Required condicional
 * - Opciones en cascada
 * - Valores calculados
 * - Limpiar valor al cambiar dependencia
 *
 * @param fields - Campos del formulario
 * @param formValues - Valores actuales del formulario
 * @param options - Opciones adicionales
 *
 * @example
 * ```ts
 * const { isVisible, isDisabledByDependency, onFieldChange } = useDependencies(
 *   fields,
 *   formValues,
 *   {
 *     onLoadOptions: async (fieldKey, config, parentValue) => {
 *       // Cargar opciones dinámicas
 *     },
 *     onClearValue: (fieldKey) => {
 *       setFieldValue(fieldKey, null)
 *     }
 *   }
 * )
 * ```
 */
export function useDependencies(
  fields: MaybeRefOrGetter<FieldConfig[]>,
  formValues: Ref<FormValues>,
  options: UseDependenciesOptions = {}
): UseDependenciesResult {
  const { onLoadOptions, onClearValue, onSetValue } = options

  // Estados de los campos
  const fieldVisibility = ref<Record<string, boolean>>({})
  const fieldDisabled = ref<Record<string, boolean>>({})
  const fieldRequired = ref<Record<string, boolean>>({})
  const fieldScope = ref<Record<string, FieldScopeState>>({})

  // Debounce timers
  const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>()

  /**
   * Construye el mapa de dependencias: campo padre -> campos que dependen de él
   */
  const dependencyMap = computed(() => {
    const map = new Map<string, string[]>()
    const fieldsValue = toValue(fields)

    for (const field of fieldsValue) {
      const deps = field.dependencies?.fields || []
      for (const depField of deps) {
        if (!map.has(depField)) {
          map.set(depField, [])
        }
        map.get(depField)!.push(field.key)
      }
    }

    return map
  })

  /**
   * Obtiene un campo por su key
   */
  function getFieldByKey(key: string): FieldConfig | undefined {
    return toValue(fields).find(f => f.key === key)
  }

  /**
   * Actualiza el estado de un campo basado en sus dependencias
   */
  function updateFieldState(field: FieldConfig): void {
    const deps = field.dependencies
    if (!deps || Object.keys(deps).length === 0) return

    const currentValues = formValues.value

    // Visibility
    if (deps.visibility && deps.visibility.length > 0) {
      const isVisible = evaluateConditions(deps.visibility, currentValues)
      fieldVisibility.value[field.key] = isVisible
    }

    // Disabled
    if (deps.disabled && deps.disabled.length > 0) {
      fieldDisabled.value[field.key] = evaluateConditions(deps.disabled, currentValues)
    }

    // Required
    if (deps.required && deps.required.length > 0) {
      fieldRequired.value[field.key] = evaluateConditions(deps.required, currentValues)
    }

    // Computed value
    if (deps.compute && onSetValue) {
      const computedValue = evaluateFormula(deps.compute, currentValues)
      if (computedValue !== null) {
        onSetValue(field.key, computedValue)
      }
    }

    // Scopes de opciones (scope[<field>] en la petición de opciones)
    const scopeState = resolveScopeState(deps.options?.scope, currentValues)
    if (scopeState) {
      fieldScope.value[field.key] = scopeState
    } else {
      delete fieldScope.value[field.key]
    }
  }

  /**
   * Maneja opciones dinámicas de un campo
   */
  async function handleDynamicOptions(field: FieldConfig): Promise<void> {
    const opts = field.dependencies?.options
    if (!opts || !onLoadOptions) return
    // Un campo que solo declara scopes pide sus opciones él mismo (con `optionsParams`): no hay
    // endpoint ni cascada que cargar aquí.
    if (!opts.endpoint && !opts.cascadeFrom && !opts.paramField) return

    let parentValue: unknown = null

    if (opts.cascadeFrom) {
      parentValue = formValues.value[opts.cascadeFrom]
      // Si el padre no tiene valor, no cargar opciones
      if (!hasValue(parentValue)) return
    } else if (opts.paramField) {
      parentValue = formValues.value[opts.paramField]
      if (!hasValue(parentValue)) return
    }

    await onLoadOptions(field.key, opts, parentValue)
  }

  /**
   * Inicializa estados de todos los campos
   */
  function initializeFields(): void {
    const fieldsValue = toValue(fields)

    for (const field of fieldsValue) {
      // Inicializar con valores por defecto
      fieldVisibility.value[field.key] = true
      fieldDisabled.value[field.key] = field.disabled || false
      fieldRequired.value[field.key] = field.required || false

      // Evaluar dependencias iniciales
      updateFieldState(field)

      // Cargar opciones dinámicas iniciales si el padre tiene valor
      if (field.dependencies?.options) {
        void handleDynamicOptions(field)
      }
    }
  }

  /**
   * Callback cuando un campo cambia
   */
  function onFieldChange(fieldKey: string): void {
    refreshDependents(fieldKey, true)
  }

  /**
   * Recalcula los campos que dependen de `fieldKey`. Con `clearValues` en false (hidratación:
   * el campo acaba de aparecer en el formulario, no lo cambió el usuario) no aplica
   * `clearOnChange`, para no borrar valores que vienen del registro.
   */
  function refreshDependents(fieldKey: string, clearValues: boolean): void {
    const dependents = dependencyMap.value.get(fieldKey) || []

    for (const depKey of dependents) {
      const field = getFieldByKey(depKey)
      if (!field) continue

      const deps = field.dependencies
      const debounceTime = deps?.debounce || 0

      // Función de actualización
      const doUpdate = () => {
        // Clear value si está configurado
        if (clearValues && deps?.clearOnChange && onClearValue) {
          onClearValue(depKey)
        }

        // Actualizar estado
        updateFieldState(field)

        // Cargar opciones dinámicas
        if (deps?.options) {
          void handleDynamicOptions(field)
        }
      }

      // Aplicar debounce si está configurado
      if (debounceTime > 0) {
        const existingTimer = debounceTimers.get(depKey)
        if (existingTimer) {
          clearTimeout(existingTimer)
        }
        debounceTimers.set(depKey, setTimeout(doUpdate, debounceTime))
      } else {
        doUpdate()
      }
    }
  }

  /**
   * Verifica si un campo es visible
   */
  function isVisible(fieldKey: string): boolean {
    return fieldVisibility.value[fieldKey] !== false
  }

  /**
   * Verifica si un campo está deshabilitado por dependencias
   */
  function isDisabledByDependency(fieldKey: string): boolean {
    return fieldDisabled.value[fieldKey] === true
  }

  /**
   * Verifica si un campo es requerido por dependencias
   */
  function isRequiredByDependency(fieldKey: string): boolean {
    return fieldRequired.value[fieldKey] === true
  }

  /**
   * Obtiene el estado completo de un campo
   */
  function getFieldState(fieldKey: string): FieldDependencyState {
    return {
      visible: isVisible(fieldKey),
      disabled: isDisabledByDependency(fieldKey),
      required: isRequiredByDependency(fieldKey)
    }
  }

  function getScopeState(fieldKey: string): FieldScopeState | undefined {
    return fieldScope.value[fieldKey]
  }

  function getScopeParams(fieldKey: string): Record<string, unknown> | undefined {
    const params = fieldScope.value[fieldKey]?.params
    if (!params || Object.keys(params).length === 0) return undefined
    return params
  }

  function isScopeSatisfied(fieldKey: string): boolean {
    return fieldScope.value[fieldKey]?.satisfied !== false
  }

  // Cache del valor anterior para detectar cambios
  let previousValues: Record<string, unknown> = {}

  // Watch para cambios en formValues
  watch(
    formValues,
    (newValues) => {
      // Detectar qué campos cambiaron comparando con cache
      for (const key of Object.keys(newValues)) {
        if (!(key in previousValues)) {
          refreshDependents(key, false)
          continue
        }

        // Comparación simple (funciona para primitivos)
        if (newValues[key] !== previousValues[key]) {
          onFieldChange(key)
        }
      }

      // Actualizar cache con copia superficial
      previousValues = { ...newValues }
    },
    { deep: true, immediate: true }
  )

  return {
    initializeFields,
    onFieldChange,
    isVisible,
    isDisabledByDependency,
    isRequiredByDependency,
    getFieldState,
    getScopeState,
    getScopeParams,
    isScopeSatisfied,
    fieldVisibility,
    fieldDisabled,
    fieldRequired,
    fieldScope,
    dependencyMap
  }
}
