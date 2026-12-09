import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { twMerge } from 'tailwind-merge'

/**
 * `DialogContent` y `AlertDialogContent` son `fixed` y centrados: sin un tope de alto y overflow
 * propio, un diálogo más alto que el viewport se sale por arriba y por abajo y el footer queda
 * inalcanzable (reka-ui bloquea el scroll del body). El fix vive en la clase base para cubrir los
 * ~190 diálogos de la app; este spec evita que un resync de shadcn-vue lo pierda en silencio.
 */
const baseClassOf = (relativePath: string) => {
  const source = readFileSync(resolve(__dirname, relativePath), 'utf8')
  return source.match(/cn\(\s*'([^']+)'/)?.[1] ?? ''
}

describe.each([
  ['DialogContent', '../DialogContent.vue'],
  ['AlertDialogContent', '../../alert-dialog/AlertDialogContent.vue'],
])('%s base class', (_name, relativePath) => {
  const baseClass = baseClassOf(relativePath)

  it('acota el alto al viewport y permite scroll interno', () => {
    expect(baseClass).toMatch(/\bmax-h-\[calc\(100dvh-2rem\)\]/)
    expect(baseClass).toMatch(/\boverflow-y-auto\b/)
  })

  it('las clases por diálogo siguen pisando a las de la base (cn = tailwind-merge)', () => {
    const merged = twMerge(baseClass, 'max-h-[90vh] overflow-hidden flex flex-col')
    expect(merged).toContain('max-h-[90vh]')
    expect(merged).not.toContain('max-h-[calc(100dvh-2rem)]')
    expect(merged).toContain('overflow-hidden')
    expect(merged).not.toContain('overflow-y-auto')
  })
})
