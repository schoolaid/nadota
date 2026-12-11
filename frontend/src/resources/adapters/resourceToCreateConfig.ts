import type { Resource } from '../interfaces/Resource'
import type { ResourceField } from '../interfaces/ResourceField'
import type { CreateViewConfig, FormFieldConfig } from '@/modules/nadota/views/CreateView'
import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'
import { resolveFieldType } from '@/modules/nadota/utils/resolveFieldType'
import type { FieldValue } from '@/modules/nadota/types/FieldConfig'

/** Un tipo de un MorphTo como lo manda el API en `props.morphTypes` */
interface MorphTypeProp {
  value?: string
  type?: string
  label: string
  resource?: string
  optionsUrl?: string
}

function getFieldType(field: ResourceField): FieldType {
  return resolveFieldType(field, FieldMode.FORM)
}

/** Fields cuyo control y schema trabajan con texto. */
const TEXT_TYPES = new Set<FieldType>([
  FieldType.TEXT,
  FieldType.TEXTAREA,
  FieldType.EMAIL,
  FieldType.URL,
  FieldType.PASSWORD,
])

/** Fields de opciones cuyo backend puede devolver la opción entera en vez del valor. */
const OPTION_TYPES = new Set<FieldType>([FieldType.STATUS, FieldType.SELECT, FieldType.SELECT_MULTIPLE, FieldType.RADIO])

const isOptionObject = (v: unknown): v is { value: unknown } =>
  typeof v === 'object' && v !== null && !Array.isArray(v) && 'value' in v

/**
 * Status `->withStatus()` y Select `->withLabel()` devuelven `{value, label, …}` (o un array de
 * esos). El form trabaja con el valor: con el objeto entero mandaba `status[value]`,
 * `status[color]`… y el backend respondía 422 («debe ser texto») en cualquier edición.
 */
function unwrapOptionValue<T>(type: FieldType, value: T): T | unknown {
  if (!OPTION_TYPES.has(type)) return value
  if (isOptionObject(value)) return value.value
  if (Array.isArray(value)) return value.map((v) => (isOptionObject(v) ? v.value : v))
  return value
}

/** `max:N` de un campo de texto = largo máximo; en number/currency `max` es un valor y no aplica. */
function maxLengthFromRules(type: FieldType, rules: unknown): number | undefined {
  if (!TEXT_TYPES.has(type) || !Array.isArray(rules)) return undefined
  const rule = rules.find((r): r is string => typeof r === 'string' && /^max:\d+$/.test(r))
  return rule ? Number(rule.slice(4)) : undefined
}

/**
 * Un Input sobre una columna numérica llega con número (p. ej. `number: 42` en bancos). El input lo
 * muestra igual, pero el schema valida texto y rechazaba el form entero con «Valor no válido».
 */
function normalizeTextValue<T>(type: FieldType, value: T): T | string {
  return TEXT_TYPES.has(type) && typeof value === 'number' ? String(value) : value
}

/**
 * Convierte un ResourceField a FormFieldConfig de nadota
 */
export function resourceFieldToFormField(field: ResourceField): FormFieldConfig {
  const fieldType = getFieldType(field)

  // Extraer valor inicial
  let defaultValue: unknown = null
  if (field.value !== undefined && field.value !== null) {
    // Para morphTo, mantener el objeto completo (useCreateForm extrae type e id)
    if (field.type === 'morphTo' || field.relationType === 'morphTo') {
      defaultValue = field.value
    } else if (typeof field.value === 'object' && 'key' in field.value) {
      // BelongsTo - usar el key como valor
      defaultValue = field.value.key
    } else {
      defaultValue = field.value
    }
  }

  // Construir opciones si existen
  const options = field.options || field.props?.options || []

  // Construir configuración de relación
  let relation = undefined
  if (field.relationType === 'belongsTo' || fieldType === FieldType.BELONGS_TO) {
    relation = {
      resource: field.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'name',
      optionsUrl: field.optionsUrl || undefined,
      searchable: true,
    }
  } else if (field.relationType === 'morphTo' || fieldType === FieldType.MORPH_TO) {
    // Mapear morphTypes con sus optionsUrl
    const morphTypes = ((field.props?.morphTypes as MorphTypeProp[] | undefined) || []).map(
      (mt: MorphTypeProp) => ({
        type: mt.value || mt.type || '',
        value: mt.value || mt.type || '',
        label: mt.label,
        resource: mt.resource || '',
        optionsUrl: mt.optionsUrl || undefined,
      }),
    )

    relation = {
      resource: field.resource || '',
      keyAttribute: field.relationAttributeKey || 'id',
      labelAttribute: field.relationAttribute || 'name',
      optionsUrl: (field.props?.baseOptionsUrl as string | undefined) || field.optionsUrl || undefined,
      typeAttribute: (field.props?.morphTypeAttribute as string | undefined) || 'type',
      idAttribute: (field.props?.morphIdAttribute as string | undefined) || 'id',
      types: morphTypes,
    }
  } else if (field.relationType === 'belongsToMany' || fieldType === FieldType.BELONGS_TO_MANY) {
    relation = {
      resource: field.props?.resource || '',
      keyAttribute: 'id',
      labelAttribute: 'name',
      optionsUrl: field.props?.urls?.options || field.optionsUrl || undefined,
      multiple: true,
    }
  }

  // Construir configuración de archivo
  let file = undefined
  if (fieldType === FieldType.FILE || fieldType === FieldType.IMAGE) {
    file = {
      multiple: field.props?.multiple || false,
      accept: field.props?.acceptedTypes as string[] | undefined,
      maxSize: field.props?.maxSize as number | undefined,
      showPreview: field.props?.showPreview !== false,
      previewSize: field.props?.previewSize as 'sm' | 'md' | 'lg' | undefined,
      dimensions:
        field.props?.maxImageWidth || field.props?.maxImageHeight
          ? {
              width: field.props?.maxImageWidth as number,
              height: field.props?.maxImageHeight as number,
            }
          : undefined,
    }
  }

  const formField: FormFieldConfig = {
    id: field.id || field.attribute || field.key,
    key: field.attribute || field.key,
    label: field.label,
    type: fieldType,
    component: field.component || undefined,
    value: normalizeTextValue(fieldType, unwrapOptionValue(fieldType, defaultValue)) as FieldValue,
    placeholder: field.placeholder || undefined,
    helpText: field.helpText || field.description || undefined,
    alert: field.alert || undefined,
    required: field.required || field.rules?.includes('required'),
    disabled: field.disabled,
    // El backend descarta al guardar los fields `->readonly()`: el form los muestra deshabilitados.
    readonly: field.readonly === true,
    visibility: {
      index: field.showOnIndex,
      show: field.showOnDetail,
      form: field.showOnCreation || field.showOnUpdate,
      create: field.showOnCreation,
      edit: field.showOnUpdate,
    },
    sortable: field.sortable,
    searchable: field.searchable,
    filterable: field.filterable,
    options:
      options.length > 0
        ? options.map((opt) => ({
            value: opt.value,
            label: opt.label,
          }))
        : undefined,
    relation,
    file,
    componentProps: {
      ...field.props,
      optionsUrl: field.optionsUrl,
      // El input corta donde corta el backend, en vez de enterarse al guardar (422)
      maxLength: maxLengthFromRules(fieldType, field.rules),
      // Para BelongsToMany, incluir pivotFields
      pivotFields: field.pivotFields || field.props?.pivotFields,
    },
    // Dependencias del campo (visibility, disabled, required, options dinámicas, etc.)
    dependencies: field.dependencies,
    // URL para cargar opciones dinámicas
    optionsUrl: field.optionsUrl || undefined,
  }

  return formField
}

