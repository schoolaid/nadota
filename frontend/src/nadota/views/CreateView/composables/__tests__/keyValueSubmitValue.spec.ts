import { describe, expect, it } from 'vitest'
import { keyValueSubmitValue } from '../keyValueSubmitValue'

describe('keyValueSubmitValue', () => {
  // FormData lo mandaba como '{}' y 1.3.0 lo guardaba como el string "{}"
  it('sin pares va vacío', () => {
    expect(keyValueSubmitValue({})).toBe('')
  })

  it('con pares, null o texto va tal cual', () => {
    expect(keyValueSubmitValue({ si: 'Sí' })).toEqual({ si: 'Sí' })
    expect(keyValueSubmitValue(null)).toBeNull()
    expect(keyValueSubmitValue('{"a":1}')).toBe('{"a":1}')
  })
})
