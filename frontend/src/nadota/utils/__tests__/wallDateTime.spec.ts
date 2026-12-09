import { describe, expect, it } from 'vitest'
import { parseWallDateTime, toCalendarDate, wallTimeToUtcIso } from '../wallDateTime'

describe('parseWallDateTime', () => {
  it('lee el valor sin zona como hora de pared del tenant', () => {
    // 22:39 en Guatemala (UTC-6) = 04:39 UTC del día siguiente
    expect(parseWallDateTime('2026-09-01 22:39:13', 'America/Guatemala')?.toISOString()).toBe('2026-09-02T04:39:13.000Z')
    // No depende de la zona de la máquina: con otro tenant, otro instante
    expect(parseWallDateTime('2026-09-01 22:39:13', 'Asia/Tokyo')?.toISOString()).toBe('2026-09-01T13:39:13.000Z')
  })

  it('una fecha sola es la medianoche del tenant', () => {
    expect(parseWallDateTime('2026-09-01', 'America/Guatemala')?.toISOString()).toBe('2026-09-01T06:00:00.000Z')
  })

  it('respeta un valor con zona explícita', () => {
    expect(parseWallDateTime('2026-09-01T10:00:00Z', 'America/Guatemala')?.toISOString()).toBe('2026-09-01T10:00:00.000Z')
    expect(parseWallDateTime('2026-09-01T10:00:00-06:00', 'Asia/Tokyo')?.toISOString()).toBe('2026-09-01T16:00:00.000Z')
  })

  it('devuelve undefined sin fecha válida', () => {
    expect(parseWallDateTime(null, 'America/Guatemala')).toBeUndefined()
    expect(parseWallDateTime('', 'America/Guatemala')).toBeUndefined()
    expect(parseWallDateTime('no', 'America/Guatemala')).toBeUndefined()
  })
})

describe('toCalendarDate (DateTime-3)', () => {
  it('lleva el día de la fecha guardada al calendario', () => {
    const day = toCalendarDate(new Date(2024, 2, 9, 22, 30))

    expect(day?.toString()).toBe('2024-03-09')
  })

  it('sin fecha no fija ningún mes', () => {
    expect(toCalendarDate(undefined)).toBeUndefined()
    expect(toCalendarDate(new Date('x'))).toBeUndefined()
  })
})

describe('wallTimeToUtcIso (lo que envía un DateTime al guardar)', () => {
  it('la hora de pared en la zona del market sale como instante ISO en UTC', () => {
    // 22:39 en Guatemala (UTC-6) = 04:39 del día siguiente en UTC
    expect(wallTimeToUtcIso(new Date(2026, 8, 1, 22, 39, 0), 'America/Guatemala')).toBe('2026-09-02T04:39:00.000Z')
  })

  it('no depende de la zona del navegador: solo lee los getters locales', () => {
    expect(wallTimeToUtcIso(new Date(2026, 0, 15, 8, 0, 0), 'UTC')).toBe('2026-01-15T08:00:00.000Z')
    expect(wallTimeToUtcIso(new Date(2026, 0, 15, 8, 0, 0), 'America/Mexico_City')).toBe('2026-01-15T14:00:00.000Z')
  })

  it('ida y vuelta: lo enviado se vuelve a leer como la misma hora de pared', () => {
    const iso = wallTimeToUtcIso(new Date(2026, 8, 1, 22, 39, 0), 'America/Guatemala')
    expect(parseWallDateTime(iso, 'America/Guatemala')?.toISOString()).toBe(iso)
  })
})
