import { describe, expect, it } from 'vitest'
import { codeValue } from '../codeValue'

describe('codeValue', () => {
  it('deja el texto como viene', () => {
    expect(codeValue('<?xml version="1.0"?><dte/>')).toBe('<?xml version="1.0"?><dte/>')
    expect(codeValue(5)).toBe('5')
  })

  // Antes «[object Object]» en la ficha, y el form lo guardaba encima de los datos
  it('muestra un objeto o una lista como JSON con sangría', () => {
    expect(codeValue({ first_name: 'Ana' })).toBe('{\n  "first_name": "Ana"\n}')
    expect(codeValue([{ item_inventory_id: 13, quantity: 1 }])).toBe('[\n  {\n    "item_inventory_id": 13,\n    "quantity": 1\n  }\n]')
  })

  it('vacío es null', () => {
    expect(codeValue(null)).toBeNull()
    expect(codeValue(undefined)).toBeNull()
    expect(codeValue('')).toBeNull()
  })
})
