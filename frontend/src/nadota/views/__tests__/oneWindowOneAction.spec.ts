// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { config as testConfig, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import es from '../../locales/es/nadota-utils.json'
import { resetNadota } from '../../runtime'
import { configureNadotaForTest } from '../../runtime/testing'
import { useIndexActions } from '../IndexView/composables/useIndexActions'
import IndexView from '../IndexView/IndexView.vue'
import AttachDialog from '../ShowView/components/AttachDialog.vue'
import ShowHeader from '../ShowView/components/ShowHeader.vue'
import { useShowActions } from '../ShowView/composables/useShowActions'
import ShowView from '../ShowView/ShowView.vue'

/**
 * Una ventana de confirmación, una acción. Al salir bien la ventana se cierra, pero sigue a la vista 200 ms mientras se
 * desvanece: un segundo clic ahí volvía a correr la acción, también sobre varias filas. Si falla, se puede reintentar.
 */
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ params: {}, query: {} }),
}))
vi.mock('vue-sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn(), warning: vi.fn() },
}))

const rows = [{ id: 1, name: 'Uno' }, { id: 2, name: 'Dos' }]
const plugins = () => [
  [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
  createI18n({ legacy: false, locale: 'es', messages: { es }, missingWarn: false, fallbackWarn: false }),
] as never

/** En jsdom no hay animaciones y la ventana desaparece al cerrarse: aquí se queda, como en el navegador. */
function fadingDialogs() {
  const original = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const state = element.getAttribute('data-state')
    return new Proxy(original(element, pseudo), {
      get(style, name) {
        if (name === 'animationName') return state === 'closed' ? 'exit' : 'enter'
        const value = Reflect.get(style, name, style)
        return typeof value === 'function' ? value.bind(style) : value
      },
    })
  })
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"], [role="alertdialog"]')
const button = (text: string, within: ParentNode = document) =>
  [...within.querySelectorAll('button')].find((el) => el.textContent?.trim() === text)!
/** `dispatchEvent` llega aunque el botón esté apagado: así también se prueba que no basta con apagarlo. */
const click = async (el: Element) => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  await flushPromises()
}

const confirm = { title: '¿Seguro?', description: '¿Seguro?', confirmText: 'Sí, hacerlo' }
const apiAction = (extra = {}) => ({
  key: 'send', name: 'Enviar', fields: [], showOnIndex: true, showOnDetail: true, destructive: false,
  confirmText: '¿Enviar?', confirmButtonText: 'Sí, hacerlo', cancelButtonText: null, component: null, icon: null,
  standalone: false, singleOnly: false, ...extra,
})

async function openList(props: object) {
  const index = () => Promise.resolve({ data: { data: rows, meta: { total: 2 }, links: {} } })
  const { config, ...rest } = props as { config?: object }
  const wrapper = mount(IndexView, {
    attachTo: document.body,
    props: {
      repository: { index, queryKey: () => ['rows'], modelKey: () => 'rows' },
      config: { columns: [{ key: 'name', label: 'Nombre' }], selectable: true, ...config },
      ...rest,
    } as never,
    global: { plugins: plugins() },
  })
  await flushPromises()
  await click(wrapper.element.querySelector('[role="checkbox"]')!)
  await click(button('Enviar'))
}

async function openRecord(props: object) {
  const { config, ...rest } = props as { config?: object }
  const wrapper = mount(ShowView, {
    attachTo: document.body,
    props: {
      resourceId: 7,
      repository: { show: () => Promise.resolve({ data: { data: { id: 7, name: 'Siete' } } }), queryKey: () => ['r'], modelKey: () => 'r' },
      config: { title: 'Registro', fields: [], ...config },
      ...rest,
    } as never,
    global: { plugins: plugins(), mocks: { $router: { back: vi.fn() } } },
  })
  await flushPromises()
  const header = wrapper.getComponent(ShowHeader)
  header.vm.$emit('execute', header.props('actions')!.find(({ id }) => id.endsWith('send')))
  await flushPromises()
}

