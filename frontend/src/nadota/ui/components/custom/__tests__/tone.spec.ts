import { describe, expect, it } from 'vitest'
import { TONES, toneClasses, toneOf } from '../tone'

const PALETTE = /\b(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/

describe('tone', () => {
  it('define todas las variantes para cada tono', () => {
    for (const t of TONES) {
      expect(Object.keys(toneClasses[t]).sort()).toEqual(['dot', 'fill', 'ink', 'inkLg', 'soft', 'tile'])
    }
  })

  it('solo usa clases de token, nunca de paleta', () => {
    for (const t of TONES) for (const cls of Object.values(toneClasses[t])) expect(cls).not.toMatch(PALETTE)
  })

  it('danger apunta al token destructive', () => {
    expect(toneClasses.danger.soft).toContain('bg-destructive/10')
    expect(toneClasses.danger.ink).toBe('text-destructive-ink')
  })

  it('toneOf acepta alias de los dialectos existentes', () => {
    expect(toneOf('positive')).toBe('success')
    expect(toneOf('destructive')).toBe('danger')
    expect(toneOf('gray')).toBe('neutral')
    expect(toneOf('default')).toBe('primary')
    expect(toneOf('secondary')).toBe('neutral')
    expect(toneOf('info')).toBe('info')
    expect(toneOf('cualquier-cosa')).toBe('neutral')
    expect(toneOf(undefined)).toBe('neutral')
  })
})
