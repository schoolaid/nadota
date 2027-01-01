// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { Download, RefreshCw, Send, Trash2, Truck } from 'lucide-vue-next'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import * as icons from '../icons'
import { moveIcon } from '../motion'

const {
  DuoBagIn, DuoBookOpen, DuoBookOpenCheck, DuoBuilding2, DuoBus, DuoCalendarClock, DuoCalendarDays,
  DuoChartLine, DuoFileText, DuoGift, DuoGraduationCap, DuoLayoutDashboard, DuoLifeBuoy,
  DuoMessageCircle, DuoSettings, DuoShieldCheck, DuoStore, DuoTag, DuoUsers, DuoWallet,
} = icons

const ALL_ICONS = [
  ...Object.entries(icons).filter(([name]) => name.startsWith('Duo')).map(([, icon]) => icon as Component),
  Download, RefreshCw, Send, Trash2,
]

const animate = vi.fn()
const svgOf = (icon: Component) => mount(icon).element as unknown as SVGElement
const durations = (icon: Component, hop = false) => {
  moveIcon(svgOf(icon), { hop })
  return [...new Set(animate.mock.calls.map(([, timing]) => timing.duration))]
}

describe('moveIcon', () => {
  beforeEach(() => {
    animate.mockReset().mockImplementation(() => ({ cancel: vi.fn(), finished: Promise.resolve() }))
    Element.prototype.animate = animate
  })
  afterEach(() => vi.unstubAllGlobals())

  it.each<[string, Component, number[]]>([
    ['layout-dashboard', DuoLayoutDashboard, [420]], ['users', DuoUsers, [480]],
    ['bag-in', DuoBagIn, [560, 320]], ['tag', DuoTag, [900]],
    ['calendar-clock', DuoCalendarClock, [900]], ['book-open', DuoBookOpen, [560]],
    ['chart-line', DuoChartLine, [700]], ['settings', DuoSettings, [850]],
    ['building-2', DuoBuilding2, [260]], ['store', DuoStore, [480]],
    ['life-buoy', DuoLifeBuoy, [850]], ['gift', DuoGift, [420]],
    ['book-open-check', DuoBookOpenCheck, [340]], ['graduation-cap', DuoGraduationCap, [950]],
    ['bus', DuoBus, [720]], ['shield-check', DuoShieldCheck, [420, 340]],
    ['calendar-days', DuoCalendarDays, [260]], ['file-text', DuoFileText, [260]],
    ['message-circle', DuoMessageCircle, [420]], ['download', Download, [520]],
    ['trash-2', Trash2, [800]], ['refresh-cw', RefreshCw, [800]],
  ])('%s se mueve con los tiempos aprobados', (_, icon, expected) => {
    expect(durations(icon)).toEqual(expect.arrayContaining(expected))
  })

  it.each<[string, Component]>([['wallet', DuoWallet], ['send', Send]])('%s también se mueve', (_, icon) => {
    expect(durations(icon)).not.toHaveLength(0)
  })

  it('solo anima transform, opacity y trazos', () => {
    ALL_ICONS.forEach(icon => durations(icon))
    const props = new Set(animate.mock.calls.flatMap(([frames]) => [frames].flat().flatMap(Object.keys)))
    const allowed = ['transform', 'opacity', 'strokeDashoffset', 'strokeDasharray', 'offset', 'easing']
    expect(ALL_ICONS).toHaveLength(24)
    expect([...props].filter(prop => !allowed.includes(prop))).toEqual([])
  })

  it('un ícono que no conoce se queda quieto, o salta si se lo piden', () => {
    expect(durations(Truck)).toEqual([])
    expect(durations(Truck, true)).toEqual([420])
  })

  it('si a un ícono de lucide le falta una pieza, no se mueve a medias', () => {
    const svg = svgOf(Trash2)
    svg.querySelector('path[d="M3 6h18"]')!.remove()
    expect(moveIcon(svg)).toEqual([])
    expect(animate).not.toHaveBeenCalled()
  })

  it('lo que se sale del cuadro al moverse no se corta', () => {
    const svg = svgOf(Download)
    moveIcon(svg)
    expect(svg.style.overflow).toBe('visible')
  })

  it('repetir el movimiento corta el anterior', () => {
    const svg = svgOf(DuoTag)
    const [first] = moveIcon(svg)
    moveIcon(svg)
    expect(first?.cancel).toHaveBeenCalledOnce()
  })

  it('con menos movimiento no se mueve nada', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    expect(durations(DuoTag, true)).toEqual([])
  })
})
