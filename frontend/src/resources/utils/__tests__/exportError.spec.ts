import { afterEach, describe, expect, it, vi } from 'vitest'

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

  it('un 5xx no muestra su texto (como los CRUD): queda el texto del error', async () => {
    const error = failedBlob(500, JSON.stringify({ message: 'SQLSTATE[42S22]: Column not found' }))
    await readBlobErrorBody(error)

    expect(exportErrorMessage(error)).toBe('Request failed with status code 500')
  })

  it('un Blob que no es JSON: queda el Blob y el respaldo de hoy (el texto del error)', async () => {
    const error = failedBlob(502, '<html>Bad Gateway</html>', 'text/html')
    await readBlobErrorBody(error)

    expect(error.response.data).toBeInstanceOf(Blob)
    expect(exportErrorMessage(error)).toBe('Request failed with status code 502')
  })

  it('sin respuesta (red, timeout): el texto del error', async () => {
    const error = new Error('Network Error')
    await readBlobErrorBody(error)

    expect(exportErrorMessage(error)).toBe('Network Error')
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
