// @vitest-environment jsdom
/** Lo que el servidor contesta a una acción desde el índice sale en el idioma elegido, no en inglés fijo. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { enableAutoUnmount, flushPromises, shallowMount } from '@vue/test-utils'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'

enableAutoUnmount(afterEach)

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() }))
const executeAction = vi.hoisted(() => vi.fn())

vi.mock('vue-sonner', () => ({ toast }))
vi.mock('vue-router', () => ({
  useRoute: () => ({ params: {}, query: {} }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('@/modules/nadota', () => ({
  IndexView: defineComponent({ name: 'IndexView', props: ['apiActions'], setup: () => () => h('div') }),
}))
vi.mock('@/modules/nadota/components/export', () => ({ ExportDialog: defineComponent({ name: 'ExportDialog', setup: () => () => h('div') }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('@/modules/resources/composables/index-view', () => ({
  useResourceIndex: () => ({
    repository: ref({ executeAction }), indexConfig: ref({}), filtersConfig: ref(null), resource: ref(null), apiActions: ref([]),
    exportConfig: ref(null), canExport: ref(false), pollingInterval: ref(0), isLoading: ref(false), resourceName: ref('notes'),
  }),
}))

const { default: ResourceIndexContent } = await import('../ResourceIndexContent.vue')

beforeEach(() => configureNadotaForTest())
afterEach(() => {
  resetNadota()
  Object.values(toast).forEach((mock) => mock.mockReset())
})

async function runWith(response: { type: string; message: string }) {
  executeAction.mockResolvedValue(response)
  const wrapper = shallowMount(ResourceIndexContent, {
    global: { mocks: { $t: (key: string) => key }, stubs: { RouterLink: true } },
  })
  const config = wrapper.findComponent({ name: 'IndexView' }).props('apiActions') as { executeAction: (key: string, payload: object) => Promise<unknown> }
  await config.executeAction('close', { resources: [1, 2] })
  await flushPromises()
}

describe('una acción que termina desde el índice', () => {
  it.each([
    ['Action executed successfully.', 'Acción completada'],
    ['Se cerraron 2 cajas.', 'Se cerraron 2 cajas.'],
    ['', 'resources.actionCompleted'],
  ])('«%s» se muestra como «%s»', async (message, text) => {
    await runWith({ type: 'message', message })

    expect(toast.success.mock.calls).toEqual([[text]])
    expect(toast.error).not.toHaveBeenCalled()
  })
})

describe('una acción negada desde el índice', () => {
  it.each([
    ['The selected resources were not found.', 'No se encontraron los registros elegidos. Puede que los hayan eliminado.'],
    ['You are not authorized to run this action on the selected resources.', 'No tienes permiso para hacer esto.'],
    ['La caja ya está cerrada.', 'La caja ya está cerrada.'],
    ['', 'nadota.actionError'],
  ])('«%s» se muestra como «%s»', async (message, text) => {
    await runWith({ type: 'danger', message })

    expect(toast.error.mock.calls).toEqual([[text]])
    expect(toast.success).not.toHaveBeenCalled()
  })
})
