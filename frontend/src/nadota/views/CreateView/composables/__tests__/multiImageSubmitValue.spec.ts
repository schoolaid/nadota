import { describe, expect, it } from 'vitest'
import { multiImageSubmitValue } from '../multiImageSubmitValue'

describe('multiImageSubmitValue', () => {
  it('manda solo los archivos elegidos', () => {
    const a = new Blob(['a'])
    const b = new Blob(['b'])
    expect(multiImageSubmitValue([a, b])).toEqual([a, b])
  })

  it('sin tocar (lo guardado) no manda la llave: el paquete rechazaría los objetos', () => {
    expect(multiImageSubmitValue([{ path: 'uploads/a.jpg', url: 'https://cdn/a.jpg' }])).toBeUndefined()
    expect(multiImageSubmitValue([])).toBeUndefined()
    expect(multiImageSubmitValue(null)).toBeUndefined()
  })

  it('si se mezclan, quedan solo los archivos', () => {
    const a = new Blob(['a'])
    expect(multiImageSubmitValue([{ path: 'uploads/x.jpg' }, a])).toEqual([a])
  })
})
