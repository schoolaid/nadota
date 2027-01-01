// @vitest-environment jsdom
/**
 * Un export que falla desde el índice: un aviso, y nada más. `exportData` relanza después de avisar (es de
 * la API pública); si la pantalla no lo atrapa, cada export fallido es también un error sin atender (Sentry).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { AxiosError, type AxiosResponse } from 'axios'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import type { NadotaHttpClient } from '@/modules/nadota/runtime/types'

enableAutoUnmount(afterEach)

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }))

vi.mock('vue-sonner', () => ({ toast }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {}, query: {} }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('@/modules/nadota', () => ({ IndexView: defineComponent({ name: 'IndexView', setup: () => () => h('div') }) }))
vi.mock('@/modules/nadota/components/export', () => ({
  ExportDialog: defineComponent({ name: 'ExportDialog', emits: ['export'], setup: () => () => h('div') }),
}))
vi.mock('@/modules/resources/composables/index-view', () => ({
  useResourceIndex: () => ({
    repository: ref({}), indexConfig: ref({}), filtersConfig: ref(null), resource: ref(null), apiActions: ref([]),
    exportConfig: ref({ enabled: true, formats: [], columns: [], defaultColumns: [] }), canExport: ref(true),
    pollingInterval: ref(0), isLoading: ref(false), resourceName: ref('notes'),
  }),
}))

const { default: ResourceIndexContent } = await import('../ResourceIndexContent.vue')

const TOO_MANY = 'Son demasiadas filas.'
const unhandled = vi.fn()

/** Pide un CSV desde el dialog, con un cliente HTTP que rechaza con `error`. */
async function exportFailingWith(error: unknown, config: Parameters<typeof configureNadotaForTest>[0] = {}) {
  const http = { getBlob: () => Promise.reject(error) } as unknown as NadotaHttpClient
  configureNadotaForTest({ http: () => http, ...config })
  const wrapper = shallowMount(ResourceIndexContent, {
    global: { mocks: { $t: (key: string) => key }, stubs: { RouterLink: true }, config: { errorHandler: unhandled } },
  })
  wrapper.findComponent({ name: 'ExportDialog' }).vm.$emit('export', { format: 'csv', columns: ['id'] })
  await flushPromises()
  // `readBlobErrorBody` lee el Blob con un FileReader en jsdom: tarda más que las promesas
  await vi.waitFor(() => expect(toast.error.mock.calls.length + unhandled.mock.calls.length).toBeGreaterThan(0))
  await flushPromises()
}

const response = (status: number, data: unknown) => ({ status, data }) as AxiosResponse

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => {
  resetNadota()
  unhandled.mockReset()
  Object.values(toast).forEach((mock) => mock.mockReset())
})

describe('un export que falla desde el índice', () => {
  it('un rechazo del servidor: un aviso con su motivo y ningún error sin atender', async () => {
    const body = new Blob([JSON.stringify({ message: TOO_MANY })], { type: 'application/json' })
    await exportFailingWith(new AxiosError('Request failed with status code 422', 'ERR_BAD_REQUEST', undefined, null, response(422, body)))

    expect(toast.error).toHaveBeenCalledExactlyOnceWith('resources.exportError', expect.objectContaining({ description: TOO_MANY }))
    expect(unhandled).not.toHaveBeenCalled()
  })

  // Hay versiones de axios donde `AxiosError` no es un Error nativo: en un `ref`, Vue lo envuelve en un proxy.
  it('un error que Vue envuelve al guardarlo en exportError también cuenta como avisado', async () => {
    const error = Object.assign(Object.create(Error.prototype) as Error, { message: 'Network Error', isAxiosError: true })
    expect(ref(error).value).not.toBe(error)
    await exportFailingWith(error)

    expect(toast.error).toHaveBeenCalledExactlyOnceWith('resources.exportError', expect.objectContaining({ description: 'Error de conexión' }))
    expect(unhandled).not.toHaveBeenCalled()
  })

  it('si lo que falla es el aviso (un handler de la app), ese error sigue subiendo', async () => {
    const broken = new Error('handler roto')
    await exportFailingWith(new AxiosError('Network Error'), {
      errors: { handlers: [() => { throw broken }] },
    })

    expect(toast.error).not.toHaveBeenCalled()
    expect(unhandled).toHaveBeenCalledTimes(1)
    expect(unhandled.mock.calls[0]![0]).toBe(broken)
  })
})
