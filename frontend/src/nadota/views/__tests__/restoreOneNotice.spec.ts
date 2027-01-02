// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { config as testConfig, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import es from '../../locales/es/nadota-utils.json'
import { resetNadota } from '../../runtime'
import { configureNadotaForTest } from '../../runtime/testing'
import ShowHeader from '../ShowView/components/ShowHeader.vue'
import ShowView from '../ShowView/ShowView.vue'

/** Restaurar desde la ficha da un solo aviso, y es el suyo: «Acción completada» salía también después de un error. */
const notices = vi.hoisted(() => [] as string[])
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ params: {}, query: {} }),
}))
vi.mock('vue-sonner', () => {
  const note = (kind: string) => (text: string) => notices.push(`${kind}: ${text}`)
  return { toast: { success: note('bien'), error: note('error'), loading: note('espera'), warning: note('ojo'), dismiss: vi.fn() } }
})

const restore = vi.fn()
const record = { id: 7, name: 'Siete', deletedAt: '2026-12-01', permissions: { restore: true } }

async function restoreFromRecord(callbacks: object = {}) {
  const wrapper = mount(ShowView, {
    attachTo: document.body,
    props: {
      resourceId: 7,
      repository: { show: () => Promise.resolve({ data: { data: record } }), restore, queryKey: () => ['r'], modelKey: () => 'r' },
      config: { title: 'Registro', fields: [], crudActions: { restore: true, callbacks } },
    } as never,
    global: {
      plugins: [
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        createI18n({ legacy: false, locale: 'es', messages: { es }, missingWarn: false, fallbackWarn: false }),
      ] as never,
      mocks: { $router: { back: vi.fn() } },
    },
  })
  await flushPromises()
  const header = wrapper.getComponent(ShowHeader)
  header.vm.$emit('execute', header.props('actions')!.find(({ id }) => id === 'restore'))
  await flushPromises()
  // Los textos comunes no se cargan aquí: el botón dice su clave.
  const confirm = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button, [role="alertdialog"] button')]
    .find((button) => button.textContent?.trim() === 'nadota.common.restore')!
  confirm.click()
  await flushPromises()
}

beforeEach(() => {
  configureNadotaForTest()
  notices.length = 0
  restore.mockReset()
  testConfig.global.config.errorHandler = () => {}
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  resetNadota()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
enableAutoUnmount(afterEach)

it('si falla, solo dice que falló', async () => {
  restore.mockRejectedValue(Object.assign(new Error('422'), { isAxiosError: true, response: { status: 422, data: { message: 'Primero restaura su grupo' } } }))
  await restoreFromRecord()

  expect(restore).toHaveBeenCalledTimes(1)
  expect(notices).toEqual(['error: Error al restaurar'])
})

it('si sale bien, lo dice una vez', async () => {
  restore.mockResolvedValue({ data: { data: { ...record, deletedAt: null } } })
  await restoreFromRecord()

  expect(restore).toHaveBeenCalledTimes(1)
  expect(notices).toEqual(['bien: Restaurado exitosamente'])
})

it('si la aplicación lo detiene antes, no dice que se completó', async () => {
  await restoreFromRecord({ beforeRestore: () => false })

  expect(restore).not.toHaveBeenCalled()
  expect(notices).toEqual([])
})
