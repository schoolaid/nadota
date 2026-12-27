import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

import { handleApiError } from '../../utils/errorHandler'
import { reportServerError, resetNadota, resolveErrorHandling, serverErrorText, type NadotaErrorHandler } from '..'
import { configureNadotaForTest } from '../testing'

const failed = (status: number, data: unknown = {}) =>
  Object.assign(new Error('x'), { response: { status, data } })

beforeEach(() => toastError.mockReset())
afterEach(() => resetNadota())

describe('resolveErrorHandling', () => {
  it('sin handlers, nadota avisa como siempre', () => {
    configureNadotaForTest()
    expect(resolveErrorHandling(failed(409), 'create')).toEqual({ handled: false })
  })

  it('un handler que ya avisó deja a nadota callada, pero onError corre igual', () => {
    configureNadotaForTest({ errors: { handlers: [() => ({ handled: true })] } })
    expect(resolveErrorHandling(failed(403), 'action')).toEqual({ handled: true })

    const onError = vi.fn()
    handleApiError(failed(403), { onError })
    expect(toastError).not.toHaveBeenCalled()
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('las opciones del handler llegan al aviso de nadota', () => {
    configureNadotaForTest({ errors: { handlers: [() => ({ toast: { duration: 1 } })] } })
    handleApiError(failed(409, { message: 'Conflicto' }))
    expect(toastError).toHaveBeenCalledWith('Conflicto', { duration: 1 })
  })

  it('gana el primer handler que responde, y cada uno recibe el origen, el status y el cuerpo', () => {
    const first = vi.fn<NadotaErrorHandler>(() => undefined)
    const second = vi.fn<NadotaErrorHandler>(() => ({ handled: true }))
    const third = vi.fn<NadotaErrorHandler>(() => ({ toast: {} }))
    configureNadotaForTest({ errors: { handlers: [first, second, third] } })
    const error = failed(422, { error: 'x' })

    handleApiError(error, { origin: 'create' })
    expect(first).toHaveBeenCalledWith(error, { statusCode: 422, body: { error: 'x' }, origin: 'create' })
    expect(second).toHaveBeenCalledTimes(1)
    expect(third).not.toHaveBeenCalled()
    expect(toastError).not.toHaveBeenCalled()

    handleApiError(error)
    expect(first).toHaveBeenLastCalledWith(error, expect.objectContaining({ origin: 'other' }))
  })
})

describe('reportServerError', () => {
  it('solo reporta 5xx y solo si la app pasó report', () => {
    const report = vi.fn(() => ({ reference: 'abcdef1234' }))
    configureNadotaForTest()
    expect(reportServerError(failed(500))).toBeNull()

    configureNadotaForTest({ errors: { report } })
    expect(reportServerError(failed(422))).toBeNull()
    expect(report).not.toHaveBeenCalled()
  })

  it('un 5xx reportado muestra los primeros 8 caracteres de la referencia', () => {
    const report = vi.fn(() => ({ reference: 'abcdef1234' }))
    configureNadotaForTest({ errors: { report } })
    const error = failed(503)

    const result = reportServerError(error)

    expect(report).toHaveBeenCalledWith(error, { operation: 'save', statusCode: 503 })
    const text = serverErrorText(result!)
    expect(text).toContain('abcdef12')
    expect(text).not.toContain('abcdef123')
  })

  it('un reporter sin referencia deja el texto genérico', () => {
    configureNadotaForTest({ errors: { report: () => undefined } })
    const result = reportServerError(failed(500), 'load')
    expect(result).toEqual({ reference: null })
    expect(serverErrorText(result!)).toBe('Error del servidor.')
  })
})
