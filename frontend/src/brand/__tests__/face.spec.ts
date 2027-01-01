// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { faceSvg } from '../face.mjs'
import SaidFace from '../SaidFace.vue'

describe('la carita de SchoolAid', () => {
  it('faceSvg usa el tamaño y el id de máscara que recibe', () => {
    const svg = faceSvg({ id: 'm1', size: 104 })
    expect(svg).toContain('viewBox="352 499 1204 968"')
    expect(svg).toContain('width="104"')
    expect(svg).toContain('id="m1"')
    expect(svg).toContain('url(#m1)')
  })

  it('dos caritas en la misma página no comparten máscara', () => {
    const wrapper = mount({ render: () => h('div', [h(SaidFace), h(SaidFace)]) })
    const ids = wrapper.findAll('mask').map((mask) => mask.attributes('id'))
    expect(ids.length).toBeGreaterThanOrEqual(2)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('es un adorno, y quieta no lleva el bucle', () => {
    const still = mount(SaidFace, { props: { moving: false } })
    expect(still.find('svg').attributes('aria-hidden')).toBe('true')
    expect(still.find('[data-moving]').exists()).toBe(false)
    expect(mount(SaidFace).find('[data-moving]').exists()).toBe(true)
  })
})
