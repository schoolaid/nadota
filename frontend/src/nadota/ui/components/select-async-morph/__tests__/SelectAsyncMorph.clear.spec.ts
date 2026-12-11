// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import es from '@/modules/nadota/locales/es/ui.json'

enableAutoUnmount(afterEach)

// El selector de registros pide opciones al API: aquí basta un stub.
vi.mock('@/modules/nadota/ui/components/select-async', () => ({
  SelectAsync: defineComponent({ props: ['clearable'], setup: () => () => h('div', { 'data-test': 'records' }) }),
}))

const { default: SelectAsyncMorph } = await import('../SelectAsyncMorph.vue')

const i18n = () => createI18n({ legacy: false, locale: 'es', messages: { es } })
const morphTypes = [
  { value: 'customer', label: 'Cliente', optionsUrl: 'x/customer' },
  { value: 'seller', label: 'Vendedor', optionsUrl: 'x/seller' },
]

/** MorphTo-3: un MorphTo opcional no tenía cómo volver a «sin relación». */
describe('SelectAsyncMorph clearable', () => {
  const render = (props: Record<string, unknown>) =>
    mount(SelectAsyncMorph, {
      props: { morphTypes, modelValue: { type: 'customer', id: 5 }, ...props },
      global: { plugins: [i18n()] },
    })

  it('quita el tipo y el registro', async () => {
    const w = render({ clearable: true })

    const clear = w.findAll('button').find((b) => b.text() === es.nadotaUi.clearSelection)
    expect(clear).toBeDefined()
    await clear!.trigger('click')

    expect(w.emitted('change')?.at(-1)).toEqual([{ type: null, id: null }])
    expect(w.find('[data-test="records"]').exists()).toBe(false)
  })

  it('sin clearable (o deshabilitado) no ofrece quitar', () => {
    for (const props of [{}, { clearable: true, disabled: true }]) {
      const w = render(props)
      expect(w.findAll('button').some((b) => b.text() === es.nadotaUi.clearSelection)).toBe(false)
    }
  })
})
