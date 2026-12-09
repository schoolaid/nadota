import { beforeAll, describe, expect, it } from 'vitest'
import { nadotaT } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resourceActionErrorMessage, resourceSaveErrorMessage } from '../resourceErrorMessage'

beforeAll(() => configureNadotaForTest())

const t = (key: string) => nadotaT(key)
const fallback = 'texto de respaldo'
const failure = (status: number, data: Record<string, unknown>) => ({ response: { status, data } })

describe('resourceActionErrorMessage', () => {
  it('traduce el choque de llave foránea aunque nadota mande su genérico en message', () => {
    const error = failure(500, {
      message: 'Failed to delete resource',
      error: 'SQLSTATE[23000]: Integrity constraint violation: 1451 Cannot delete or update a parent row: a foreign key constraint fails',
    })

    expect(resourceActionErrorMessage(error, fallback)).toBe(t('resources.cannotDeleteHasRelatedRecords'))
  })

  // Regla única: un 5xx nunca se muestra como texto. El motivo del beforeDelete llega como 422.
  it('muestra el motivo del beforeDelete que el API manda como 422', () => {
    const error = failure(422, { message: 'Este proveedor tiene órdenes de compra y no se puede eliminar.' })

    expect(resourceActionErrorMessage(error, fallback)).toBe('Este proveedor tiene órdenes de compra y no se puede eliminar.')
  })

  it('un 500 nunca muestra su texto, ni en message ni en error', () => {
    const leaky = failure(500, {
      message: 'Failed to delete resource',
      error: 'Este proveedor tiene órdenes de compra y no se puede eliminar.',
    })
    const sql = failure(500, {
      message: "select * from `users` where `password` = '$2y$10$abc' (Connection: tenant_demo)",
      error: 'Server Error',
    })

    expect(resourceActionErrorMessage(leaky, fallback)).toBe(fallback)
    expect(resourceActionErrorMessage(sql, fallback)).toBe(fallback)
    expect(resourceSaveErrorMessage(sql, fallback)).toBe(fallback)
  })

  it('muestra el message de un 422 del backend', () => {
    const error = failure(422, { message: 'No se puede eliminar este usuario.', errors: { user: ['No se puede eliminar este usuario.'] } })

    expect(resourceActionErrorMessage(error, fallback)).toBe('No se puede eliminar este usuario.')
  })

  it('usa el respaldo traducido cuando solo hay textos genéricos o técnicos', () => {
    expect(resourceActionErrorMessage(failure(500, { message: 'Failed to delete resource', error: 'Delete operation failed' }), fallback)).toBe(fallback)
    expect(resourceActionErrorMessage(failure(500, { message: 'Failed to delete resource', error: 'SQLSTATE[HY000]: General error' }), fallback)).toBe(fallback)
    expect(resourceActionErrorMessage(failure(404, { message: 'No query results for model [App\\Models\\Item] 9' }), fallback)).toBe(fallback)
    expect(resourceActionErrorMessage(new Error('Network Error'), fallback)).toBe(fallback)
  })

  it('explica el 403 en español', () => {
    expect(resourceActionErrorMessage(failure(403, { message: 'This action is unauthorized.' }), fallback)).toBe(t('resources.notAuthorizedForAction'))
  })
})

describe('resourceSaveErrorMessage', () => {
  it('con errores por campo avisa que hay campos marcados', () => {
    const error = failure(422, { message: 'Validation failed', errors: { email: ['Ya existe un usuario con ese correo electrónico.'] } })

    expect(resourceSaveErrorMessage(error, fallback)).toBe(t('nadota.formHasErrors', { count: 1 }, 1))
  })

  it('un choque de índice único al guardar no se confunde con una llave foránea', () => {
    expect(resourceSaveErrorMessage(failure(500, { message: 'Failed to create resource', error: 'SQLSTATE[23000]: Integrity constraint violation: 1062 Duplicate entry' }), fallback)).toBe(fallback)
  })
})