/**
 * Convierte un Resource completo a CreateViewConfig de nadota
 */
export function resourceToCreateConfig(
  resource: Resource,
  options: {
    onSubmit?: (values: Record<string, unknown>) => void | Promise<void>
    onCancel?: () => void
    onSuccess?: () => void
    onError?: (error: unknown) => void
    submitText?: string
    cancelText?: string
    columns?: 1 | 2 | 3 | 4
    mode?: 'create' | 'update'
  } = {},
): CreateViewConfig {
  const mode = options.mode ?? 'create'

  // Collect values from show-only fields so that when the same key appears as a form
  // field with value: null we can backfill the saved value (happens in update mode).
  const showOnlyValues = new Map<string, unknown>()
  for (const field of resource.attributes) {
    const isShowOnly =
      mode === 'update' ? field.showOnUpdate === false : field.showOnCreation === false
    if (isShowOnly && field.value != null) {
      showOnlyValues.set(field.attribute || field.key, field.value)
    }
  }

  // Filtrar campos que deben mostrarse según el modo
  const visibleFields = resource.attributes.filter((field) => {
    if (field.type === FieldType.HIDDEN) return false

    const hidden = mode === 'update' ? field.showOnUpdate === false : field.showOnCreation === false
    if (hidden) return false

    // Excluir relaciones paginadas (se manejan en Show con attach/detach)
    if ((field.type === 'hasMany' || field.type === 'belongsToMany') && field.props) {
      const props =
        typeof field.props === 'object' && !Array.isArray(field.props) ? field.props : null
      if (props?.paginated === true && props?.paginationUrl) {
        return false
      }
    }

    return true
  })

  // Convertir campos y backfill valores desde show-only companions cuando value es null
  const fields = visibleFields.map((field) => {
    const formField = resourceFieldToFormField(field)
    if (formField.value == null && showOnlyValues.has(formField.key)) {
      formField.value = showOnlyValues.get(formField.key) as FieldValue
    }
    // En el alta el API no manda `value`: el valor inicial que declara el backend
    // (`->default(...)`) viene en `default`. En la edición manda lo guardado, salvo un Lookup:
    // nunca se guarda (value siempre null) y el backend lo siembra con `default`
    // (`defaultFromAttribute`/`defaultUsing`) para que el scope arranque resuelto.
    const usesDefault = mode === 'create' || formField.type === FieldType.LOOKUP
    if (usesDefault && formField.value == null && field.default != null) {
      formField.value = normalizeTextValue(formField.type, field.default) as FieldValue
    }
    return formField
  })

  return {
    fields,
    columns: options.columns || 1,
    footer: {
      submitText: options.submitText || 'create',
      cancelText: options.cancelText || 'cancel',
      showCancel: true,
      showReset: false,
      align: 'right',
    },
    onSubmit: options.onSubmit,
    onCancel: options.onCancel,
    onSuccess: options.onSuccess,
    onError: options.onError,
  }
}

/**
 * Hook para usar el adapter de forma reactiva
 */
export function useResourceToCreateConfig() {
  return {
    resourceFieldToFormField,
    resourceToCreateConfig,
  }
}
