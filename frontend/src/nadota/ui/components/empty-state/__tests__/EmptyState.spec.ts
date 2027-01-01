// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { CircleAlert, Lock, Receipt, SearchX, ShieldAlert, ShieldOff, TriangleAlert } from 'lucide-vue-next'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import EmptyState from '../EmptyState.vue'

const toneOf = async (props: Record<string, unknown>) => {
  const wrapper = mount(EmptyState, { props })
  await nextTick()
  return wrapper.find('[data-tone]').attributes('data-tone')
}

describe('EmptyState', () => {
  it.each([TriangleAlert, CircleAlert, SearchX, ShieldOff, ShieldAlert, Lock])(
    'errores, sin resultados y sin permiso quedan grises',
    async icon => {
      expect(await toneOf({ icon })).toBe('neutral')
    },
  )

  it('lo que de verdad está vacío va en azul', async () => {
    expect(await toneOf({ icon: Receipt })).toBe('brand')
  })

  it('el segundo tono del ícono va solo en lo azul', () => {
    expect(mount(EmptyState, { props: { icon: Receipt } }).find('svg').classes()).toContain('brand-duo')
    expect(mount(EmptyState, { props: { icon: Receipt, tone: 'success' } }).find('svg').classes()).not.toContain('brand-duo')
  })

  it('tone manda sobre el ícono', async () => {
    expect(await toneOf({ icon: Receipt, tone: 'neutral' })).toBe('neutral')
    expect(await toneOf({ icon: TriangleAlert, tone: 'brand' })).toBe('brand')
    expect(await toneOf({ icon: Receipt, tone: 'success' })).toBe('success')
  })

  it('si el ícono cambia, el tono también', async () => {
    const wrapper = mount(EmptyState, { props: { icon: Receipt } })
    await wrapper.setProps({ icon: SearchX })
    await nextTick()
    expect(wrapper.find('[data-tone]').attributes('data-tone')).toBe('neutral')
  })
})
