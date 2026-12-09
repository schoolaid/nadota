import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { NadotaResourceRepository } from '../NadotaResourceRepository'

/**
 * Contrato de nadota-auditoria (paquete feat/nadota-auditoria eeeb9dd). Las respuestas son las
 * literales que mandó el worker del paquete.
 */
const get = vi.fn()

beforeEach(() => {
  get.mockReset()
  const unavailable = () => Promise.reject(new Error('sin http'))
  configureNadotaForTest({
    http: () => ({ get, post: unavailable, put: unavailable, patch: unavailable, delete: unavailable, getBlob: unavailable }),
  })
})

describe('acciones con el registro (D5)', () => {
  const actions = {
    actions: [
      {
        key: 'set-mcp-access',
        name: 'MCP access',
        fields: [{ key: 'mcp_enabled', attribute: 'mcp_enabled', type: 'boolean', component: 'FieldToggle', default: true }],
        showOnIndex: false,
        showOnDetail: true,
        destructive: false,
        standalone: false,
        confirmText: null,
        confirmButtonText: 'Run Action',
        cancelButtonText: 'Cancel',
      },
    ],
  }

  it('el detalle pide las acciones con resources[] para que los fields traigan el estado del registro', async () => {
    get.mockResolvedValue({ data: actions })

    const result = await NadotaResourceRepository('tenant').getActions('detail', [42])

    expect(get).toHaveBeenCalledWith('/nadota-api/tenant/resource/actions', { context: 'detail', resources: [42] })
    expect(result[0]?.fields[0]?.default).toBe(true)
  })

  it('sin registro (index) no manda resources', async () => {
    get.mockResolvedValue({ data: { actions: [] } })

    await NadotaResourceRepository('tenant').getActions('index')

    expect(get).toHaveBeenCalledWith('/nadota-api/tenant/resource/actions', { context: 'index' })
  })
})

describe('index: meta plano (HTTP-001)', () => {
  const row = { id: 1, attributes: [] }

  it('lee el meta nuevo, sin arrays ni meta.links', async () => {
    get.mockResolvedValue({
      data: {
        data: [row],
        meta: { current_page: 1, last_page: 1, per_page: 10, total: 1, from: 1, to: 1 },
        links: { first: 'https://demo.test/nadota-api/tenant/resource?page=1', last: 'https://demo.test/nadota-api/tenant/resource?page=1', prev: null, next: null },
      },
    })

    const { data } = await NadotaResourceRepository('tenant').index({ page: 1, perPage: 10 })

    expect(data.meta).toMatchObject({ current_page: 1, last_page: 1, per_page: 10, total: 1, from: 1, to: 1, links: [], path: '' })
    expect(data.data).toEqual([row])
  })

  it('sigue leyendo el meta duplicado de nadota 1.7.x (el panel puede salir antes que el API)', async () => {
    get.mockResolvedValue({
      data: {
        data: [row],
        meta: { current_page: [1, 1], last_page: [1, 1], per_page: [10, 10], total: [1, 1], from: [1, 1], to: [1, 1], links: [], path: 'x' },
        links: { first: ['a', 'a'], last: ['a', 'a'], prev: [null, null], next: [null, null] },
      },
    })

    const { data } = await NadotaResourceRepository('tenant').index({ page: 1, perPage: 10 })

    expect(data.meta).toMatchObject({ current_page: 1, last_page: 1, per_page: 10, total: 1 })
  })
})
