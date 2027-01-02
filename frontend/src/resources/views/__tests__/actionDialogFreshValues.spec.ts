// @vitest-environment jsdom
/**
 * El dialog de una acción con campos empieza con lo que el servidor dice al abrirlo, no con lo que dijo al
 * cargar la ficha: guardarlo pisaría lo que otra persona cambió después. Con la ficha, el header y el dialog
 * reales; solo el HTTP es falso.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import type { NadotaHttpClient } from '@/modules/nadota/runtime/types'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'
import ShowHeader from '@/modules/nadota/views/ShowView/components/ShowHeader.vue'
import resourcesEs from '../../locales/es/resources.json'
import utilsEs from '@/modules/nadota/locales/es/nadota-utils.json'
import engineEs from '@/modules/nadota/locales/es/engine.json'

enableAutoUnmount(afterEach)

vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => ({ params: {}, query: {} }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}))
vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

const { default: ResourceShow } = await import('../ResourceShow.vue')

const get = vi.fn()
const post = vi.fn()
/** Lo que contesta `GET …/actions` cada vez, en orden; la última se repite. */
let actionAnswers: Array<() => Promise<unknown>> = []

const adjust = (amount: unknown, more: Partial<ApiAction> = {}): ApiAction => ({
  key: 'adjust', name: 'Ajustar', showOnIndex: false, showOnDetail: true, destructive: false, standalone: false,
  confirmText: null, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar',
  fields: [{ attribute: 'amount', label: 'Monto', type: 'text', component: 'FieldText', default: amount } as unknown as ApiAction['fields'][number]],
  ...more,
})
const offer = (...actions: ApiAction[]) => () => Promise.resolve({ status: 200, data: { actions } })
const failure = (status: number, message?: string) => () =>
  Promise.reject(Object.assign(new Error('Request failed'), { isAxiosError: true, response: { status, data: message ? { message } : '' } }))
const noSignal = () => Promise.reject(Object.assign(new Error('Network Error'), { isAxiosError: true }))

const actionRequests = () => get.mock.calls.filter(([url]) => String(url).endsWith('/resource/actions'))

async function openPage() {
  const i18n = createI18n({
    legacy: false, locale: 'es', messages: { es: { ...resourcesEs, ...utilsEs, nadota: { ...utilsEs.nadota, ...engineEs.nadota } } as never },
    missingWarn: false, fallbackWarn: false,
  })
  const page = mount(ResourceShow, {
    attachTo: document.body,
    props: { resourceName: 'charge', resourceId: 7 },
    global: { plugins: [createPinia(), i18n, [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }]] },
  })
  await vi.waitFor(() => expect(page.findComponent(ShowHeader).exists()).toBe(true))
  await flushPromises()
  return page
}

/** Elegir la acción en el ⋮. */
async function choose(page: Awaited<ReturnType<typeof openPage>>, key = 'adjust') {
  const header = page.findComponent(ShowHeader)
  const action = (header.props('actions') ?? []).find((one) => one.id === `api-${key}`)
  expect(action, `la acción ${key} no está en la ficha`).toBeDefined()
  header.vm.$emit('execute', action!)
  await flushPromises()
}

const dialog = () => document.querySelector('[role="dialog"][data-state="open"]')
const loader = () => dialog()?.querySelector('[role="status"]') ?? null
const input = () => dialog()?.querySelector('input') ?? null
const press = async (text: string) => {
  const found = [...(dialog()?.querySelectorAll('button') ?? [])].find((one) => one.textContent?.trim() === text)
  expect(found, `no hay «${text}»`).toBeDefined()
  found!.click()
  await flushPromises()
}
const field = async () => {
  await vi.waitFor(() => expect(input()).not.toBeNull())
  return input()!
}

