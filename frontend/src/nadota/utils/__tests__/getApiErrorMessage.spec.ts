import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'

const toastError = vi.fn()
vi.mock('vue-sonner', () => ({ toast: { error: (...args: unknown[]) => toastError(...args), dismiss: vi.fn() } }))

import { nadotaT, resetNadota } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { apiErrorDetail, getApiErrorMessage, handleApiError } from '../errorHandler'

/** Un rechazo se queda hasta que lo cierren, con su botón. */
const refused = (options: object = {}) => expect.objectContaining({ duration: Infinity, closeButton: true, ...options })

beforeAll(() => configureNadotaForTest())
afterEach(() => toastError.mockReset())

const failure = (status: number, data: Record<string, unknown>) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } })

/** Lo que trae el 500 de nadota con una `QueryException`: el SQL con sus bindings y la BD. */
const leakingServerError = () =>
  failure(500, {
    message: "SQLSTATE[23000]: select * from `users` where `password` = '$2y$10$abc' (Connection: tenant_demo)",
    error: 'SQLSTATE[23000]: Integrity constraint violation',
  })

describe('un 5xx nunca se muestra como texto', () => {
  it('apiErrorDetail no da texto para un 5xx', () => {
    expect(apiErrorDetail(leakingServerError())).toBeNull()
    expect(apiErrorDetail(failure(503, { message: 'Service Unavailable' }))).toBeNull()
  })

  it('getApiErrorMessage de un 500 da el respaldo o el genérico, nunca su message', () => {
    expect(getApiErrorMessage(leakingServerError(), 'No se pudo')).toBe('No se pudo')
    expect(getApiErrorMessage(leakingServerError())).toBe(nadotaT('nadota.errorOccurred'))
  })

  it('handleApiError de un 500 muestra el aviso genérico', () => {
    handleApiError(leakingServerError())

    expect(toastError).toHaveBeenCalledTimes(1)
    const [text] = toastError.mock.calls[0] as [string]
    expect(text).toBe(nadotaT('nadota.serverError'))
    expect(text).not.toContain('SQLSTATE')
  })

  it('handleApiError pasa el genérico también al onServerError del llamador', () => {
    const onServerError = vi.fn()
    handleApiError(leakingServerError(), { onServerError })

    expect(onServerError).toHaveBeenCalledWith(nadotaT('nadota.serverError'))
  })
})

describe('un 4xx sí explica', () => {
  it('el primer error de validación de un 422', () => {
    const error = failure(422, { message: 'The given data was invalid.', errors: { email: ['El correo ya existe.'] } })
    expect(getApiErrorMessage(error)).toBe('El correo ya existe.')
  })

  it('el message de un 422 de negocio (beforeDelete)', () => {
    const error = failure(422, { message: 'No se puede eliminar: el cliente tiene órdenes abiertas.' })
    expect(getApiErrorMessage(error)).toBe('No se puede eliminar: el cliente tiene órdenes abiertas.')
    expect(apiErrorDetail(error)).toBe('No se puede eliminar: el cliente tiene órdenes abiertas.')
  })

  it('sin respuesta es error de conexión', () => {
    expect(getApiErrorMessage(new Error('Network Error'))).toBe(nadotaT('nadota.connectionError'))
  })
})

describe('error de red (sin respuesta del servidor)', () => {
  afterEach(() => {
    resetNadota()
    configureNadotaForTest()
  })

  /** nadota en `en`, para ver que el texto sale del i18n y no fijo en español. */
  const useEnglish = () => {
    resetNadota()
    configureNadotaForTest({
      i18n: createI18n({ locale: 'en', messages: { es: {}, en: {} }, missingWarn: false, fallbackWarn: false }),
    })
  }

  it('sin texto de axios, el onNetworkError recibe nadota.connectionError en el idioma de la app', () => {
    const onNetworkError = vi.fn()

    handleApiError(new Error(''), { onNetworkError })
    expect(onNetworkError).toHaveBeenLastCalledWith('Error de conexión')

    useEnglish()
    handleApiError(new Error(''), { onNetworkError })
    expect(onNetworkError).toHaveBeenLastCalledWith('Connection error')
  })

  // El «Network Error» de axios está en inglés fijo: el llamador recibe siempre el texto traducido.
  it('con texto de axios, el onNetworkError recibe igual nadota.connectionError en el idioma de la app', () => {
    const onNetworkError = vi.fn()

    handleApiError(new Error('Network Error'), { onNetworkError })
    expect(onNetworkError).toHaveBeenLastCalledWith('Error de conexión')

    useEnglish()
    handleApiError(new Error('timeout of 30000ms exceeded'), { onNetworkError })
    expect(onNetworkError).toHaveBeenLastCalledWith('Connection error')
  })

  it('el aviso por defecto es nadota.connectionError en el idioma de la app', () => {
    handleApiError(new Error('Network Error'))
    expect(toastError).toHaveBeenLastCalledWith('Error de conexión', refused())

    useEnglish()
    handleApiError(new Error(''))
    expect(toastError).toHaveBeenLastCalledWith('Connection error', refused())
  })
})
