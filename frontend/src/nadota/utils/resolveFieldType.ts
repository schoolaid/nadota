import { FieldMode, FieldType } from '@/modules/nadota/types/FieldType'

/**
 * Lo mínimo que hace falta de un field del API para saber qué componente pintar.
 * Vale para fields de recursos (`ResourceField`) y de acciones (`ApiActionField`).
 */
export interface FieldTypeSource {
  type?: string | null
  component?: string | null
  relationType?: string | null
  props?: { isCustomField?: boolean; relationType?: string | null; isImage?: boolean; multiple?: boolean } | null
}

/**
 * `type` del API → `FieldType`. El backend (`schoolaid/nadota`, `Enums/FieldType.php`) manda
 * camelCase y algún snake_case (`checkbox_list`); el enum del front usa además kebab en un par de
 * casos (`key-value`). Se aceptan las tres grafías.
 */
const TYPE_ALIASES: Record<string, FieldType> = {
  checkbox_list: FieldType.CHECKBOX_LIST,
  'checkbox-list': FieldType.CHECKBOX_LIST,
  'select-multiple': FieldType.SELECT_MULTIPLE,
  keyValue: FieldType.KEY_VALUE,
  key_value: FieldType.KEY_VALUE,
  'rich-text': FieldType.RICH_TEXT,
  'belongs-to': FieldType.BELONGS_TO,
  'belongs-to-many': FieldType.BELONGS_TO_MANY,
  'has-one': FieldType.HAS_ONE,
  'has-many': FieldType.HAS_MANY,
  'morph-to': FieldType.MORPH_TO,
}

const VALID_TYPES = new Set<string>(Object.values(FieldType))

/**
 * `component` del API que manda sobre el `type`: el backend usa el mismo `type` para varios fields
 * y los distingue por componente (p. ej. `Exists` manda `type: 'boolean'` + `FieldExists`).
 */
const COMPONENT_TYPES: Record<string, FieldType> = {
  FieldExists: FieldType.EXISTS,
  FieldCheckboxList: FieldType.CHECKBOX_LIST,
}

/** Relaciones que en el detalle tienen componente propio aunque el `type` sea genérico. */
const SHOW_RELATION_TYPES = new Set<FieldType>([
  FieldType.BELONGS_TO,
  FieldType.BELONGS_TO_MANY,
  FieldType.HAS_ONE,
  FieldType.HAS_MANY,
  FieldType.HAS_MANY_THROUGH,
  FieldType.MORPH_TO,
  FieldType.MORPH_MANY,
  FieldType.MORPH_TO_MANY,
  FieldType.MORPHED_BY_MANY,
])

export interface ResolveFieldTypeOptions {
  /**
   * Componentes extra que mandan sobre el `type` (p. ej. los `showFields` que la app pasa en
   * `createNadota`).
   */
  components?: Record<string, FieldType>
}

function normalizeType(raw: string | null | undefined): FieldType | null {
  if (!raw) return null
  if (TYPE_ALIASES[raw]) return TYPE_ALIASES[raw]
  if (VALID_TYPES.has(raw)) return raw as FieldType
  return null
}

/**
 * Traduce un field del API al `FieldType` que usa `useFieldLoader`, igual para todas las vistas.
 *
 * Orden: field custom (`props.isCustomField`) → `component` conocido → (solo show) `relationType`
 * → `type` → TEXT.
 *
 * - En **show** el `relationType` manda porque `MorphToMany`/`MorphedByMany` llegan como
 *   `belongsToMany` y `HasManyThrough` como `hasMany`, y el detalle tiene un componente para cada una.
 * - En **form** e **index** se ignora: el form de `belongsToMany` cubre las variantes morph y no
 *   existen `fields/form/FieldMorphToMany.vue` ni similares.
 * - Un field custom es `CUSTOM` en form y `CUSTOM_COMPONENT` en show; en index se pinta por su `type`.
 */
export function resolveFieldType(
  field: FieldTypeSource,
  mode: FieldMode,
  options: ResolveFieldTypeOptions = {},
): FieldType {
  if (field.props?.isCustomField === true) {
    if (mode === FieldMode.FORM) return FieldType.CUSTOM
    if (mode === FieldMode.SHOW) return FieldType.CUSTOM_COMPONENT
  }

  if (field.component) {
    const fromComponent = options.components?.[field.component] ?? COMPONENT_TYPES[field.component]
    if (fromComponent) return fromComponent
  }

  if (mode === FieldMode.SHOW) {
    const relation = normalizeType(field.relationType ?? field.props?.relationType)
    if (relation && SHOW_RELATION_TYPES.has(relation)) return relation
  }

  const type = normalizeType(field.type) ?? typeFromComponentName(field.component) ?? FieldType.TEXT

  // `Image` del paquete llega como `file` + `props.isImage` (su constructor no pasa el tipo a `File`).
  // Detalle y lista ya pintan la miniatura con `FieldFile`; el form necesita `FieldImage` para la
  // vista previa y para quitar la imagen guardada.
  if (mode === FieldMode.FORM && type === FieldType.FILE && field.props?.isImage === true) return FieldType.IMAGE

  // `Select::multiple()` sigue mandando `type: 'select'` con `props.multiple`: el valor es una lista,
  // que FieldSelect (de un valor) no sabe editar ni mostrar (Select-3).
  if (type === FieldType.SELECT && field.props?.multiple === true) return FieldType.SELECT_MULTIPLE

  return type
}

/** `FieldDateTime`, `FieldKeyValue`… → el FieldType de mismo nombre (sin distinguir mayúsculas). */
const TYPES_BY_COMPONENT_NAME = new Map<string, FieldType>(
  Object.values(FieldType).map((type) => [`field${type.replace(/[-_]/g, '').toLowerCase()}`, type]),
)

function typeFromComponentName(component: string | null | undefined): FieldType | null {
  if (!component) return null
  return TYPES_BY_COMPONENT_NAME.get(component.toLowerCase()) ?? null
}
