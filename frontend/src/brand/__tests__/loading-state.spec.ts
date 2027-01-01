// @vitest-environment jsdom
import { mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoadingState from '../LoadingState.vue'
import { isOpening, leaveOpening } from '../opening'

const delayOf = (wrapper: VueWrapper) =>
  (wrapper.element as HTMLElement).style.getPropertyValue('--brand-wait')

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('la espera de una pantalla', () => {
  it('dice qué se abre y espera 300 ms antes de aparecer', () => {
    const wrapper = mount(LoadingState, { props: { text: 'Abriendo la orden…' } })
    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.text()).toBe('Abriendo la orden…')
    expect(wrapper.find('.brand-loading__square svg').exists()).toBe(true)
    expect(delayOf(wrapper)).toBe('300ms')
  })

  it('sin base para una ventana que ya es blanca', () => {
    const wrapper = mount(LoadingState, {
      props: { text: 'Confirmando…', square: false, delay: 0 },
    })
    expect(wrapper.find('.brand-loading__square').exists()).toBe(false)
    expect(wrapper.find('svg').exists()).toBe(true)
    expect(delayOf(wrapper)).toBe('0ms')
  })

  it('si la app se está abriendo, aparece de una vez', () => {
    document.body.innerHTML = '<div id="brand-opening"></div>'
    expect(isOpening()).toBe(true)
    expect(delayOf(mount(LoadingState, { props: { text: 'Abriendo…' } }))).toBe('0ms')
  })
})

describe('la salida de la apertura', () => {
  it('leaveOpening funde la capa, la quita y se puede repetir', () => {
    vi.useFakeTimers()
    document.body.innerHTML = '<div id="brand-opening"></div>'
    leaveOpening()
    leaveOpening()
    expect(document.getElementById('brand-opening')?.dataset.leaving).toBe('')
    vi.advanceTimersByTime(220)
    expect(isOpening()).toBe(false)
    expect(() => leaveOpening()).not.toThrow()
  })
})
