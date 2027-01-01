// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { build, type Rollup } from 'vite'
import { brandOpening, type BrandOpeningOptions } from '../vite.mjs'

const FONTS = 'https://fonts.googleapis.com/css2?family=Poppins&display=swap'
const BODY = '<body><div id="app"></div><script type="module" src="/main.js"></script></body>'
const roots: string[] = []

/** Compila de verdad una página mínima: lo que importa es dónde deja Vite cada etiqueta. */
async function buildHtml(options?: BrandOpeningOptions, body = BODY) {
  const root = mkdtempSync(join(tmpdir(), 'brand-opening-'))
  roots.push(root)
  writeFileSync(join(root, 'style.css'), 'body { margin: 0 }')
  writeFileSync(join(root, 'main.js'), "import './style.css'")
  writeFileSync(
    join(root, 'index.html'),
    `<!doctype html><html><head><link href="${FONTS}" rel="stylesheet"></head>${body}</html>`,
  )
  const result = (await build({
    root,
    configFile: false,
    logLevel: 'silent',
    plugins: [brandOpening(options)],
    build: { write: false },
  })) as Rollup.RollupOutput
  const page = result.output.find((file) => file.fileName === 'index.html')
  return String((page as Rollup.OutputAsset).source)
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('la carita al abrir la app', () => {
  it('la capa va antes de las dos hojas de estilo, y las hojas antes de la app', async () => {
    const html = await buildHtml()
    const layer = html.indexOf('id="brand-opening"')
    const sheets = [...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*>/g)].map((match) => match.index)
    expect(layer).toBeGreaterThan(-1)
    expect(sheets).toHaveLength(2)
    expect(sheets.every((at) => at > layer && at < html.indexOf('id="app"'))).toBe(true)
  })

  it('pesa poco y no pide nada a la red', async () => {
    const html = await buildHtml()
    const layer = html.slice(
      html.indexOf('<!--brand-opening-->'),
      html.indexOf('<!--/brand-opening-->'),
    )
    expect(Buffer.byteLength(layer)).toBeLessThan(4096)
    expect(layer).not.toMatch(/https?:\/\/(?!www\.w3\.org)|url\((?!#)/)
    expect(layer).toContain('Está tardando más de lo normal')
    expect(layer).toContain('Recargar')
  })

  it('lee el tema guardado, o queda siempre claro', async () => {
    expect(await buildHtml({ theme: 'stored' })).toContain('vueuse-color-scheme')
    expect(await buildHtml({ theme: 'light' })).not.toContain('vueuse-color-scheme')
  })

  it('sin <div id="app"> avisa al compilar en vez de callar', async () => {
    await expect(buildHtml({}, '<body></body>')).rejects.toThrow(/brand-opening.*id="app"/)
  })
})
