import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const toastError = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({ toast: { error: toastError, success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

import { apiActionDialogFailure, notifyApiActionRowFailure } from '../apiActionFailure'
import { configureNadotaForTest } from '../../runtime/testing'
import { resetNadota } from '../../runtime'

/** Un rechazo se queda hasta que lo cierren, con su botón. */
const refused = (options: object = {}) => expect.objectContaining({ duration: Infinity, closeButton: true, ...options })

/** Un error de axios con su respuesta, como lo rechaza el cliente HTTP. */
const failed = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data } })

const GENERIC_500 = 'No se pudo completar la acción. Si el problema continúa, contacta a soporte.'
const TEXTS = { title: 'Error en la acción', fallback: 'Error inesperado' }
const FIELDS = [{ attribute: 'note', label: 'fields.note' }]
const labelFor = (label: string) => (label === 'fields.note' ? 'Nota' : label)

beforeEach(() => configureNadotaForTest())

afterEach(() => {
  resetNadota()
  toastError.mockReset()
})

describe('apiActionDialogFailure (catch de executeApiAction en ShowView e IndexView)', () => {
  it('un 422 con errors devuelve los errores por campo, con la etiqueta del field, y no avisa', () => {
    const errors = apiActionDialogFailure(
      failed(422, { message: 'The note field is required.', errors: { note: ['The note field is required.'] } }),
      FIELDS,
      labelFor,
      TEXTS,
    )

    expect(errors).toEqual({ note: ['The Nota field is required.'] })
    expect(toastError).not.toHaveBeenCalled()
  })

  it('un 500 con message avisa con el título y su message, y no devuelve errores (el dialog sigue abierto)', () => {
    expect(apiActionDialogFailure(failed(500, { message: GENERIC_500 }), FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Error en la acción', refused({ description: GENERIC_500 }))
  })

  it('un 403 con message avisa con su message', () => {
    expect(apiActionDialogFailure(failed(403, { message: 'This action is unauthorized.' }), FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Error en la acción', refused({ description: 'This action is unauthorized.' }))
  })

  it('un 422 sin errors avisa con su message', () => {
    expect(apiActionDialogFailure(failed(422, { message: 'No resources selected.' }), FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).toHaveBeenCalledWith('Error en la acción', refused({ description: 'No resources selected.' }))
  })

  it('sin respuesta avisa con el texto del error, y si no es un Error, con el respaldo', () => {
    expect(apiActionDialogFailure(new Error('Network Error'), FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).toHaveBeenLastCalledWith('Error en la acción', refused({ description: 'Network Error' }))

    expect(apiActionDialogFailure(undefined, FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).toHaveBeenLastCalledWith('Error en la acción', refused({ description: 'Error inesperado' }))
  })

  it('un handler de la app que ya avisó lo calla', () => {
    resetNadota()
    configureNadotaForTest({ errors: { handlers: [() => ({ handled: true })] } })

    expect(apiActionDialogFailure(failed(500, { message: GENERIC_500 }), FIELDS, labelFor, TEXTS)).toBeNull()
    expect(toastError).not.toHaveBeenCalled()
  })
})

describe('notifyApiActionRowFailure (acción del API sin dialog desde el índice)', () => {
  it('desde una fila avisa con el message del servidor', () => {
    notifyApiActionRowFailure(failed(404, { message: 'Action not found.' }), { id: 7 }, TEXTS)
    expect(toastError).toHaveBeenCalledWith('Error en la acción', refused({ description: 'Action not found.' }))
  })

  it('en lote no avisa: lo hace runBulkAction', () => {
    notifyApiActionRowFailure(failed(500, { message: GENERIC_500 }), [{ id: 7 }, { id: 8 }], TEXTS)
    expect(toastError).not.toHaveBeenCalled()
  })
})
