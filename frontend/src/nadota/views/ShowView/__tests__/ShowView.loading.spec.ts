// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { config, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import LoadingState from '../../../../brand/LoadingState.vue'
import en from '../../../locales/en/nadota-utils.json'
import es from '../../../locales/es/nadota-utils.json'
import { resetNadota } from '../../../runtime'
import { configureNadotaForTest } from '../../../runtime/testing'
import ShowView from '../ShowView.vue'

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ params: {}, query: {} }),
}))

const never = () => new Promise<never>(() => {})
const row = { data: { data: { id: 7, name: 'Registro siete' } } }

const mountShow = (show: () => Promise<unknown>, { viewConfig = {}, locale = 'es' } = {}) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = mount(ShowView, {
    shallow: true,
    props: {
      resourceId: 7,
      repository: { show, queryKey: () => ['rows'], modelKey: () => 'rows' },
      config: { title: 'Registro', fields: [], ...viewConfig },
    } as never,
    global: {
      plugins: [[VueQueryPlugin, { queryClient: client }], createI18n({ legacy: false, locale, messages: { es, en }, missingWarn: false, fallbackWarn: false })],
      mocks: { $router: { back: vi.fn() } },
      stubs: { LoadingState: false },
    },
  })
  return { wrapper, client }
}

describe('ShowView mientras carga', () => {
  beforeEach(() => {
    configureNadotaForTest()
    config.global.renderStubDefaultSlot = true
  })

  afterEach(() => {
    resetNadota()
    config.global.renderStubDefaultSlot = false
  })

  it.each([
    ['es', 'Abriendo el registro…'],
    ['en', 'Opening the record…'],
  ])('en la primera carga muestra la carita y dice qué se abre (%s)', (locale, text) => {
    const { wrapper } = mountShow(never, { locale })
    expect(wrapper.findComponent(LoadingState).props('text')).toBe(text)
  })

  it('al refrescar se quedan los datos', async () => {
    const show = vi.fn().mockResolvedValueOnce(row).mockImplementation(never)
    const { wrapper, client } = mountShow(show)
    await flushPromises()
    client.invalidateQueries()
    await flushPromises()
    expect(show).toHaveBeenCalledTimes(2)
    expect(wrapper.findComponent(LoadingState).exists()).toBe(false)
    expect(wrapper.text()).toContain(es.nadota.updating)
  })

  it('si falla, sale el error y no la carita', async () => {
    const { wrapper } = mountShow(() => Promise.reject(new Error('sin conexión')))
    await flushPromises()
    expect(wrapper.findComponent(LoadingState).exists()).toBe(false)
    expect(wrapper.text()).toContain(es.nadota.errorLoadingDataShow)
  })

  it('con showLoader: false no muestra nada', () => {
    const { wrapper } = mountShow(never, { viewConfig: { showLoader: false } })
    expect(wrapper.findComponent(LoadingState).exists()).toBe(false)
  })
})
