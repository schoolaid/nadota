// @vitest-environment jsdom
/**
 * Los formularios de crear y editar se dibujan solo con lo que el servidor acaba de contestar: nunca con una
 * copia guardada (guardaría valores viejos encima de un cambio más nuevo), y una vez abiertos nada los
 * recarga por detrás (se perdería lo escrito). Con la vista y el formulario reales; solo el HTTP es falso.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin, onlineManager } from '@tanstack/vue-query'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { configureNadotaForTest } from '@/modules/nadota/runtime/testing'
import { resetNadota } from '@/modules/nadota/runtime'
import type { NadotaHttpClient } from '@/modules/nadota/runtime/types'
import resourcesEs from '../../locales/es/resources.json'
import utilsEs from '@/modules/nadota/locales/es/nadota-utils.json'
import engineEs from '@/modules/nadota/locales/es/engine.json'

enableAutoUnmount(afterEach)

const back = vi.hoisted(() => vi.fn())
vi.mock('vue-router', async (original) => ({
  ...(await original<typeof import('vue-router')>()),
  useRoute: () => ({ params: {}, query: {} }),
  useRouter: () => ({ push: vi.fn(), back }),
}))
vi.mock('vue-sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn(), dismiss: vi.fn() } }))

const { default: ResourceEdit } = await import('../ResourceEdit.vue')
const { default: ResourceCreate } = await import('../ResourceCreate.vue')

const get = vi.fn()
const post = vi.fn()

const answer = (reference: string, id = 7) => ({
  status: 200,
  data: {
    data: {
      id, key: 'service', title: String(id),
      attributes: [{
        key: 'reference', attribute: 'reference', label: 'reference', type: 'text', component: 'FieldText', value: reference,
        rules: [], required: false, props: {}, readonly: false, disabled: false,
        showOnIndex: false, showOnDetail: true, showOnCreation: true, showOnUpdate: true,
      }],
    },
  },
})
const failure = (status: number, message = 'Server Error') => Object.assign(new Error('failed'), { response: { status, data: { message } } })

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } })

async function open(view: unknown, queryClient: QueryClient, resourceId = 7) {
  const i18n = createI18n({
    legacy: false, locale: 'es', messages: { es: { ...resourcesEs, ...utilsEs, nadota: { ...utilsEs.nadota, ...engineEs.nadota } } as never },
    missingWarn: false, fallbackWarn: false,
  })
  const page = mount(view as typeof ResourceEdit, {
    props: (view === ResourceEdit ? { resourceName: 'service', resourceId } : { resourceName: 'service' }) as { resourceName: string; resourceId: number },
    global: { plugins: [createPinia(), i18n, [VueQueryPlugin, { queryClient }]] },
  })
  await flushPromises()
  return page
}
type Page = Awaited<ReturnType<typeof open>>

const form = async (page: Page) => {
  await vi.waitFor(() => expect(page.find('input').exists()).toBe(true))
  return page.find('input')
}
const typed = (page: Page) => (page.find('input').element as HTMLInputElement).value
const button = (page: Page, text: string) => page.findAll('button').find((one) => one.text() === text)
const SAVE = 'Actualizar'
const RETRY = 'Reintentar'

beforeEach(() => {
  get.mockReset()
  post.mockReset().mockResolvedValue({ status: 200, data: { data: { id: 7 } } })
  back.mockReset()
  configureNadotaForTest({ http: () => ({ get, post }) as unknown as NadotaHttpClient })
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  onlineManager.setOnline(true)
  vi.useRealTimers()
  resetNadota()
})

describe('editar un registro que ya se había abierto', () => {
  /** Lo abre una vez con OLD y se va, como quien vuelve a la ficha. */
  async function openedBefore() {
    const queryClient = newClient()
    get.mockResolvedValueOnce(answer('OLD'))
    const first = await open(ResourceEdit, queryClient)
    await form(first)
    expect(typed(first)).toBe('OLD')
    first.unmount()
    return queryClient
  }

  it('la carga falla: avisa, sin formulario ni «Actualizar»; «Reintentar» trae lo de ahora', async () => {
    const queryClient = await openedBefore()
    get.mockRejectedValueOnce(failure(500))
    const page = await open(ResourceEdit, queryClient)

    expect(page.find('input').exists()).toBe(false)
    expect(button(page, SAVE)).toBeUndefined()
    expect(page.find('[role="alert"]').text()).toContain('No se pudieron cargar los datos')

    get.mockResolvedValueOnce(answer('NEW'))
    await button(page, RETRY)!.trigger('click')
    await form(page)
    expect(typed(page)).toBe('NEW')
    expect(page.find('[role="alert"]').exists()).toBe(false)
  })

  it('mientras carga no enseña lo de antes', async () => {
    const queryClient = await openedBefore()
    let arrive!: (value: unknown) => void
    get.mockReturnValueOnce(new Promise((resolve) => (arrive = resolve)))
    const page = await open(ResourceEdit, queryClient)

    expect(page.find('input').exists()).toBe(false)
    expect(button(page, SAVE)).toBeUndefined()

    arrive(answer('NEW'))
    await form(page)
    expect(typed(page)).toBe('NEW')
  })

  it('sin señal tampoco enseña lo de antes: avisa', async () => {
    const queryClient = await openedBefore()
    onlineManager.setOnline(false)
    get.mockRejectedValueOnce(new Error('Network Error'))
    const page = await open(ResourceEdit, queryClient)

    expect(page.find('input').exists()).toBe(false)
    expect(button(page, SAVE)).toBeUndefined()
    expect(button(page, RETRY)).toBeDefined()
  })

  it('el navegador dice que no hay señal pero la hay: abre', async () => {
    onlineManager.setOnline(false)
    get.mockResolvedValueOnce(answer('NEW'))
    const page = await open(ResourceEdit, newClient())
    await form(page)
    expect(typed(page)).toBe('NEW')
  })

  it('después de guardar, abrirlo otra vez no enseña lo de antes del guardado', async () => {
    const queryClient = newClient()
    get.mockResolvedValueOnce(answer('BEFORE'))
    const first = await open(ResourceEdit, queryClient)
    await (await form(first)).setValue('SAVED')
    await button(first, SAVE)!.trigger('click')
    await vi.waitFor(() => expect(post).toHaveBeenCalledOnce())
    expect((post.mock.calls[0]![1] as FormData).get('reference')).toBe('SAVED')
    first.unmount()

    get.mockRejectedValueOnce(failure(500))
    const again = await open(ResourceEdit, queryClient)
    expect(again.html()).not.toContain('BEFORE')
    expect(button(again, SAVE)).toBeUndefined()
  })

  it('pasar de un registro a otro y volver no enseña lo que se leyó la primera vez', async () => {
    get.mockResolvedValueOnce(answer('OLD')).mockResolvedValueOnce(answer('OTHER', 8)).mockRejectedValueOnce(failure(500))
    const page = await open(ResourceEdit, newClient())
    await form(page)
    await page.setProps({ resourceId: 8 })
    await vi.waitFor(() => expect(typed(page)).toBe('OTHER'))
    await new Promise((resolve) => setTimeout(resolve, 5))
    await page.setProps({ resourceId: 7 })
    await flushPromises()
    expect(get).toHaveBeenCalledTimes(3)
    expect(page.find('input').exists()).toBe(false)
  })
})

