import { describe, expect, it } from 'vitest'
import { actionButtonLabel } from '../actionButtonLabel'

const translate = (key: string) => (key === 'fooResource.actions.go' ? 'Ir' : key)

describe('actionButtonLabel', () => {
  it('usa el texto del panel cuando el backend manda el default del paquete', () => {
    expect(actionButtonLabel('Run Action', 'confirm', translate, 'Ejecutar')).toBe('Ejecutar')
    expect(actionButtonLabel('Cancel', 'cancel', translate, 'Cancelar')).toBe('Cancelar')
  })

  it('usa el texto del panel cuando no viene texto', () => {
    expect(actionButtonLabel(undefined, 'confirm', translate, 'Ejecutar')).toBe('Ejecutar')
    expect(actionButtonLabel(null, 'cancel', translate, 'Cancelar')).toBe('Cancelar')
  })

  it('traduce un texto propio de la acción', () => {
    expect(actionButtonLabel('fooResource.actions.go', 'confirm', translate, 'Ejecutar')).toBe('Ir')
  })

  it('no confunde el default de un botón con el otro', () => {
    expect(actionButtonLabel('Cancel', 'confirm', translate, 'Ejecutar')).toBe('Cancel')
  })
})