beforeEach(() => {
  actionAnswers = []
  vi.mocked(toast.error).mockReset()
  vi.mocked(toast.success).mockReset()
  post.mockReset().mockResolvedValue({ status: 200, data: { type: 'message', message: 'ok' } })
  get.mockReset().mockImplementation((url: string) => {
    if (url.endsWith('/resource/actions')) return (actionAnswers.length > 1 ? actionAnswers.shift()! : actionAnswers[0]!)()
    if (/\/resource\/[78]$/.test(url)) return Promise.resolve({ status: 200, data: { data: { id: Number(url.slice(-1)), key: 'charge', title: 'Cobro', attributes: [], permissions: {} } } })
    return Promise.resolve({ status: 200, data: { data: {} } })
  })
  configureNadotaForTest({ http: () => ({ get, post }) as unknown as NadotaHttpClient })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => resetNadota())

describe('abrir una acción con campos', () => {
  it('empieza con lo que hay ahora, y eso es lo que envía', async () => {
    actionAnswers = [offer(adjust('100')), offer(adjust('80'))]
    const page = await openPage()
    await choose(page)

    expect((await field()).value).toBe('80')
    expect(actionRequests().at(-1)![1]).toMatchObject({ context: 'detail', resources: [7] })
    await press('Guardar')
    expect(post.mock.calls[0]![1]).toMatchObject({ resources: [7], amount: '80' })
  })

  it('usa también los campos de ahora: uno nuevo aparece y se envía', async () => {
    const more = adjust('80')
    more.fields.push({ ...more.fields[0]!, attribute: 'discount', label: 'Descuento', default: '5' })
    actionAnswers = [offer(adjust('100')), offer(more)]
    const page = await openPage()
    await choose(page)
    await field()
    await press('Guardar')
    expect(post.mock.calls[0]![1]).toMatchObject({ amount: '80', discount: '5' })
  })

  it('mientras llega enseña el loader, sin valores ni botón de guardar', async () => {
    let arrive!: (value: unknown) => void
    actionAnswers = [offer(adjust('100')), () => new Promise((resolve) => (arrive = resolve))]
    const page = await openPage()
    await choose(page)

    expect(loader()).not.toBeNull()
    expect(input()).toBeNull()
    expect(dialog()!.textContent).not.toContain('Guardar')
    arrive({ status: 200, data: { actions: [adjust('80')] } })
    expect((await field()).value).toBe('80')
    expect(loader()).toBeNull()
  })

  it.each([
    ['el servidor falla', failure(500, 'No disponible por ahora'), 'No disponible por ahora'],
    ['no hay señal', noSignal, 'Error de conexión'],
    ['el registro ya no existe', failure(404, 'Resource not found.'), 'No se encontró este registro. Puede que lo hayan eliminado.'],
    ['ya no tiene permiso', failure(403, 'This action is unauthorized.'), 'No tienes permiso para hacer esto.'],
    ['la acción ya no está', offer(), 'Esta acción ya no está disponible para este registro.'],
  ])('si %s, avisa y cierra: no se puede guardar lo viejo', async (_name, second, text) => {
    actionAnswers = [offer(adjust('100')), second]
    const page = await openPage()
    await choose(page)

    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(toast.error).toHaveBeenCalledTimes(1)
    expect(vi.mocked(toast.error).mock.calls[0]![1]).toMatchObject({ description: text })
    expect(post).not.toHaveBeenCalled()
  })

  it.each([
    ['en inglés fijo, con nuestro texto', 'The selected resources were not found.', 'No se encontraron los registros elegidos. Puede que los hayan eliminado.'],
    ['de la app, tal como viene', 'La caja ya está cerrada.', 'La caja ya está cerrada.'],
  ])('si el servidor la niega al guardar, el motivo sale %s', async (_name, message, text) => {
    actionAnswers = [offer(adjust('100'))]
    post.mockResolvedValue({ status: 200, data: { type: 'danger', message } })
    const page = await openPage()
    await choose(page)
    await field()
    await press('Guardar')

    expect(vi.mocked(toast.error).mock.calls).toEqual([[text]])
    expect(toast.success).not.toHaveBeenCalled()
    expect(input()?.value).toBe('100')
  })

  it.each([
    ['en inglés fijo, con nuestro texto', 'Action executed successfully.', 'Acción completada'],
    ['de la app, tal como viene', 'Se ajustó la caja.', 'Se ajustó la caja.'],
  ])('si termina bien, el aviso sale %s', async (_name, message, text) => {
    actionAnswers = [offer(adjust('100'))]
    post.mockResolvedValue({ status: 200, data: { type: 'message', message } })
    const page = await openPage()
    await choose(page)
    await field()
    await press('Guardar')

    expect(vi.mocked(toast.success).mock.calls).toEqual([[text]])
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('tras un fallo se puede abrir otra vez', async () => {
    actionAnswers = [offer(adjust('100')), noSignal, offer(adjust('80'))]
    const page = await openPage()
    await choose(page)
    await choose(page)
    expect((await field()).value).toBe('80')
    // El cierre del primero limpia a los 200 ms: no debe vaciar el que ya está abierto.
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(input()?.value).toBe('80')
  })

  it('cerrar mientras carga lo deja cerrado, sin aviso', async () => {
    let fail!: (error: unknown) => void
    actionAnswers = [offer(adjust('100')), () => new Promise((_resolve, reject) => (fail = reject))]
    const page = await openPage()
    await choose(page)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(dialog()).toBeNull())
    fail(new Error('tarde'))
    await flushPromises()
    expect(dialog()).toBeNull()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('ir a otro registro cierra el dialog: lo de uno no se guarda en el otro', async () => {
    actionAnswers = [offer(adjust('100')), offer(adjust('80'))]
    const page = await openPage()
    await choose(page)
    await field()
    await page.setProps({ resourceId: 8 })
    await flushPromises()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(post).not.toHaveBeenCalled()
  })

  it('si falla después de ir a otro registro, no avisa', async () => {
    let fail!: (error: unknown) => void
    actionAnswers = [offer(adjust('100')), () => new Promise((_resolve, reject) => (fail = reject)), offer(adjust('5'))]
    const page = await openPage()
    await choose(page)
    await page.setProps({ resourceId: 8 })
    fail(new Error('tarde'))
    await flushPromises()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(toast.error).not.toHaveBeenCalled()
  })

  it('lo escrito no cambia aunque la ficha se refresque', async () => {
    actionAnswers = [offer(adjust('100')), offer(adjust('80')), offer(adjust('60'))]
    const page = await openPage()
    await choose(page)
    const box = await field()
    box.value = '75'
    box.dispatchEvent(new Event('input', { bubbles: true }))
    page.findComponent(ShowHeader).vm.$emit('refresh')
    await flushPromises()
    await press('Guardar')
    expect(post.mock.calls[0]![1]).toMatchObject({ amount: '75' })
  })
})

describe('las acciones sin campos', () => {
  it('con confirmación abre al instante, sin pedir nada', async () => {
    actionAnswers = [offer(adjust(null, { fields: [], confirmText: '¿Seguro?' }))]
    const page = await openPage()
    const before = actionRequests().length
    await choose(page)
    expect(dialog()!.textContent).toContain('¿Seguro?')
    expect(loader()).toBeNull()
    expect(actionRequests()).toHaveLength(before)
  })

  it('sin dialog se ejecuta directamente', async () => {
    actionAnswers = [offer(adjust(null, { fields: [] }))]
    const page = await openPage()
    await choose(page)
    expect(dialog()).toBeNull()
    expect(post).toHaveBeenCalledTimes(1)
  })
})