describe('la primera vez que se abre', () => {
  it('la carga falla: avisa en vez de quedar en blanco, y se puede regresar', async () => {
    get.mockRejectedValueOnce(failure(500, 'SQLSTATE[42S22] secret'))
    const page = await open(ResourceEdit, newClient())
    expect(page.find('[role="alert"]').text()).toContain('No se pudieron cargar los datos')
    expect(page.text()).not.toContain('SQLSTATE')
    await button(page, 'Regresar')!.trigger('click')
    expect(back).toHaveBeenCalledOnce()
  })

  it('contesta sin los datos del registro: avisa, no se queda cargando', async () => {
    get.mockResolvedValueOnce({ status: 200, data: {} })
    const page = await open(ResourceEdit, newClient())
    expect(page.find('[role="alert"]').exists()).toBe(true)
  })

  it('un 403 dice que falta el permiso', async () => {
    get.mockRejectedValueOnce(failure(403, 'This action is unauthorized.'))
    const page = await open(ResourceEdit, newClient())
    expect(page.find('[role="alert"]').text()).toContain('No tienes permiso')
  })
})

describe.each([
  ['editar', ResourceEdit],
  ['crear', ResourceCreate],
])('quien ya está escribiendo en %s no pierde lo escrito', (_name, view) => {
  async function writing() {
    const queryClient = newClient()
    get.mockResolvedValueOnce(answer('OLD'))
    const page = await open(view, queryClient)
    await (await form(page)).setValue('typing…')
    return { page, queryClient }
  }

  it.each([
    ['termina', () => get.mockResolvedValue(answer('NEW'))],
    ['falla', () => get.mockRejectedValue(failure(500))],
  ])('algo manda recargar y la carga %s', async (_end, prepare) => {
    const { page, queryClient } = await writing()
    prepare()
    void queryClient.invalidateQueries()
    await flushPromises()
    expect(page.find('input').exists()).toBe(true)
    await flushPromises()
    expect(typed(page)).toBe('typing…')
  })

  it('se va la señal y vuelve, con el formulario abierto hace rato', async () => {
    const { page } = await writing()
    get.mockResolvedValue(answer('NEW'))
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now + 11 * 60 * 1000)
    onlineManager.setOnline(false)
    onlineManager.setOnline(true)
    await flushPromises()
    expect(page.find('input').exists()).toBe(true)
    await flushPromises()
    expect(typed(page)).toBe('typing…')
    vi.mocked(Date.now).mockRestore()
  })
})

describe('crear', () => {
  it('la carga falla, aunque ya se hubiera abierto antes: avisa y deja reintentar', async () => {
    const queryClient = newClient()
    get.mockResolvedValueOnce(answer(''))
    const first = await open(ResourceCreate, queryClient)
    await form(first)
    first.unmount()

    get.mockRejectedValueOnce(failure(500))
    const page = await open(ResourceCreate, queryClient)
    expect(page.find('input').exists()).toBe(false)
    expect(page.find('[role="alert"]').exists()).toBe(true)

    get.mockResolvedValueOnce(answer(''))
    await button(page, RETRY)!.trigger('click')
    await form(page)
  })
})
