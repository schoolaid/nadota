import type { DateValue } from '@internationalized/date'
import { useI18n } from 'vue-i18n'
import type {
  FilterFieldConfig,
  FiltersObject,
  FilterLocation,
  DateOutputFormat,
  VisibilityCondition,
  MultipleVisibilityConditions,
} from '../types'

/**
 * Obtiene los campos de filtro por ubicación
 */
export function getFieldsByLocation(
  fields: FilterFieldConfig[],
  location: FilterLocation
): FilterFieldConfig[] {
  return fields.filter(
    (field) => field.location === location && (field.visible ?? true)
  )
}

/**
 * Obtiene los campos de filtros rápidos
 */
export function getQuickFilters(fields: FilterFieldConfig[]): FilterFieldConfig[] {
  return getFieldsByLocation(fields, 'quick')
}

/**
 * Obtiene los campos de filtros avanzados
 */
export function getAdvancedFilters(fields: FilterFieldConfig[]): FilterFieldConfig[] {
  return getFieldsByLocation(fields, 'advanced')
}

/**
 * Cuenta cuántos filtros están activos
 */
export function countActiveFilters(
  filters: FiltersObject,
  fields: FilterFieldConfig[]
): number {
  let count = 0

  for (const field of fields) {
    if (field.type === 'dateRange') {
      // Para dateRange, contar ambas fechas como un solo filtro activo
      const fromValue = filters[field.keyFrom]
      const toValue = filters[field.keyTo]
      if (fromValue || toValue) {
        count++
      }
    } else {
      const value = filters[field.key]
      if (isFilterActive(value)) {
        count++
      }
    }
  }

  return count
}

/**
 * Verifica si un filtro tiene un valor activo
 */
export function isFilterActive(value: any): boolean {
  if (value === undefined || value === null || value === '' || value === false) {
    return false
  }

  if (Array.isArray(value)) {
    return value.length > 0
  }

  return true
}

/**
 * Verifica si hay algún filtro activo
 */
export function hasActiveFilters(
  filters: FiltersObject,
  fields: FilterFieldConfig[]
): boolean {
  return countActiveFilters(filters, fields) > 0
}

/**
 * Limpia todos los filtros
 */
export function clearAllFilters(
  filters: FiltersObject,
  fields: FilterFieldConfig[]
): FiltersObject {
  const clearedFilters: FiltersObject = { ...filters }

  for (const field of fields) {
    if (field.type === 'dateRange') {
      clearedFilters[field.keyFrom] = undefined
      clearedFilters[field.keyTo] = undefined
    } else {
      clearedFilters[field.key] = undefined
    }
  }

  return clearedFilters
}

/**
 * Aplica transformación a un valor si está definida en la configuración
 */
export function transformValue(value: any, field: FilterFieldConfig): any {
  if (field.transform) {
    return field.transform(value)
  }
  return value
}

/**
 * Valida un valor según la configuración del campo
 */
export function validateField(value: any, field: FilterFieldConfig): boolean | string {
  const { t } = useI18n()
  
  // Validación de requerido
  if (field.required && !isFilterActive(value)) {
    return `${field.label} ${t('nadota.validationRequired')}`
  }

  // Validación personalizada
  if (field.validate) {
    return field.validate(value)
  }

  // Validaciones específicas por tipo
  switch (field.type) {
    case 'text':
      if (value && field.minLength && value.length < field.minLength) {
        return `${field.label} ${t('nadota.validationMinLength', { count: field.minLength })}`
      }
      if (value && field.maxLength && value.length > field.maxLength) {
        return `${field.label} ${t('nadota.validationMaxLength', { count: field.maxLength })}`
      }
      break

    case 'number':
      if (value !== undefined && value !== null) {
        if (field.min !== undefined && value < field.min) {
          return `${field.label} ${t('nadota.validationMinValue', { value: field.min })}`
        }
        if (field.max !== undefined && value > field.max) {
          return `${field.label} ${t('nadota.validationMaxValue', { value: field.max })}`
        }
      }
      break

    case 'selectMultiple':
    case 'selectAsyncMultiple':
      if (value && Array.isArray(value) && field.maxSelections && value.length > field.maxSelections) {
        return `${field.label} ${t('nadota.validationMaxSelections', { count: field.maxSelections })}`
      }
      break

    case 'tags':
      if (value && Array.isArray(value) && field.maxTags && value.length > field.maxTags) {
        return `${field.label} ${t('nadota.validationMaxTags', { count: field.maxTags })}`
      }
      break
  }

  return true
}

