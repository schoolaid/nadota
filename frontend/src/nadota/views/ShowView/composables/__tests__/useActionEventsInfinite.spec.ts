import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { NadotaHttpClient } from '@/modules/nadota/runtime'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'

const get = vi.fn()

beforeEach(() => {
  configureNadotaForTest({ http: () => ({ get: (...a: unknown[]) => get(...a) }) as unknown as NadotaHttpClient })
})

const { useActionEventsInfinite } = await import('../useActionEventsInfinite')

const URL = '/nadota-api/subscription/resource/541/action-events'

/** Axios rechaza con un Error que lleva la respuesta colgada en `response`. */
function httpError(status: number): Error {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status },
  })
}

async function loaded(result: ReturnType<typeof useActionEventsInfinite>) {
  await vi.waitFor(() => expect(result.isLoading.value).toBe(false))
  return result
}

describe('useActionEventsInfinite cuando el historial no carga', () => {
  beforeEach(() => {
    get.mockReset()
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('expone el 403 para distinguir la falta de permiso de un historial vacío', async () => {
    get.mockRejectedValue(httpError(403))

    const result = await loaded(useActionEventsInfinite({ url: URL }))

    expect(result.errorStatus.value).toBe(403)
    expect(result.events.value).toEqual([])
  })

  it('no reporta estado de error cuando la carga sale bien', async () => {
    get.mockResolvedValue({
      data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } },
    })

    const result = await loaded(useActionEventsInfinite({ url: URL }))

    expect(result.errorStatus.value).toBeNull()
  })

  it('limpia el error al reintentar con éxito', async () => {
    get.mockRejectedValueOnce(httpError(500))
    const result = await loaded(useActionEventsInfinite({ url: URL }))
    expect(result.errorStatus.value).toBe(500)

    get.mockResolvedValue({
      data: {
        data: [{ id: 37956, name: 'Created' }],
        meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
      },
    })
    result.reset()
    await vi.waitFor(() => expect(result.events.value).toHaveLength(1))

    expect(result.errorStatus.value).toBeNull()
  })
})
