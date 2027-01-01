// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { describe, expect, it } from 'vitest'
import {
  drawnIcon,
  DuoBagIn,
  DuoBookOpen,
  DuoBookOpenCheck,
  DuoBuilding2,
  DuoBus,
  DuoCalendarClock,
  DuoCalendarDays,
  DuoChartLine,
  DuoFileText,
  DuoGift,
  DuoGraduationCap,
  DuoLayoutDashboard,
  DuoLifeBuoy,
  DuoMessageCircle,
  DuoSettings,
  DuoShieldCheck,
  DuoStore,
  DuoTag,
  DuoUsers,
  DuoWallet,
} from '../icons'

/** Qué piezas llevan el segundo tono, por su posición en el dibujo. */
const TONED: [string, Component, number[]][] = [
  ['layout-dashboard', DuoLayoutDashboard, [0, 1, 2, 3]],
  ['users', DuoUsers, [0, 3]],
  ['bag-in', DuoBagIn, [2]],
  ['tag', DuoTag, [0]],
  ['calendar-clock', DuoCalendarClock, [5]],
  ['book-open', DuoBookOpen, [1]],
  ['settings', DuoSettings, [0]],
  ['building-2', DuoBuilding2, [4]],
  ['store', DuoStore, [1]],
  ['gift', DuoGift, [1]],
  ['book-open-check', DuoBookOpenCheck, [2]],
  ['graduation-cap', DuoGraduationCap, [0]],
  ['bus', DuoBus, [3]],
  ['shield-check', DuoShieldCheck, [0]],
  ['calendar-days', DuoCalendarDays, [2]],
  ['file-text', DuoFileText, [0]],
  ['message-circle', DuoMessageCircle, [0]],
]

const toned = (svg: Element) =>
  [...svg.children].flatMap((piece, at) =>
    (piece as SVGElement).style.fill === 'var(--primary)' ? [at] : [],
  )

describe('los íconos de área en dos tonos', () => {
  it.each(TONED)('%s rellena sus piezas', (name, icon, pieces) => {
    const svg = mount(icon).element
    expect(svg.classList.contains(`lucide-${name}`)).toBe(true)
    expect(svg.classList.contains('brand-drawn')).toBe(true)
    expect(toned(svg)).toEqual(pieces)
  })

  it.each([
    ['wallet', DuoWallet],
    ['chart-line', DuoChartLine],
    ['life-buoy', DuoLifeBuoy],
  ])('%s no tiene una figura cerrada: lleva una pieza solo de relleno', (_name, icon) => {
    const piece = mount(icon).element.querySelector<SVGElement>('[stroke="none"]')
    expect(piece?.style.fillOpacity).toBe('0.2')
  })

  it('reciben el tamaño, el trazo y la clase como los de lucide', () => {
    const svg = mount(DuoUsers, { props: { size: 20, strokeWidth: 1.5, class: 'shrink-0' } }).element
    expect(svg.getAttribute('width')).toBe('20')
    expect(svg.getAttribute('stroke-width')).toBe('1.5')
    expect(svg.classList.contains('shrink-0')).toBe(true)
    expect(svg.classList.contains('brand-drawn')).toBe(true)
  })

  it('drawnIcon busca por el nombre que manda el API', () => {
    expect(drawnIcon('Users')).toBe(DuoUsers)
    expect(drawnIcon('ShoppingBag')).toBe(DuoBagIn)
    expect(drawnIcon('Truck')).toBeNull()
    expect(drawnIcon(null)).toBeNull()
  })
})
