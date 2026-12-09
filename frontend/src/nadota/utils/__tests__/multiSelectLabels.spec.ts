import { describe, expect, it } from 'vitest'
import { multiSelectLabels } from '../multiSelectLabels'

const options = [
  { value: 'arms', label: 'muscle.arms' },
  { value: 2, label: 'Dos' },
]

describe('multiSelectLabels (Select-3)', () => {
  it('busca la etiqueta de cada valor, también con tipos distintos', () => {
    expect(multiSelectLabels(['arms', '2', 'otro'], options)).toEqual(['muscle.arms', 'Dos', 'otro'])
  })

  it('traduce las etiquetas', () => {
    expect(multiSelectLabels(['arms'], options, (l) => (l === 'muscle.arms' ? 'Brazos' : l))).toEqual(['Brazos'])
  })

  it('acepta {value, label} de ->withLabel() y un valor suelto', () => {
    expect(multiSelectLabels([{ value: 'x', label: 'Equis' }], options)).toEqual(['Equis'])
    expect(multiSelectLabels('arms', options)).toEqual(['muscle.arms'])
  })

  it('vacío no tiene etiquetas', () => {
    expect(multiSelectLabels(null, options)).toEqual([])
    expect(multiSelectLabels([], options)).toEqual([])
  })
})
