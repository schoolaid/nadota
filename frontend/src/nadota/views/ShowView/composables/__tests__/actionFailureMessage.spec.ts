import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, te: () => false }),
}))
const toastError = vi.hoisted(() => vi.fn())
const toastSuccess = vi.hoisted(() => vi.fn())
vi.mock('vue-sonner', () => ({
  toast: { success: toastSuccess, error: toastError, loading: vi.fn(), dismiss: vi.fn(), warning: vi.fn() },
}))

import { useApiActions } from '../useApiActions'
import { useShowActions } from '../useShowActions'
import { useIndexActions } from '../../../IndexView/composables/useIndexActions'
import { configureNadotaForTest } from '../../../../runtime/testing'
import { resetNadota } from '../../../../runtime'
import type { ApiAction } from '../../../../types/ActionTypes'

/** Un error de axios con su respuesta, como lo rechaza el cliente HTTP. */
const failed = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data } })

const GENERIC_500 = 'No se pudo completar la acción. Si el problema continúa, contacta a soporte.'

const action = { key: 'send-note', name: 'Enviar', fields: [], showOnIndex: true, showOnDetail: true, confirmText: null } as unknown as ApiAction

function apiActions(error: unknown) {
  return useApiActions({
    resourceName: 'notes',
    resourceId: 7,
    autoFetch: false,
    repository: { getActions: vi.fn().mockResolvedValue([]), executeAction: vi.fn().mockRejectedValue(error) },
  })
}

beforeEach(() => configureNadotaForTest())
afterEach(() => {
  resetNadota()
  toastError.mockReset()
  toastSuccess.mockReset()
  vi.spyOn(console, 'error').mockRestore()
})
beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

describe('useApiActions: el aviso de una acción fallida', () => {
  it('un 500 muestra el message del servidor, no el texto de axios', async () => {
    const { executeAction } = apiActions(failed(500, { message: GENERIC_500 }))
    expect(await executeAction(action, [7])).toBeNull()
    expect(toastError).toHaveBeenCalledWith('nadota.actionError', { description: GENERIC_500 })
  })

  it('un 403 muestra su motivo, en el idioma elegido', async () => {
    const { executeAction } = apiActions(failed(403, { message: 'This action is unauthorized.' }))
    await executeAction(action, [7])
    expect(toastError).toHaveBeenCalledWith('nadota.actionError', { description: 'No tienes permiso para hacer esto.' })
  })

  it('un 422 con errors los deja por campo y avisa que hay que corregir el formulario', async () => {
    const errors = { motivo: ['El motivo es obligatorio.'] }
    const { executeAction, formErrors } = apiActions(failed(422, { message: 'El motivo es obligatorio.', errors }))
    await executeAction(action, [7])
    expect(formErrors.value).toEqual(errors)
    expect(toastError).toHaveBeenCalledWith('nadota.pleaseFixFormErrors')
  })

  it('un 422 sin errors muestra su motivo, en el idioma elegido', async () => {
    const { executeAction } = apiActions(failed(422, { message: 'No resources selected.' }))
    await executeAction(action, [7])
    expect(toastError).toHaveBeenCalledWith('nadota.actionError', { description: 'Elige al menos un registro.' })
  })

  it.each([
    ['You are not authorized to run this action on the selected resources.', 'No tienes permiso para hacer esto.'],
    ['La caja ya está cerrada.', 'La caja ya está cerrada.'],
  ])('si el servidor la niega con «%s», avisa «%s»', async (message, text) => {
    const { executeAction } = useApiActions({
      resourceName: 'notes',
      resourceId: 7,
      autoFetch: false,
      repository: { getActions: vi.fn().mockResolvedValue([]), executeAction: vi.fn().mockResolvedValue({ type: 'danger', message }) },
    })
    await executeAction(action, [7])
    expect(toastError.mock.calls).toEqual([[text]])
  })

  it.each([
    ['Action executed successfully.', 'Acción completada'],
    ['Nota enviada.', 'Nota enviada.'],
  ])('si termina con «%s», avisa «%s»', async (message, text) => {
    const { executeAction } = useApiActions({
      resourceName: 'notes',
      resourceId: 7,
      autoFetch: false,
      repository: { getActions: vi.fn().mockResolvedValue([]), executeAction: vi.fn().mockResolvedValue({ type: 'message', message }) },
    })
    await executeAction(action, [7])
    expect(toastSuccess.mock.calls).toEqual([[text]])
  })

  it('sin respuesta del servidor queda el texto del error como respaldo', async () => {
    const { executeAction } = apiActions(new Error('Network Error'))
    await executeAction(action, [7])
    expect(toastError).toHaveBeenCalledWith('nadota.actionError', { description: 'Network Error' })
  })
})

describe('useShowActions: una acción de la ficha que falla', () => {
  it('muestra el message del servidor', async () => {
    const { executeAction } = useShowActions<{ id: number }>()
    const showAction = { id: 'api-send-note', label: 'Enviar', handler: vi.fn().mockRejectedValue(failed(404, { message: 'Action not found.' })) }
    await expect(executeAction(showAction, { id: 7 })).rejects.toBeTruthy()
    expect(toastError).toHaveBeenCalledWith('nadota.errorIn', { description: 'Esta acción ya no está disponible para este registro.' })
  })

  it('sin respuesta, el texto del error', async () => {
    const { executeAction } = useShowActions<{ id: number }>()
    const showAction = { id: 'api-send-note', label: 'Enviar', handler: vi.fn().mockRejectedValue(new Error('timeout of 30000ms exceeded')) }
    await expect(executeAction(showAction, { id: 7 })).rejects.toBeTruthy()
    expect(toastError).toHaveBeenCalledWith('nadota.errorIn', { description: 'timeout of 30000ms exceeded' })
  })
})

describe('useIndexActions: una acción en lote que falla', () => {
  it('muestra el message del servidor en el aviso que reemplaza al «Ejecutando…»', async () => {
    const { executeBulkAction } = useIndexActions<{ id: number }>()
    const bulk = { id: 'api-send-note', label: 'Enviar', handler: vi.fn().mockRejectedValue(failed(500, { message: GENERIC_500 })) }
    await expect(executeBulkAction(bulk, [{ id: 1 }, { id: 2 }])).rejects.toBeTruthy()
    expect(toastError).toHaveBeenCalledWith('nadota.errorIn', { id: 'api-send-note', description: GENERIC_500 })
  })
})
