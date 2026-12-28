import { afterEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'

vi.mock('vue-router', () => ({ useRoute: () => ({ params: {} }) }))

import { exportErrorMessage, readBlobErrorBody } from '../exportError'
import { useResourceExport } from '../../composables/useResourceExport'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import type { NadotaHttpClient } from '@/modules/nadota/runtime/types'

/** Un error de axios de una petición con `responseType: 'blob'`: el cuerpo llega como `Blob`. */
const failedBlob = (status: number, body: string, type = 'application/json') =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    response: { status, data: new Blob([body], { type }) },
  })

const TOO_MANY = 'Too many records to export (5000); the limit is 1000. Narrow the search or the filters.'

afterEach(() => resetNadota())

/** nadota en `en`, para ver que el texto sale del i18n y no fijo en un idioma. */
const useEnglish = (overrides: Parameters<typeof configureNadotaForTest>[0] = {}) => {
  resetNadota()
  configureNadotaForTest({
    i18n: createI18n({ locale: 'en', messages: { es: {}, en: {} }, missingWarn: false, fallbackWarn: false }),
    ...overrides,
  })
}

describe('readBlobErrorBody + exportErrorMessage', () => {
  it('un Blob con JSON con message: el aviso muestra el message del servidor', async () => {
    const error = failedBlob(422, JSON.stringify({ message: TOO_MANY }))
    await readBlobErrorBody(error)

    expect(error.response.data).toEqual({ message: TOO_MANY })
    expect(exportErrorMessage(error)).toBe(TOO_MANY)
  })

  it('un 403 con message también', async () => {
    const error = failedBlob(403, JSON.stringify({ message: 'Export is not enabled for this resource.' }))
    await readBlobErrorBody(error)

    expect(exportErrorMessage(error)).toBe('Export is not enabled for this resource.')
  })

  // El «Request failed with status code …» de axios está en inglés fijo, como el «Network Error».
  it('un 5xx no muestra su texto (como los CRUD) ni el de axios: nadota.serverError en el idioma de la app', async () => {
    configureNadotaForTest()
    const error = failedBlob(500, JSON.stringify({ message: 'SQLSTATE[42S22]: Column not found' }))
    await readBlobErrorBody(error)
    expect(exportErrorMessage(error)).toBe('Error del servidor')

    useEnglish()
    expect(exportErrorMessage(error)).toBe('Server error')
  })

  it('un 5xx que no es JSON (la página del proxy): queda el Blob y sale nadota.serverError', async () => {
    configureNadotaForTest()
    const error = failedBlob(502, '<html>Bad Gateway</html>', 'text/html')
    await readBlobErrorBody(error)

    expect(error.response.data).toBeInstanceOf(Blob)
    expect(exportErrorMessage(error)).toBe('Error del servidor')
  })

  it('un 4xx sin message utilizable: nadota.exportFailed en el idioma de la app', async () => {
    configureNadotaForTest()
    const page = failedBlob(413, '<html>Request Entity Too Large</html>', 'text/html')
    await readBlobErrorBody(page)
    expect(exportErrorMessage(page)).toBe('La exportación falló')

    const empty = failedBlob(404, JSON.stringify({ message: '' }))
    await readBlobErrorBody(empty)
    expect(exportErrorMessage(empty)).toBe('La exportación falló')

    useEnglish()
    expect(exportErrorMessage(page)).toBe('Export failed')
  })

  // El «Network Error» (o el timeout) de axios está en inglés fijo: sale nadota.connectionError.
  it('sin respuesta (red, timeout): nadota.connectionError en el idioma de la app', async () => {
    configureNadotaForTest()
    const error = new Error('Network Error')
    await readBlobErrorBody(error)
    expect(exportErrorMessage(error)).toBe('Error de conexión')

    useEnglish()
    expect(exportErrorMessage(new Error('timeout of 30000ms exceeded'))).toBe('Connection error')
  })
})

describe('useResourceExport: el error que recibe onExportError ya trae el cuerpo leído', () => {
  it('un 422 del export llega con su message', async () => {
    const reject = () => Promise.reject(failedBlob(422, JSON.stringify({ message: TOO_MANY })))
    const http = { get: reject, post: reject, put: reject, patch: reject, delete: reject, getBlob: reject } as NadotaHttpClient
    configureNadotaForTest({ http: () => http })

    const onExportError = vi.fn()
    const { exportData } = useResourceExport('students', { exportConfig: { enabled: true } as never, onExportError })

    await expect(exportData({ format: 'csv' })).rejects.toThrow()
    expect(onExportError).toHaveBeenCalledOnce()
    expect(exportErrorMessage(onExportError.mock.calls[0]![0])).toBe(TOO_MANY)
  })
})

describe('useResourceExport: los errores propios del composable salen en el idioma de la app', () => {
  const http = () => {
    const reject = () => Promise.reject(new Error('no debería pedir nada'))
    return { get: reject, post: reject, put: reject, patch: reject, delete: reject, getBlob: reject } as NadotaHttpClient
  }

  it('export deshabilitado', async () => {
    configureNadotaForTest({ http })
    const disabled = useResourceExport('students', { exportConfig: { enabled: false } as never })
    await expect(disabled.exportData({ format: 'csv' })).rejects.toThrow(
      new Error('La exportación no está habilitada para este recurso'),
    )

    useEnglish({ http })
    const disabledEn = useResourceExport('students', { exportConfig: { enabled: false } as never })
    await expect(disabledEn.exportData({ format: 'csv' })).rejects.toThrow(
      new Error('Export is not enabled for this resource'),
    )
  })

  it('sin nombre de recurso (ni el parámetro ni la ruta)', async () => {
    configureNadotaForTest({ http })
    const unnamed = useResourceExport('', { exportConfig: { enabled: true } as never })
    await expect(unnamed.exportData({ format: 'csv' })).rejects.toThrow(new Error('Falta el nombre del recurso'))

    useEnglish({ http })
    const unnamedEn = useResourceExport('', { exportConfig: { enabled: true } as never })
    await expect(unnamedEn.exportData({ format: 'csv' })).rejects.toThrow(new Error('Resource name is required'))
  })

  it('lo que se lanza sin ser un Error (no es de axios) llega a onExportError como un Error traducido', async () => {
    const reject = () => Promise.reject('boom')
    const failing = { get: reject, post: reject, put: reject, patch: reject, delete: reject, getBlob: reject } as NadotaHttpClient
    configureNadotaForTest({ http: () => failing })
    const onExportError = vi.fn()
    const { exportData } = useResourceExport('students', { exportConfig: { enabled: true } as never, onExportError })
    await expect(exportData({ format: 'csv' })).rejects.toThrow(new Error('La exportación falló'))

    useEnglish({ http: () => failing })
    const english = useResourceExport('students', { exportConfig: { enabled: true } as never, onExportError })
    await expect(english.exportData({ format: 'csv' })).rejects.toThrow(new Error('Export failed'))
    expect(onExportError).toHaveBeenCalledTimes(2)
  })
})
