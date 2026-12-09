import { describe, expect, it } from 'vitest'
import { morphTypeTitleKeys, resolveMorphTypeLabel } from '../morphTypeLabel'

const messages: Record<string, string> = {
  'familyResource.title': 'Familias',
  'itemCategoryResource.title': 'Categorías de Artículo',
}
const i18n = { t: (k: string) => messages[k] ?? k, te: (k: string) => k in messages }

describe('morphTypeTitleKeys', () => {
  it('prueba el alias tal cual y en camelCase', () => {
    expect(morphTypeTitleKeys('item-category')).toEqual([
      'item-categoryResource.title',
      'itemCategoryResource.title',
    ])
  })

  it('no repite la clave si el alias ya es una sola palabra', () => {
    expect(morphTypeTitleKeys('family')).toEqual(['familyResource.title'])
  })
})

describe('resolveMorphTypeLabel', () => {
  it('traduce un alias en kebab-case con la clave en camelCase', () => {
    expect(resolveMorphTypeLabel('item-category', 'Item Category', i18n)).toBe('Categorías de Artículo')
  })

  it('traduce un alias simple', () => {
    expect(resolveMorphTypeLabel('family', 'Family', i18n)).toBe('Familias')
  })

  it('cae al label del backend si no hay clave', () => {
    expect(resolveMorphTypeLabel('visitor', 'Visitor', i18n)).toBe('Visitor')
  })

  // MorphTo declarado como lista en el backend: tipos 0/1. Antes `type.replace` dejaba el form en blanco.
  it('no revienta con un tipo numérico', () => {
    expect(resolveMorphTypeLabel(0, '0', i18n)).toBe('0')
  })
})
