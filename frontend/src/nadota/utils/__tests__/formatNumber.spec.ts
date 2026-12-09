import { describe, expect, it } from 'vitest'
import { formatNumber } from '../formatNumber'

describe('formatNumber', () => {
  it('usa punto decimal y coma de miles', () => {
    expect(formatNumber(12.5)).toBe('12.5')
    expect(formatNumber('1234.5')).toBe('1,234.5')
    expect(formatNumber(1234)).toBe('1,234')
  })

  it('muestra el cero y no recorta decimales comunes', () => {
    expect(formatNumber(0)).toBe('0')
    expect(formatNumber('0.0625')).toBe('0.0625')
  })

  it('devuelve null sin número', () => {
    expect(formatNumber(null)).toBeNull()
    expect(formatNumber('')).toBeNull()
    expect(formatNumber('abc')).toBeNull()
  })
})