beforeEach(() => {
  configureNadotaForTest()
  fadingDialogs()
  // Un fallo ya se avisó en un toast; la vista lo relanza y aquí termina.
  testConfig.global.config.errorHandler = () => {}
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  resetNadota()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
// Después del anterior, porque corren al revés: primero se desmonta y luego se limpia la página.
enableAutoUnmount(afterEach)

const run = vi.fn()
const ownAction = { id: 'send', label: 'Enviar', confirm, handler: run }
const places = {
  'una acción sobre varias filas': () => openList({ config: { bulkActions: [ownAction] } }),
  'una acción propia sobre varias filas': () =>
    openList({ apiActions: { enabled: true, actions: [apiAction()], executeAction: run } }),
  'una acción del registro': () => openRecord({ config: { actions: [ownAction] } }),
  'una acción propia del registro': () =>
    openRecord({ apiActions: { enabled: true, actions: [apiAction()], executeAction: run } }),
}

describe.each(Object.entries(places))('%s', (_, open) => {
  beforeEach(() => {
    run.mockReset().mockResolvedValue({ type: 'message' })
  })

  const openWindow = async () => {
    await open()
    expect(dialog()?.dataset.state).toBe('open')
  }

  it('un segundo clic mientras la ventana se cierra no la repite', async () => {
    await openWindow()
    await click(button('Sí, hacerlo'))
    expect(dialog()?.dataset.state).toBe('closed')
    const { disabled } = button('Sí, hacerlo')
    await click(button('Sí, hacerlo'))

    expect(run).toHaveBeenCalledOnce()
    expect(disabled).toBe(true)
  })

  it('un segundo clic mientras corre no la repite', async () => {
    run.mockReturnValue(new Promise(() => {}))
    await openWindow()
    await click(button('Sí, hacerlo'))
    const { disabled } = button('Sí, hacerlo')
    await click(button('Sí, hacerlo'))

    expect(run).toHaveBeenCalledOnce()
    expect(disabled).toBe(true)
  })

  it('cancelada, confirmar mientras se cierra no la corre', async () => {
    await openWindow()
    await click([...dialog()!.querySelectorAll('button')].find((el) => /cancel/i.test(el.textContent ?? ''))!)
    expect(dialog()?.dataset.state).toBe('closed')
    await click(button('Sí, hacerlo'))

    expect(run).not.toHaveBeenCalled()
  })

  it('si falla, la ventana sigue abierta y se puede reintentar', async () => {
    run.mockRejectedValueOnce(new Error('500'))
    await openWindow()
    await click(button('Sí, hacerlo'))
    expect(dialog()?.dataset.state).toBe('open')
    expect(button('Sí, hacerlo').disabled).toBe(false)
    await click(button('Sí, hacerlo'))

    expect(run).toHaveBeenCalledTimes(2)
    expect(dialog()?.dataset.state).toBe('closed')
  })
})

it('Enter dos veces en el campo de una acción la manda una vez', async () => {
  run.mockReset().mockReturnValue(new Promise(() => {}))
  const fields = [{ attribute: 'note', label: 'Nota', type: 'text', rules: [], required: false, default: 'x' }]
  await openRecord({ apiActions: { enabled: true, actions: [apiAction({ fields })], executeAction: run } })
  for (let n = 0; n < 2; n++) {
    dialog()!.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()
  }

  expect(run).toHaveBeenCalledOnce()
})

it('agregar a una relación: la ventana cerrándose no agrega otra vez', async () => {
  const wrapper = mount(AttachDialog, {
    attachTo: document.body,
    props: { open: false, urls: { options: '/options', attach: '/attach', detach: '/detach' }, fieldKey: 'tags', parentId: 7 } as never,
    global: { plugins: plugins(), stubs: { SelectAsyncMultiple: true } },
  })
  await wrapper.setProps({ open: true })
  await flushPromises()
  wrapper.getComponent({ name: 'SelectAsyncMultiple' }).vm.$emit('update:modelValue', [3])
  await flushPromises()
  const add = () => [...dialog()!.querySelectorAll('button')].find((el) => el.textContent?.includes('nadota.common.add'))!
  await click(add())
  const before = wrapper.emitted('attach')?.length ?? 0
  await wrapper.setProps({ open: false })
  const { disabled } = add()
  await click(add())

  expect(before).toBe(1)
  expect(wrapper.emitted('attach')).toHaveLength(1)
  expect(disabled).toBe(true)
})

describe.each([
  ['useIndexActions', useIndexActions],
  ['useShowActions', useShowActions],
])('%s', (_, useActions) => {
  const setup = () => {
    let actions!: ReturnType<typeof useShowActions>
    mount({ setup: () => ((actions = useActions() as never), () => null) }, { global: { plugins: plugins() } })
    return actions
  }
  const action = (handler: () => Promise<unknown>) => ({ id: 'a', label: 'A', confirm, handler }) as never

  it('una app con su propia ventana puede cerrarla antes de confirmar', async () => {
    const handler = vi.fn().mockResolvedValue(null)
    const { executeAction, confirmAction, confirmationState } = setup()
    await executeAction(action(handler), { id: 1 })
    confirmationState.value.open = false
    await confirmAction()
    await confirmAction()

    expect(handler).toHaveBeenCalledOnce()
  })

  it('la que termina tarde no cierra ni enciende la ventana que se abrió después', async () => {
    let finish!: () => void
    const { executeAction, confirmAction, confirmationState } = setup()
    await executeAction(action(() => new Promise<void>((resolve) => (finish = resolve))), { id: 1 })
    const first = confirmAction()
    confirmationState.value.open = false
    await executeAction(action(() => new Promise(() => {})), { id: 2 })
    void confirmAction()
    finish()
    await first

    expect(confirmationState.value).toMatchObject({ open: true, loading: true, item: { id: 2 } })
  })
})
