import { describe, expect, it } from 'vitest'
import { formatPercentage } from '../formatPercentage'

describe('formatPercentage', () => {
  it('muestra el número guardado sin convertirlo (12.5 → 12.5)', () => {
    expect(formatPercentage(12.5)).toBe('12.5')
    expect(formatPercentage(100)).toBe('100')
    expect(formatPercentage(0)).toBe('0')
  })

  it('acepta el decimal de BD como texto', () => {
    expect(formatPercentage('12.50')).toBe('12.5')
  })

  it('respeta los decimales del field (props.decimals)', () => {
    expect(formatPercentage(33.3333, 2)).toBe('33.33')
    expect(formatPercentage(33.3333, 0)).toBe('33')
    expect(formatPercentage(33.3333, 'x')).toBe('33.33')
  })

  it('sin número devuelve null', () => {
    expect(formatPercentage(null)).toBeNull()
    expect(formatPercentage('')).toBeNull()
    expect(formatPercentage('abc')).toBeNull()
  })
})
