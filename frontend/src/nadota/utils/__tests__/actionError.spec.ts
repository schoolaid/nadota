import { afterEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { createI18n } from 'vue-i18n'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn() } }))

import { actionErrorMessage, notifyActionFailure } from '../actionError'
import { configureNadotaForTest } from '../../runtime/testing'
import { resetNadota } from '../../runtime'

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

  it.each([403, 404, 422])('un %i sin errors por campo muestra el motivo que escribió la app', (status) => {
    expect(actionErrorMessage(failed(status, { message: 'La caja ya está cerrada.' }), 'x')).toBe('La caja ya está cerrada.')
  })

  it('un texto fijo en inglés del servidor sale con el nuestro', () => {
    configureNadotaForTest()
    expect(actionErrorMessage(failed(403, { message: 'This action is unauthorized.' }), 'x')).toBe('No tienes permiso para hacer esto.')
    expect(actionErrorMessage(failed(404, { message: 'Resource not found.' }), 'x')).toBe('No se encontró este registro. Puede que lo hayan eliminado.')
    expect(actionErrorMessage(failed(422, { message: 'No resources selected.' }), 'x')).toBe('Elige al menos un registro.')
  })

  // El texto de axios («Request failed with status code …», «Network Error») está en inglés fijo: no sale.
  it('una respuesta sin message utilizable: el respaldo del llamador, ya traducido', () => {
    expect(actionErrorMessage(failed(500, {}), 'x')).toBe('x')
    expect(actionErrorMessage(failed(502, '<html>Bad Gateway</html>'), 'x')).toBe('x')
    expect(actionErrorMessage(failed(500, { message: '   ' }), 'x')).toBe('x')
    expect(actionErrorMessage(failed(500, { message: { nested: true } }), 'x')).toBe('x')
    expect(actionErrorMessage(failed(404, {}), 'x')).toBe('x')
  })

  it('una petición sin respuesta (red, timeout): nadota.connectionError en el idioma de la app', () => {
    configureNadotaForTest()
    expect(actionErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'), 'x')).toBe('Error de conexión')
    expect(actionErrorMessage(new AxiosError('timeout of 60000ms exceeded', 'ECONNABORTED'), 'x')).toBe('Error de conexión')

    resetNadota()
    configureNadotaForTest({
      i18n: createI18n({ locale: 'en', messages: { es: {}, en: {} }, missingWarn: false, fallbackWarn: false }),
    })
    expect(actionErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'), 'x')).toBe('Connection error')
  })

  it('un error que no es de una petición (lo lanzó el handler de la acción) conserva su texto', () => {
    expect(actionErrorMessage(new Error('Falta elegir la ruta.'), 'Error inesperado')).toBe('Falta elegir la ruta.')
    expect(actionErrorMessage(new Error(''), 'Error inesperado')).toBe('Error inesperado')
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
    expect(toastError).toHaveBeenCalledWith('Error en la acción', { description: 'No puedes hacer esto.' })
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
