import { describe, it, expect } from 'vitest'
import { resolveInlineSearch } from '../inlineSearchMode'

const base = { inlineSearch: true, searchable: true, hasSelectedSlot: false }

describe('resolveInlineSearch', () => {
  it('por defecto activa el modo inline', () => {
    expect(resolveInlineSearch(base)).toBe(true)
  })

  it('respeta el opt-out explícito del consumidor', () => {
    expect(resolveInlineSearch({ ...base, inlineSearch: false })).toBe(false)
  })

  it('cae al botón cuando no hay búsqueda (un input sin buscar no tiene sentido)', () => {
    expect(resolveInlineSearch({ ...base, searchable: false })).toBe(false)
  })

  it('cae al botón cuando hay slot #selected (no cabe render rico en un input)', () => {
    expect(resolveInlineSearch({ ...base, hasSelectedSlot: true })).toBe(false)
  })

  it('basta con una sola condición incompatible', () => {
    expect(
      resolveInlineSearch({ inlineSearch: true, searchable: false, hasSelectedSlot: true }),
    ).toBe(false)
  })
})
