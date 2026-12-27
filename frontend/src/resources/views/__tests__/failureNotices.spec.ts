// @vitest-environment jsdom
/** Guardar o exportar desde las pantallas de un recurso: si no se pudo, el aviso se queda hasta que lo cierren. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, shallowMount } from '@vue/test-utils'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'

enableAutoUnmount(afterEach)

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn(), loading: vi.fn(), promise: vi.fn() }))
const failExport = vi.hoisted(() => ({ with: (_error: Error): void => {} }))

vi.mock('vue-sonner', () => ({ toast }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {}, query: {} }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  RouterLink: { template: '<a />' },
}))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('@/modules/nadota/views/CreateView', () => ({
  CreateView: defineComponent({ name: 'CreateView', emits: ['success', 'error'], setup: () => () => h('form') }),
}))
vi.mock('@/modules/nadota', () => ({ IndexView: defineComponent({ name: 'IndexView', setup: () => () => h('div') }) }))
vi.mock('@/modules/nadota/components/export', () => ({ ExportDialog: { template: '<div />' } }))
vi.mock('@/modules/nadota/composables/useCreateContext', () => ({
  useCreateContext: () => ({ parsedContext: ref({}), hasCreateContext: ref(false), navigateBack: vi.fn() }),
}))
vi.mock('@/modules/resources/composables/useResourceCreate', () => ({
  useResourceCreate: () => ({ resourceName: ref('notes'), createConfig: ref({}), repository: ref({}), isFetching: ref(false) }),
}))
vi.mock('@/modules/resources/composables/useResourceEdit', () => ({
  useResourceEdit: () => ({ resource: ref({}), resourceName: ref('notes'), resourceId: ref(4), editConfig: ref({}), repository: ref({}), isFetching: ref(false) }),
}))
vi.mock('@/modules/resources/composables/index-view', () => ({
  useResourceIndex: () => ({
    repository: ref({}), indexConfig: ref({}), filtersConfig: ref(null), resource: ref(null), apiActions: ref([]),
    exportConfig: ref(null), canExport: ref(false), pollingInterval: ref(0), isLoading: ref(false), resourceName: ref('notes'),
  }),
}))
vi.mock('@/modules/resources/composables/useResourceExport', () => ({
  useResourceExport: (_name: unknown, options: { onExportError: (error: Error) => void }) => {
    failExport.with = options.onExportError
    return { exportData: vi.fn(), isExporting: ref(false), availableFormats: ref([]), availableColumns: ref([]), defaultColumns: ref([]) }
  },
}))

const { default: ResourceCreate } = await import('../ResourceCreate.vue')
const { default: ResourceEdit } = await import('../ResourceEdit.vue')
const { default: ResourceIndexContent } = await import('../ResourceIndexContent.vue')

const STAYS = { duration: Infinity, closeButton: true }
const failed = (status: number, data: unknown) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { isAxiosError: true, response: { status, data } })
const global = { mocks: { $t: (key: string) => key }, renderStubDefaultSlot: true }

beforeEach(() => {
  configureNadotaForTest()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  resetNadota()
  Object.values(toast).forEach((mock) => mock.mockReset())
})

describe.each([
  ['crear', () => shallowMount(ResourceCreate, { global })],
  ['editar', () => shallowMount(ResourceEdit, { props: { resourceId: 4 }, global })],
])('%s', (_name, open) => {
  const fail = (error: unknown) => open().findComponent({ name: 'CreateView' }).vm.$emit('error', error)

  it('un rechazo del servidor se queda', () => {
    fail(failed(422, { message: 'El curso está cerrado.' }))
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('El curso está cerrado.', expect.objectContaining(STAYS))
  })

  it('«revisa el campo marcado» se va solo', () => {
    fail(failed(422, { errors: { name: ['Falta.'] } }))
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(toast.error.mock.calls[0]![1]).toEqual({ duration: 5000 })
  })
})

describe('exportar', () => {
  it('un rechazo del servidor se queda, con su motivo', () => {
    shallowMount(ResourceIndexContent, { global })
    failExport.with(failed(422, { message: 'Son demasiadas filas.' }))
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(
      'resources.exportError',
      expect.objectContaining({ ...STAYS, description: 'Son demasiadas filas.' }),
    )
  })
})
