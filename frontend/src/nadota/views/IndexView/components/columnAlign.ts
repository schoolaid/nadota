import type { ColumnConfig } from '@/modules/nadota/types/IndexViewConfig'
import { FieldType } from '@/modules/nadota/types/FieldType'

/** Tipos de field cuyo valor es una cantidad: van a la derecha y con cifras tabulares. */
const NUMERIC_TYPES: ReadonlySet<string> = new Set([
  FieldType.NUMBER,
  FieldType.CURRENCY,
  FieldType.PERCENTAGE,
])

/**
 * Una columna es numérica si su field es number/currency/percentage (señal del esquema) o si
 * el consumidor la alineó a la derecha; un align left/center explícito gana sobre el tipo.
 */
export function isNumericColumn(column: Pick<ColumnConfig, 'type' | 'align'>): boolean {
  // Un align explícito (left/center) gana sobre el tipo
  if (column.align) return column.align === 'right'
  return NUMERIC_TYPES.has(column.type)
}
