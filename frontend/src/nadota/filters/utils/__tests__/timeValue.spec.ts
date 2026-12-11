import { describe, expect, it } from 'vitest'
import { formatTimeValue, parseTimeValue } from '../timeValue'

describe('timeValue (filtro de una hora)', () => {
  it('lee HH:mm y H:m, también con segundos', () => {
    expect(parseTimeValue('14:30')).toEqual({ hours: 14, minutes: 30 })
    expect(parseTimeValue('9:5')).toEqual({ hours: 9, minutes: 5 })
    expect(parseTimeValue('08:15:00')).toEqual({ hours: 8, minutes: 15 })
  })

  it('una hora inválida o vacía es null', () => {
    expect(parseTimeValue(null)).toBeNull()
    expect(parseTimeValue('')).toBeNull()
    expect(parseTimeValue('25:00')).toBeNull()
    expect(parseTimeValue('10:60')).toBeNull()
    expect(parseTimeValue('mañana')).toBeNull()
  })

  it('escribe HH:mm con ceros; sin minutos cuenta 00', () => {
    expect(formatTimeValue(9, 5)).toBe('09:05')
    expect(formatTimeValue(14, null)).toBe('14:00')
    expect(formatTimeValue(null, 30)).toBeNull()
  })
})
