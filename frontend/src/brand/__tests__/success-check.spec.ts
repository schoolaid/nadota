// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import SuccessCheck from '../SuccessCheck.vue'

const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(resolve(here, '../success-check.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const ms = (text: string) => [...text.matchAll(/(\d+)ms/g)].map(match => Number(match[1]))

describe('SuccessCheck', () => {
  it('trae las cuatro figuras con los colores de la landing', () => {
    const html = mount(SuccessCheck).html()
    for (const color of ['var(--brand-coral, #F66750)', 'var(--brand-yellow, #F3BE18)', 'var(--brand-blue, #537FF7)', '#7F4FF0']) {
      expect(html).toContain(color)
    }
    expect(mount(SuccessCheck).findAll('[data-shape]')).toHaveLength(4)
  })

  it('es un adorno: el título de la ventana ya lo dice', () => {
    expect(mount(SuccessCheck).attributes('aria-hidden')).toBe('true')
  })

  it('termina en menos de un segundo', () => {
    const rules = [...css.matchAll(/\banimation:([^;]+);/g)].map(match => match[1]!)
    const shapes = ms(rules.find(rule => rule.includes('brand-success-pop'))!)[0]!
    const delays = [...css.matchAll(/animation-delay:([^;]+);/g)].flatMap(match => ms(match[1]!))
    expect(delays).toHaveLength(4)
    const ends = rules.map(rule => ms(rule).reduce((total, part) => total + part, 0))
    expect(Math.max(...ends, shapes + Math.max(...delays))).toBeLessThan(1000)
  })

  it('con menos movimiento sale ya dibujado', () => {
    const still = css.slice(0, css.indexOf('@media (prefers-reduced-motion: no-preference)'))
    expect(still).toContain('.brand-success')
    expect(still).not.toMatch(/animation|@keyframes|opacity: 0;|stroke-dashoffset/)
  })
})
