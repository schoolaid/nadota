import type { ResourceField } from '../interfaces/ResourceField'
import type { ResourceFieldConfig } from '../interfaces/ResourceFieldConfig'
import type { ColumnConfig } from '@/modules/nadota/types/IndexViewConfig'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'

/**
 * Tipo del field para la tabla. La traducción vive en `resolveFieldType` (la misma de show y form).
 */
function getFieldTypeFromConfig(field: { type?: string; component?: string }): FieldType {
  return resolveFieldType(field, FieldMode.INDEX)
}

/**
 * Adapter: Convierte ResourceField (legacy) a ColumnConfig (Nadota)
 *
 * @param resourceField - Campo del sistema legacy
 * @returns Configuración de columna para Nadota
 *
 * @example
 * ```ts
 * const legacyField: ResourceField = {
 *   id: '1',
 *   key: 'name',
 *   label: 'Nombre',
 *   type: 'text',
 *   sortable: true
 * }
 *
 * const nadotaColumn = adaptResourceFieldToColumn(legacyField)
 * // { id: '1', key: 'name', label: 'Nombre', type: FieldType.TEXT, sortable: true }
 * ```
 */
export function adaptResourceFieldToColumn(resourceField: ResourceField): ColumnConfig {
  return {
    // Básicos
    id: resourceField.id,
    key: resourceField.key,
    label: resourceField.label || resourceField.name,

    // Tipo (convertido de legacy a Nadota, priorizando component sobre type)
    type: getFieldTypeFromConfig({ type: resourceField.type, component: resourceField.component }),

    // Placeholder y ayuda
    placeholder: resourceField.placeholder,
    helpText: resourceField.helpText || resourceField.description,
    alert: resourceField.alert,

    // Estados
    required: resourceField.required,
    disabled: resourceField.disabled,
    readonly: resourceField.disabled,

    // Visibilidad
    visibility: {
      index: resourceField.showOnIndex,
      show: resourceField.showOnDetail,
      form: resourceField.showOnCreation || resourceField.showOnUpdate,
      create: resourceField.showOnCreation,
      edit: resourceField.showOnUpdate,
      filter: resourceField.filterable
    },

    // Comportamiento
    sortable: resourceField.sortable,
    searchable: resourceField.searchable,
    filterable: resourceField.filterable,

    // Sort key para API legacy de Resources (formato: attribute.key)
    sortKey: resourceField.sortable ? `${resourceField.attribute}` : undefined,

    // Opciones para selects
    // El backend manda las opciones en `props.options` (Select, CheckboxList, Radio, Status…)
    options: (resourceField.options ?? resourceField.props?.options)?.map(opt => ({
      value: opt.value,
      label: opt.label
    })),

    // Relación (si es belongsTo, morphTo, etc.)
    relation: resourceField.relationType ? {
      resource: resourceField.resource || '',
      keyAttribute: resourceField.relationAttributeKey || 'id',
      labelAttribute: resourceField.relationAttribute || 'name',
      optionsUrl: resourceField.optionsUrl || undefined,
      searchable: resourceField.searchable
    } : undefined,

    // Props adicionales (pasados directamente)
    componentProps: resourceField.props,

    // Metadata
    meta: {
      legacyType: resourceField.type,
      component: resourceField.component
    }
  }
}

/**
 * Adapter bulk: Convierte múltiples ResourceField a ColumnConfig
 *
 * @param resourceFields - Array de campos legacy
 * @param filterIndexOnly - Si solo incluye campos visibles en index
 * @returns Array de configuraciones de columna
 *
 * @example
 * ```ts
 * const legacyFields: ResourceField[] = [...]
 * const nadotaColumns = adaptResourceFieldsToColumns(legacyFields, true)
 * ```
 */
export function adaptResourceFieldsToColumns(
  resourceFields: ResourceField[],
  filterIndexOnly: boolean = true
): ColumnConfig[] {
  let fields = resourceFields

  // Filtrar solo los que deben mostrarse en index
  if (filterIndexOnly) {
    fields = fields.filter(field =>
      field.showOnIndex && field.type !== 'hidden'
    )
  }

  return fields.map(adaptResourceFieldToColumn)
}