/**
 * Valida todos los campos y retorna errores
 */
export function validateAllFields(
  filters: FiltersObject,
  fields: FilterFieldConfig[]
): Record<string, string> {
  const errors: Record<string, string> = {}

  for (const field of fields) {
    const value = filters[field.key]
    const validationResult = validateField(value, field)

    if (typeof validationResult === 'string') {
      errors[field.key] = validationResult
    }
  }

  return errors
}

/**
 * Normaliza un valor para que sea compatible con el tipo esperado
 */
export function normalizeValue(value: any, field: FilterFieldConfig): any {
  // Si el valor es null o undefined, dejarlo así
  if (value === null || value === undefined || value === '') {
    return undefined
  }

  switch (field.type) {
    case 'number':
      const num = Number(value)
      return isNaN(num) ? undefined : num

    case 'selectMultiple':
    case 'selectAsyncMultiple':
    case 'tags':
      // Asegurar que sea un array
      if (!Array.isArray(value)) {
        return value ? [value] : []
      }
      return value

    case 'checkbox':
      return Boolean(value)

    default:
      return value
  }
}

/**
 * Formatea un DateValue a string según el formato especificado
 */
export function formatDateValue(date: DateValue | string | undefined | null, format: DateOutputFormat = 'object'): any {
  if (!date) return undefined

  // Si ya es un string, verificar si está en el formato correcto y retornarlo
  if (typeof date === 'string') {
    // Validar formato ISO (YYYY-MM-DD)
    const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/
    if (isoDatePattern.test(date)) {
      // Ya está formateado correctamente, retornarlo tal cual
      return date
    }
    // Si no es un formato válido, retornar undefined
    return undefined
  }

  // Si el formato es 'object', devolver el DateValue tal cual
  if (format === 'object') {
    return date
  }

  // Formatear según el tipo especificado
  const year = date.year
  const month = String(date.month).padStart(2, '0')
  const day = String(date.day).padStart(2, '0')

  switch (format) {
    case 'iso':
    case 'YYYY-MM-DD':
      return `${year}-${month}-${day}`

    case 'datetime-local':
      // Para datetime-local, necesitamos incluir la hora
      // Por ahora asumimos medianoche si solo tenemos fecha
      return `${year}-${month}-${day}T00:00`

    default:
      return date
  }
}

/**
 * Formatea una fecha/hora string según el formato especificado
 */
export function formatDateTimeValue(dateTime: string | undefined | null, format: DateOutputFormat = 'datetime-local'): any {
  if (!dateTime) return undefined

  // Si el formato es object, intentar parsear (aunque datetime usa strings nativamente)
  if (format === 'object') {
    return dateTime
  }

  // Para datetime-local, ya está en el formato correcto
  if (format === 'datetime-local') {
    return dateTime
  }

  // Para ISO, convertir de datetime-local a ISO
  if (format === 'iso' || format === 'YYYY-MM-DD') {
    // Tomar solo la parte de fecha de un datetime-local
    return dateTime.split('T')[0]
  }

  return dateTime
}

/**
 * Evalúa una condición de visibilidad simple
 */
