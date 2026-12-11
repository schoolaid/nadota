import { describe, expect, it } from 'vitest'
import { FieldType } from '@/modules/nadota/types/FieldType'
import { hasManyColumnType, isEmptyCustomCell } from '../hasManyCells'

describe('columnas de un HasMany en la ficha', () => {
  it('un campo custom es CUSTOM_COMPONENT aunque su type no sea un FieldType (antes «[object Object]»)', () => {
    expect(hasManyColumnType({ type: 'qr-code', props: { isCustomField: true, componentPath: '/src/x/QrCode' } })).toBe(
      FieldType.CUSTOM_COMPONENT,
    )
  })

  it('un type conocido se respeta y uno desconocido cae a texto', () => {
    expect(hasManyColumnType({ type: 'currency' })).toBe(FieldType.CURRENCY)
    expect(hasManyColumnType({ type: 'qr-code' })).toBe(FieldType.TEXT)
    expect(hasManyColumnType({})).toBe(FieldType.TEXT)
  })

  it('una celda custom sin valor es «—»; con valor, o de otro tipo, no', () => {
    expect(isEmptyCustomCell(FieldType.CUSTOM_COMPONENT, null)).toBe(true)
    expect(isEmptyCustomCell(FieldType.CUSTOM_COMPONENT, undefined)).toBe(true)
    expect(isEmptyCustomCell(FieldType.CUSTOM_COMPONENT, { png: 'x' })).toBe(false)
    expect(isEmptyCustomCell(FieldType.TEXT, null)).toBe(false)
  })
})
