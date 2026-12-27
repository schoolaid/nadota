import { afterEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

import { actionErrorMessage, notifyActionFailure } from '../actionError'
import { configureNadotaForTest } from '../../runtime/testing'
import { resetNadota } from '../../runtime'

/** Un rechazo se queda hasta que lo cierren, con su botón. */
const refused = (options: object = {}) => expect.objectContaining({ duration: Infinity, closeButton: true, ...options })

/** Un error de axios con su respuesta, como lo rechaza el cliente HTTP. */
const failed = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data } })

const GENERIC_500 = 'No se pudo completar la acción. Si el problema continúa, contacta a soporte.'

afterEach(() => {
  resetNadota()
  toastError.mockReset()
})

describe('actionErrorMessage', () => {
  it('un 500 de una acción muestra su message (el genérico ya traducido del backend)', () => {
    expect(actionErrorMessage(failed(500, { message: GENERIC_500 }), 'Error inesperado')).toBe(GENERIC_500)
  })

  it('un 403 y un 404 muestran su message', () => {
    expect(actionErrorMessage(failed(403, { message: 'This action is unauthorized.' }), 'x')).toBe('This action is unauthorized.')
    expect(actionErrorMessage(failed(404, { message: 'Action not found.' }), 'x')).toBe('Action not found.')
  })

  it('un 422 sin errors por campo muestra su message', () => {
    expect(actionErrorMessage(failed(422, { message: 'No resources selected.' }), 'x')).toBe('No resources selected.')
  })

  it('sin message utilizable queda el texto del error como respaldo', () => {
    expect(actionErrorMessage(failed(500, {}), 'x')).toBe('Request failed with status code 500')
    expect(actionErrorMessage(failed(502, '<html>Bad Gateway</html>'), 'x')).toBe('Request failed with status code 502')
    expect(actionErrorMessage(failed(500, { message: '   ' }), 'x')).toBe('Request failed with status code 500')
    expect(actionErrorMessage(failed(500, { message: { nested: true } }), 'x')).toBe('Request failed with status code 500')
  })

  it('sin respuesta (red, timeout) queda el texto del error, y si no es un Error, el respaldo', () => {
    expect(actionErrorMessage(new Error('Network Error'), 'Error inesperado')).toBe('Network Error')
    expect(actionErrorMessage('boom', 'Error inesperado')).toBe('Error inesperado')
    expect(actionErrorMessage(null, 'Error inesperado')).toBe('Error inesperado')
  })

  it('recorta el message a 300 caracteres', () => {
    expect(actionErrorMessage(failed(500, { message: 'a'.repeat(1000) }), 'x')).toHaveLength(300)
  })
})

describe('notifyActionFailure', () => {
  it('avisa con el título y el message del servidor', () => {
    configureNadotaForTest()
    notifyActionFailure(failed(403, { message: 'No puedes hacer esto.' }), 'Error en la acción', 'Error inesperado')
    expect(toastError).toHaveBeenCalledWith('Error en la acción', refused({ description: 'No puedes hacer esto.' }))
  })

  it('suma las opciones del handler de la app, y calla si el handler ya avisó', () => {
    configureNadotaForTest({ errors: { handlers: [() => ({ toast: { duration: 1 } })] } })
    notifyActionFailure(failed(500, { message: GENERIC_500 }), 'Error', 'x')
    expect(toastError).toHaveBeenCalledWith('Error', { description: GENERIC_500, duration: 1 })

    toastError.mockReset()
    resetNadota()
    configureNadotaForTest({ errors: { handlers: [() => ({ handled: true })] } })
    notifyActionFailure(failed(500, { message: GENERIC_500 }), 'Error', 'x')
    expect(toastError).not.toHaveBeenCalled()
  })
})
