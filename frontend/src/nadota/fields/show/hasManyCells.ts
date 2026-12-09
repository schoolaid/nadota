import { FieldType } from '@/modules/nadota/types/FieldType'

const VALID_FIELD_TYPES = new Set<string>(Object.values(FieldType))

/**
 * Tipo de una columna de la tabla de un HasMany en la ficha.
 *
 * Un campo custom (`props.isCustomField` + `componentPath`) trae un `type` propio (p. ej. `qr-code`)
 * que no es un FieldType: leído como texto, la celda mostraba su valor como «[object Object]». Va como
 * CUSTOM_COMPONENT, que carga su `componentPath`. Un tipo desconocido sigue cayendo a texto.
 */
export function hasManyColumnType(attr: { type?: string | null; props?: Record<string, unknown> | null }): FieldType {
  if (attr.props?.isCustomField === true) return FieldType.CUSTOM_COMPONENT
  const type = attr.type ?? ''
  return (VALID_FIELD_TYPES.has(type) ? type : FieldType.TEXT) as FieldType
}

/**
 * Una celda custom sin valor muestra el «—» de cualquier celda vacía, no el estado vacío del
 * componente, que no cabe en la columna.
 */
export function isEmptyCustomCell(type: FieldType, value: unknown): boolean {
  return type === FieldType.CUSTOM_COMPONENT && (value === null || value === undefined)
}
