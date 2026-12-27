// @vitest-environment jsdom
/**
 * Una acción del API sin dialog que el servidor contesta con `danger`, contra el `<Toaster>` real: queda el
 * rechazo y nada dice que se completó. `executeAction` avisa como lo hace la vista del recurso.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, shallowMount } from '@vue/test-utils'
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createI18n } from 'vue-i18n'
import { Toaster, toast } from 'vue-sonner'
import type { ActionResponse, ApiAction } from '@/modules/nadota/types/ActionTypes'

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ query: {}, params: {} }),
  RouterLink: { render: () => null },
}))

import IndexView from '../IndexView/IndexView.vue'
import IndexBulkActions from '../IndexView/components/IndexBulkActions.vue'
import ShowView from '../ShowView/ShowView.vue'
import ShowHeader from '../ShowView/components/ShowHeader.vue'
import { notifyActionAnswer } from '../../utils/actionError'
import { configureNadotaForTest } from '../../runtime/testing'

enableAutoUnmount(afterEach)

const settle = () => new Promise((resolve) => setTimeout(resolve, 450))
const titles = () => [...document.querySelectorAll('[data-sonner-toast] [data-title]')].map((n) => n.textContent!.trim())

const student = { id: 7 }
const action = {
  key: 'send', name: 'Enviar', fields: [], confirmText: null, showOnIndex: true, showOnDetail: true,
} as unknown as ApiAction

function apiActions(answer: ActionResponse) {
  const executeAction = vi.fn(async () => {
    notifyActionAnswer(answer.type as 'message' | 'danger', answer.message!)
    return answer
  })
  return { enabled: true, actions: [action], executeAction }
}

const repository = {
  modelKey: () => 'students',
  queryKey: () => ['students'],
  index: async () => ({ data: { data: [student], meta: {}, links: {} } }),
  show: async () => ({ data: { data: student } }),
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function open(view: any, props: object) {
  const i18n = createI18n({ legacy: false, locale: 'es', messages: { es: {} }, missingWarn: false, fallbackWarn: false })
  const wrapper = shallowMount(view, {
    props: { repository, config: {}, ...props },
    global: { plugins: [i18n, [VueQueryPlugin, { queryClient: new QueryClient() }]] },
  })
  await flushPromises()
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  configureNadotaForTest()
  mount(Toaster, { props: { duration: 5000 }, attachTo: document.body })
})
afterEach(async () => {
  toast.dismiss()
  await settle()
})

const refused: ActionResponse = { type: 'danger', message: 'No se puede enviar' }
const accepted: ActionResponse = { type: 'message', message: 'Enviado' }

describe('en lote, desde el listado', () => {
  async function runBulk(answer: ActionResponse) {
    const api = apiActions(answer)
    const wrapper = await open(IndexView, { config: { selectable: true }, apiActions: api })
    const bar = () => wrapper.findComponent(IndexBulkActions)
    wrapper.vm.toggleAll()
    await flushPromises()
    expect(bar().props('selectedCount')).toBe(1)
    bar().vm.$emit('execute', bar().props('actions')[0], [student])
    await settle()
    expect(api.executeAction).toHaveBeenCalledWith('send', { resources: [7] })
    return bar().props('selectedCount')
  }

  it('rechazada: solo el rechazo, y la selección sigue para reintentar', async () => {
    expect(await runBulk(refused)).toBe(1)
    expect(titles()).toEqual(['No se puede enviar'])
  })

  it('aceptada: dice que se completó y limpia la selección', async () => {
    expect(await runBulk(accepted)).toBe(0)
    expect(titles()).toContain('nadota.actionCompleted')
  })
})

describe('desde la ficha', () => {
  async function runOne(answer: ActionResponse) {
    const api = apiActions(answer)
    const wrapper = await open(ShowView, { resourceId: 7, apiActions: api })
    const header = wrapper.findComponent(ShowHeader)
    header.vm.$emit('execute', header.props('actions').find((a: { id: string }) => a.id === 'api-send'))
    await settle()
    expect(api.executeAction).toHaveBeenCalledWith('send', { resources: [7] })
  }

  it('rechazada: solo el rechazo', async () => {
    await runOne(refused)
    expect(titles()).toEqual(['No se puede enviar'])
  })

  it('aceptada: dice que se completó', async () => {
    await runOne(accepted)
    expect(titles()).toContain('nadota.actionCompleted')
  })
})