export function evaluateVisibilityCondition(
  condition: VisibilityCondition,
  filters: FiltersObject
): boolean {
  const fieldValue = filters[condition.field]

  switch (condition.operator) {
    case 'equals':
      return fieldValue === condition.value

    case 'notEquals':
      return fieldValue !== condition.value

    case 'in':
      if (!Array.isArray(condition.value)) {
        console.warn(`visibleWhen operator 'in' requires value to be an array`)
        return false
      }
      return condition.value.includes(fieldValue)

    case 'notIn':
      if (!Array.isArray(condition.value)) {
        console.warn(`visibleWhen operator 'notIn' requires value to be an array`)
        return false
      }
      return !condition.value.includes(fieldValue)

    case 'truthy':
      return !!fieldValue

    case 'falsy':
      return !fieldValue

    case 'isEmpty':
      if (fieldValue === null || fieldValue === undefined || fieldValue === '') {
        return true
      }
      if (Array.isArray(fieldValue)) {
        return fieldValue.length === 0
      }
      return false

    case 'isNotEmpty':
      if (fieldValue === null || fieldValue === undefined || fieldValue === '') {
        return false
      }
      if (Array.isArray(fieldValue)) {
        return fieldValue.length > 0
      }
      return true

    case 'greaterThan':
      if (typeof fieldValue !== 'number' || typeof condition.value !== 'number') {
        return false
      }
      return fieldValue > condition.value

    case 'lessThan':
      if (typeof fieldValue !== 'number' || typeof condition.value !== 'number') {
        return false
      }
      return fieldValue < condition.value

    case 'contains':
      if (!Array.isArray(fieldValue)) {
        return false
      }
      return fieldValue.includes(condition.value)

    case 'custom':
      if (typeof condition.customFn !== 'function') {
        console.warn(`visibleWhen operator 'custom' requires customFn to be a function`)
        return false
      }
      return condition.customFn(fieldValue, filters)

    default:
      console.warn(`Unknown visibleWhen operator: ${condition.operator}`)
      return false
  }
}

/**
 * Evalúa múltiples condiciones de visibilidad con lógica AND/OR
 */
export function evaluateMultipleConditions(
  multipleConditions: MultipleVisibilityConditions,
  filters: FiltersObject
): boolean {
  const results = multipleConditions.conditions.map((condition) =>
    evaluateVisibilityCondition(condition, filters)
  )

  if (multipleConditions.logic === 'AND') {
    return results.every((result) => result === true)
  } else if (multipleConditions.logic === 'OR') {
    return results.some((result) => result === true)
  }

  return false
}

/**
 * Determina si un campo debe ser visible según su configuración
 */
export function isFieldVisible(field: FilterFieldConfig, filters: FiltersObject): boolean {
  // Si tiene visible=false estático, ocultar siempre
  if (field.visible === false) {
    return false
  }

  // Si no tiene visibleWhen, mostrar (considerando visible estático)
  if (!field.visibleWhen) {
    return field.visible !== false // true por defecto
  }

  // Evaluar visibleWhen
  const visibleWhen = field.visibleWhen

  // Si es un objeto con 'logic', son múltiples condiciones
  if ('logic' in visibleWhen) {
    return evaluateMultipleConditions(visibleWhen, filters)
  }

  // Si no, es una condición simple
  return evaluateVisibilityCondition(visibleWhen, filters)
}

/**
 * Filtra los campos según su visibilidad y ubicación
 */
export function getVisibleFieldsByLocation(
  fields: FilterFieldConfig[],
  location: FilterLocation,
  filters: FiltersObject
): FilterFieldConfig[] {
  return fields.filter(
    (field) => field.location === location && isFieldVisible(field, filters)
  )
}

/**
 * Agrega a la URL de opciones de un select dependiente los valores de `filtersToSend` (los que
 * tengan valor). Devuelve `null` si ninguno tiene valor, para que quien llama decida (vacío si el
 * filtro no es opcional, la URL base si lo es).
 */
export function appendFiltersToSend(
  baseUrl: string,
  filtersToSend: string[],
  allFilters: Record<string, unknown>,
): string | null {
  const params = new URLSearchParams()

  for (const key of filtersToSend) {
    const value = allFilters[key]
    if (value !== undefined && value !== null && value !== '') params.append(key, String(value))
  }

  const query = params.toString()
  if (!query) return null

  return `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}${query}`
}
