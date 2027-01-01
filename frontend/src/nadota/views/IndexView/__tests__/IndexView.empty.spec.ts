// @vitest-environment jsdom
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import es from '../../../locales/es/nadota-utils.json'
import { resetNadota } from '../../../runtime'
import { configureNadotaForTest } from '../../../runtime/testing'
import IndexView from '../IndexView.vue'

vi.mock('vue-router', async importOriginal => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useRoute: () => ({ params: {}, query: {} }),
}))

const empty = { data: { data: [], meta: { total: 0 }, links: {} } }

const mountIndex = async (index: () => Promise<unknown>, viewConfig = {}) => {
  const wrapper = mount(IndexView, {
    props: {
      repository: { index, queryKey: () => ['rows'], modelKey: () => 'rows' },
      config: { columns: [{ key: 'name', label: 'Nombre' }], ...viewConfig },
    } as never,
    global: {
      plugins: [
        [VueQueryPlugin, { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) }],
        createI18n({ legacy: false, locale: 'es', messages: { es }, missingWarn: false, fallbackWarn: false }),
      ],
    },
  })
  await flushPromises()
  return wrapper
}

describe('IndexView sin filas', () => {
  beforeEach(() => configureNadotaForTest())
  afterEach(() => resetNadota())

  it('una lista vacía dice que no hay registros, en azul', async () => {
    const wrapper = await mountIndex(() => Promise.resolve(empty))
    expect(wrapper.text()).toContain(es.nadota.noRecords)
    expect(wrapper.get('[data-tone]').attributes('data-tone')).toBe('brand')
  })

  it('una búsqueda sin resultados dice eso, en gris', async () => {
    const wrapper = await mountIndex(() => Promise.resolve(empty))
    await wrapper.get('input').setValue('zzz')
    await vi.waitFor(() => expect(wrapper.text()).toContain(es.nadota.noResultsFound))
    await flushPromises()
    expect(wrapper.get('[data-tone]').attributes('data-tone')).toBe('neutral')
  })

  it.each([
    ['sin mensaje propio', {}],
    ['aunque la lista tenga su propio mensaje de vacía', { emptyMessage: 'Todavía no hay vendedores' }],
  ])('si no cargó, dice que falló y no que esté vacía, en gris (%s)', async (_, viewConfig) => {
    const wrapper = await mountIndex(() => Promise.reject(new Error('500')), viewConfig)
    expect(wrapper.text()).toContain(es.nadota.errorLoading + es.nadota.errorLoadingData)
    expect(wrapper.find('[data-tone] svg.lucide-triangle-alert').exists()).toBe(true)
    expect(wrapper.get('[data-tone]').attributes('data-tone')).toBe('neutral')
  })
})
