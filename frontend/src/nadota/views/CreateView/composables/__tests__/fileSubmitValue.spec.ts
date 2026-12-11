import { describe, expect, it } from 'vitest'
import { FILE_CLEAR_VALUE, fileSubmitValue } from '../fileSubmitValue'

const stored = { path: 'tenants/terms/a.pdf', url: 'https://s3/firmada', name: 'a.pdf' }

describe('fileSubmitValue', () => {
  it('manda el archivo elegido y clear tal cual', () => {
    const file = new File(['x'], 'nuevo.pdf', { type: 'application/pdf' })
    expect(fileSubmitValue(file, false)).toBe(file)
    expect(fileSubmitValue(file, true)).toBe(file)
    expect(fileSubmitValue(FILE_CLEAR_VALUE, false)).toBe('clear')
  })

  // Image-3: lo guardado (objeto con la URL firmada) daba 422 «debe ser un archivo» con el paquete nuevo
  it('sin tocar manda vacío, no lo guardado', () => {
    expect(fileSubmitValue(stored, false)).toBeNull()
    expect(fileSubmitValue(null, false)).toBeNull()
    expect(fileSubmitValue('', undefined)).toBeNull()
  })

  // nadota 1.3.0: un File obligatorio en el edit solo pasa `required` con lo guardado
  it('si el backend lo marca obligatorio en el edit, conserva lo guardado', () => {
    expect(fileSubmitValue(stored, true)).toBe(stored)
  })
})
