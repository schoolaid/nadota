import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const css = readFileSync(fileURLToPath(new URL('../brand.css', import.meta.url)), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

/** Bloques `cabecera { cuerpo }` del primer nivel, con lo de adentro entero. */
function blocks(source: string): { head: string; body: string }[] {
  const found: { head: string; body: string }[] = []
  let depth = 0
  let start = 0
  let open = 0
  for (let at = 0; at < source.length; at++) {
    if (source[at] === '{' && depth++ === 0) open = at
    if (source[at] === '}' && --depth === 0) {
      found.push({ head: source.slice(start, open).trim(), body: source.slice(open + 1, at) })
      start = at + 1
    }
  }
  return found
}

const keyframes = (source: string) =>
  blocks(source)
    .filter(block => block.head.startsWith('@keyframes'))
    .flatMap(block => blocks(block.body))
    .map(frame => frame.body)

/** Las reglas que animan algo, también las de adentro de un @media. */
const animated = (source: string): string[] =>
  blocks(source).flatMap(({ head, body }) => {
    if (head.startsWith('@keyframes')) return []
    if (head.startsWith('@')) return animated(body)
    return /(^|[\s;])animation\s*:/.test(body) ? head.split(',').map(selector => selector.trim()) : []
  })

describe('brand.css', () => {
  it('solo anima transform, opacity y trazos', () => {
    const inFrames = keyframes(css).flatMap(block => [...block.matchAll(/([a-z-]+)\s*:/g)].map(match => match[1]))
    // la curva de un cuadro no es algo que se anime: dice cómo se llega al siguiente
    const allowed = ['transform', 'opacity', 'stroke-dashoffset', 'stroke-dasharray', 'animation-timing-function']
    expect(inFrames.length).toBeGreaterThan(0)
    expect(inFrames.filter(prop => !allowed.includes(prop!))).toEqual([])
  })

  it('no fija colores ni depende de Tailwind', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|@layer|@apply|!important/i)
  })

  it('con menos movimiento se apaga todo menos la sonrisa', () => {
    const reduced = css.slice(css.indexOf('prefers-reduced-motion: reduce'))
    for (const name of ['data-sonner-toast', 'brand-draw', 'brand-seek']) expect(reduced).toContain(name)
    expect(reduced).not.toContain('loader-circle')
  })

  it('apaga cada regla que anima, con el mismo selector', () => {
    const split = css.indexOf('@media (prefers-reduced-motion: reduce)')
    const off = animated(css.slice(split))
    const on = animated(css.slice(0, split)).filter(selector => !selector.includes('loader-circle'))
    expect(on.length).toBeGreaterThan(0)
    expect([...new Set(on)].filter(selector => !off.includes(selector))).toEqual([])
  })

  it('en un mensaje nunca anima el svg: el de una promesa nace invisible y lo enseña la animación de Sonner', () => {
    const onTheIcon = animated(css).filter(selector => /data-sonner-toast.*svg[^\s>]*$/.test(selector))
    expect(onTheIcon).toEqual([])
  })

  it('cada trazo alcanza para dibujar la línea entera', () => {
    // lo que mide cada línea en el navegador (getTotalLength)
    const lengths: Record<string, number> = {
      'svg.lucide-check > path': 22.63,
      'svg.lucide-circle-check > path': 8.49,
      'svg.lucide-circle-check > circle': 62.84,
      'svg.lucide-circle-check-big > path': 18.39,
      'svg.lucide-circle-check-big > path:first-child': 54.38,
    }
    const strokes = Object.fromEntries(
      blocks(css).flatMap(({ head, body }) => {
        const stroke = /--brand-stroke:\s*(\d+)px/.exec(body)
        return stroke ? [[head, Number(stroke[1])]] : []
      }),
    )
    expect(Object.keys(strokes).sort()).toEqual(Object.keys(lengths).sort())
    for (const [line, length] of Object.entries(lengths)) expect(strokes[line], line).toBeGreaterThanOrEqual(length)
  })
})
