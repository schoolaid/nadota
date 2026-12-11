import { describe, expect, it } from 'vitest'
import { isUntouchedJsonCode } from '../untouchedJsonCode'

const initial = { first_name: 'Edwin', last_name: 'Sandoval' }

describe('isUntouchedJsonCode', () => {
  it('reconoce el JSON sin tocar de una columna JSON', () => {
    expect(isUntouchedJsonCode('{\n  "first_name": "Edwin",\n  "last_name": "Sandoval"\n}', initial)).toBe(true)
  })

  it('lo editado sí se manda', () => {
    expect(isUntouchedJsonCode('{\n  "first_name": "Ana",\n  "last_name": "Sandoval"\n}', initial)).toBe(false)
    expect(isUntouchedJsonCode('', initial)).toBe(false)
  })

  it('un Code de texto (XML, código) siempre se manda', () => {
    expect(isUntouchedJsonCode('<dte/>', '<dte/>')).toBe(false)
    expect(isUntouchedJsonCode('', null)).toBe(false)
  })
})
