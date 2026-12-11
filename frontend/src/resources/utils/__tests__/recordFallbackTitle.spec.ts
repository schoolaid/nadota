import { describe, expect, it } from 'vitest'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import { recordFallbackTitle } from '../recordFallbackTitle'

const attrs = (...list: Array<Record<string, unknown>>) => ({ attributes: list }) as unknown as Resource

describe('recordFallbackTitle', () => {
  it('toma el primer campo de texto con valor', () => {
    const item = attrs(
      { type: 'belongsTo', value: { id: 1, label: 'Orden #1' } },
      { type: 'text', value: '  Acreditación de Saldo  ' },
      { type: 'text', value: 'event-account-purchase' },
    )
    expect(recordFallbackTitle(item)).toBe('Acreditación de Saldo')
  })

  it('salta textos vacíos y campos ocultos en la ficha', () => {
    const item = attrs(
      { type: 'text', value: 'oculto', showOnDetail: false },
      { type: 'text', value: '   ' },
      { type: 'text', value: null },
      { type: 'text', value: 'Item demo' },
    )
    expect(recordFallbackTitle(item)).toBe('Item demo')
  })

  it('devuelve null sin campos de texto', () => {
    expect(recordFallbackTitle(attrs({ type: 'number', value: 3 }))).toBeNull()
    expect(recordFallbackTitle(null)).toBeNull()
  })

  it('recorta textos largos', () => {
    const title = recordFallbackTitle(attrs({ type: 'text', value: 'x'.repeat(200) }))
    expect(title).toHaveLength(80)
    expect(title?.endsWith('…')).toBe(true)
  })
})
