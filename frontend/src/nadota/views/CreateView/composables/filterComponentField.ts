import { FieldType } from '@/modules/nadota/types/FieldType'
import type { FormFieldConfig } from '../../../types/CreateViewConfig'

/**
 * Handlers que vee-validate mete en `componentField` y que escriben el valor
 * del campo leyendo `event.target.value`.
 *
 * Los tres se descartan siempre. Los componentes de `fields/form/` tienen un
 * único canal de escritura —`update:modelValue`, que CreateView cablea a mano—
 * y ninguno los consume como prop. Dejarlos pasar es lo que rompe: como los
 * componentes tienen un solo root, Vue los instala como listeners DOM sobre él,
 * y cualquier `input`/`change` NATIVO que burbujee desde un control interno
 * termina escribiendo el texto visible encima del valor real.
 *
 * El caso que lo destapó: el `<input>` de búsqueda de FieldBelongsTo muestra la
 * etiqueta de la opción, así que el `change` que dispara el navegador al salir
 * del campo mandaba `plan_id: "Combinado Jazz + Contempo - 4 veces por semana"`
 * en vez del id — y el backend lo escupía como 500 de MySQL.
 */
const NATIVE_VALUE_HANDLERS = ['onUpdate:modelValue', 'onInput', 'onChange'] as const

/**
 * Tipos cuyo valor es un booleano y se lee de `values` en vez del `modelValue`
 * del componentField: ese último no se refresca cuando el valor se setea
 * externamente con `setFieldValue`.
 */
const BOOLEAN_TYPES: FieldType[] = [FieldType.CHECKBOX, FieldType.BOOLEAN]

/**
 * Tipos que envuelven controles nativos cuyo texto visible NO es el valor del
 * campo, y que por lo tanto solo reciben `modelValue` + `onBlur`:
 *
 * - `belongsTo` / `morphTo`: el trigger es un `<input>` que muestra la etiqueta.
 * - `belongsToMany`: SelectAsyncMultiple, mismo input, y el valor es un array.
 * - `array`: el `<input>` sirve para tipear el ítem nuevo, el valor es el array.
 * - `keyValue`: inputs por fila, el valor es el objeto entero.
 * - `custom` / `customComponent`: componente arbitrario, no hay contrato nativo.
 */
const ISOLATED_TYPES: FieldType[] = [
  FieldType.BELONGS_TO,
  FieldType.BELONGS_TO_MANY,
  FieldType.MORPH_TO,
  FieldType.ARRAY,
  FieldType.KEY_VALUE,
  FieldType.CUSTOM,
  FieldType.CUSTOM_COMPONENT,
]

export interface FilterComponentFieldContext {
  /** Valores actuales del formulario. */
  values: Record<string, unknown>

  /** Nombre del recurso, para los campos custom. */
  resourceName?: string

  /** Id del recurso en modo edición, para los campos custom. */
  resourceId?: string | number
}

interface MorphAttributes {
  typeAttribute: string
  idAttribute: string
}

/**
 * Resuelve los dos atributos reales de un morphTo (`*_type` y `*_id`).
 */
export function resolveMorphAttributes(field: FormFieldConfig): MorphAttributes {
  const relation = field.relation as { typeAttribute?: string; idAttribute?: string } | undefined
  const componentProps = field.componentProps as Record<string, string> | undefined

  return {
    typeAttribute:
      relation?.typeAttribute || componentProps?.morphTypeAttribute || `${field.key}_type`,
    idAttribute: relation?.idAttribute || componentProps?.morphIdAttribute || `${field.key}_id`,
  }
}

/**
 * Prepara los atributos que CreateView le pasa al componente de un campo.
 *
 * Siempre quita los handlers de `NATIVE_VALUE_HANDLERS` y deja `onBlur` (que
 * vee-validate necesita para marcar el campo como touched). Según el tipo,
 * además reemplaza el `modelValue` por la forma que espera el componente.
 */
export function filterComponentField(
  componentField: Record<string, unknown>,
  field: FormFieldConfig,
  context: FilterComponentFieldContext,
): Record<string, unknown> {
  const base = { ...componentField }
  for (const handler of NATIVE_VALUE_HANDLERS) {
    delete base[handler]
  }

  const { values } = context
  const isolated = { onBlur: base.onBlur }

  if (field.type === FieldType.MORPH_TO) {
    const { typeAttribute, idAttribute } = resolveMorphAttributes(field)

    return {
      modelValue: {
        type: values[typeAttribute] ?? null,
        id: values[idAttribute] ?? null,
      },
      ...isolated,
    }
  }

  if (field.type === FieldType.BELONGS_TO_MANY) {
    const raw = values[field.key]

    return { modelValue: Array.isArray(raw) ? raw : [], ...isolated }
  }

  if (field.type === FieldType.ARRAY) {
    const raw = values[field.key]

    return { modelValue: Array.isArray(raw) ? raw : [], ...isolated }
  }

  if (field.type === FieldType.KEY_VALUE) {
    const raw = values[field.key]

    return {
      modelValue: raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {},
      ...isolated,
    }
  }

  // Los campos custom cargan sus propios datos: necesitan saber sobre qué
  // recurso están montados y ver el resto del formulario (ej. filtrar por
  // branch_office_id en modo create).
  if (field.type === FieldType.CUSTOM || field.type === FieldType.CUSTOM_COMPONENT) {
    return {
      modelValue: values[field.key] ?? null,
      resourceName: context.resourceName,
      resourceId: context.resourceId,
      formValues: values,
      ...isolated,
    }
  }

  if (ISOLATED_TYPES.includes(field.type)) {
    return { modelValue: values[field.key] ?? null, ...isolated }
  }

  if (BOOLEAN_TYPES.includes(field.type)) {
    return { modelValue: values[field.key], ...isolated }
  }

  // El campo dinámico delega en otro field según el valor de un hermano.
  if (field.type === FieldType.DYNAMIC) {
    return { ...base, formValues: values }
  }

  return base
}