// ============================================================================
// Adapters para ResourceFieldConfig (nuevo endpoint /fields)
// ============================================================================

/**
 * Adapter: Convierte ResourceFieldConfig (nuevo endpoint) a ColumnConfig (Nadota)
 *
 * @param fieldConfig - Campo del nuevo endpoint /fields
 * @returns Configuración de columna para Nadota
 *
 * @example
 * ```ts
 * const field: ResourceFieldConfig = {
 *   key: 'name',
 *   label: 'Nombre',
 *   attribute: 'name',
 *   type: 'text',
 *   sortable: true
 * }
 *
 * const nadotaColumn = adaptFieldConfigToColumn(field)
 * ```
 */
export function adaptFieldConfigToColumn(fieldConfig: ResourceFieldConfig): ColumnConfig {
  return {
    // Básicos - usar key como id si no hay id
    id: fieldConfig.key,
    key: fieldConfig.key,
    label: fieldConfig.label,

    // Tipo (convertido a Nadota FieldType, priorizando component sobre type)
    type: getFieldTypeFromConfig({ type: fieldConfig.type, component: fieldConfig.component }),

    // Placeholder y ayuda
    placeholder: fieldConfig.placeholder,
    helpText: fieldConfig.helpText || fieldConfig.description,
    alert: fieldConfig.alert,

    // Estados
    required: fieldConfig.required,
    disabled: fieldConfig.disabled,
    readonly: fieldConfig.disabled,

    // Visibilidad
    visibility: {
      index: fieldConfig.showOnIndex,
      show: fieldConfig.showOnDetail,
      form: fieldConfig.showOnCreation || fieldConfig.showOnUpdate,
      create: fieldConfig.showOnCreation,
      edit: fieldConfig.showOnUpdate,
      filter: fieldConfig.filterable
    },

    // Comportamiento
    sortable: fieldConfig.sortable,
    searchable: fieldConfig.searchable,
    filterable: fieldConfig.filterable,

    // Sort key para API (usa attribute si está definido)
    sortKey: fieldConfig.sortable ? fieldConfig.attribute : undefined,

    // Opciones para selects
    // El backend manda las opciones en `props.options` (Select, CheckboxList, Radio, Status…)
    options: (fieldConfig.options ?? (fieldConfig.props?.options as typeof fieldConfig.options))?.map(opt => ({
      value: opt.value,
      label: opt.label
    })),

    // Relación (si es belongsTo, morphTo, etc.)
    relation: fieldConfig.relationType ? {
      resource: fieldConfig.resource || '',
      keyAttribute: fieldConfig.relationAttributeKey || 'id',
      labelAttribute: fieldConfig.relationAttribute || 'name',
      optionsUrl: fieldConfig.optionsUrl || undefined,
      searchable: fieldConfig.searchable
    } : undefined,

    // Props adicionales
    componentProps: fieldConfig.props as Record<string, unknown>,

    // Metadata
    meta: {
      legacyType: fieldConfig.type,
      component: fieldConfig.component,
      attribute: fieldConfig.attribute
    }
  }
}

/**
 * Adapter bulk: Convierte múltiples ResourceFieldConfig a ColumnConfig
 *
 * @param fieldConfigs - Array de campos del nuevo endpoint /fields
 * @param filterIndexOnly - Si solo incluye campos visibles en index
 * @returns Array de configuraciones de columna
 *
 * @example
 * ```ts
 * const fields: ResourceFieldConfig[] = [...]
 * const nadotaColumns = adaptFieldConfigsToColumns(fields, true)
 * ```
 */
export function adaptFieldConfigsToColumns(
  fieldConfigs: ResourceFieldConfig[],
  filterIndexOnly: boolean = true
): ColumnConfig[] {
  let fields = fieldConfigs

  // Filtrar solo los que deben mostrarse en index
  if (filterIndexOnly) {
    fields = fields.filter(field =>
      field.showOnIndex !== false && field.type !== 'hidden'
    )
  }

  return fields.map(adaptFieldConfigToColumn)
}
