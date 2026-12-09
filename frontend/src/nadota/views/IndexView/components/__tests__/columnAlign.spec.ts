import { describe, expect, it } from 'vitest'
import { FieldType } from '@/modules/nadota/types/FieldType'
import { isNumericColumn } from '../columnAlign'

describe('isNumericColumn', () => {
  it.each([FieldType.NUMBER, FieldType.CURRENCY, FieldType.PERCENTAGE])('%s es numérica', (type) => {
    expect(isNumericColumn({ type })).toBe(true)
  })
  it('align right sobre texto', () => {
    expect(isNumericColumn({ type: FieldType.TEXT, align: 'right' })).toBe(true)
  })
  it('texto plano no es numérico', () => {
    expect(isNumericColumn({ type: FieldType.TEXT })).toBe(false)
  })
  it('align center gana sobre NUMBER', () => {
    expect(isNumericColumn({ type: FieldType.NUMBER, align: 'center' })).toBe(false)
  })
  it('align left gana sobre CURRENCY', () => {
    expect(isNumericColumn({ type: FieldType.CURRENCY, align: 'left' })).toBe(false)
  })
})
