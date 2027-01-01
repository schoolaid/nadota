/**
 * La frontera del paquete: nadota, resources y brand no importan ninguna app. Todo lo que necesitan entra
 * por `createNadota(config)`; la UI son las copias propias de `nadota/ui/components` (ya no hay
 * excepción para `nadota/ui`). Solo pueden importar paquetes npm declarados en `package.json` y a
 * sí mismos (`@/modules/nadota/...`, `@/modules/resources/...` o rutas relativas dentro de `src/`).
 *
 * También la vigila la regla `nadota/boundary` de ESLint (`pnpm lint`); este test además ve los
 * imports relativos que se escapan (`../../../shared/...`) y corre con `pnpm test`.
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { builtinModules } from 'node:module'

const ROOT = path.resolve(__dirname, '../../..')
const SRC = path.join(ROOT, 'src')
const OWN = ['nadota', 'resources', 'brand'].map((dir) => path.join(SRC, dir) + path.sep)

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
  dependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  devDependencies?: Record<string, string>
}
const DECLARED = new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})])
const DEV_ONLY = new Set(Object.keys(pkg.devDependencies ?? {}))

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(ts|mts|mjs|vue)$/.test(entry.name)) out.push(full)
  }
  return out
}

const rel = (file: string) => path.relative(ROOT, file).split(path.sep).join('/')

const files = OWN.flatMap((dir) => walk(dir))

/** Las pruebas pueden usar las devDependencies (vitest, @vue/test-utils) y los builtins de node. */
const isTest = (file: string) => /[\\/]__tests__[\\/]|\.spec\.ts$/.test(file)

/** El plugin de Vite corre en Node, dentro del `vite.config` del panel: puede usar sus builtins. */
const runsInNode = (file: string) => rel(file) === 'src/brand/vite.mjs'

/**
 * El código a revisar: en un `.vue`, solo sus bloques `<script>`; y sin comentarios (el JSDoc de
 * algunos archivos cita imports de la app como ejemplo). Respeta los strings: un glob con dos
 * asteriscos dentro de un string no es un comentario.
 */
function code(file: string): string {
  const src = fs.readFileSync(file, 'utf8')
  const scripts = file.endsWith('.vue')
    ? [...src.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n')
    : src
  let out = ''
  let quote: string | null = null
  for (let i = 0; i < scripts.length; i++) {
    const c = scripts[i]
    const next = scripts[i + 1]
    if (quote) {
      out += c
      if (c === '\\') out += scripts[++i] ?? ''
      else if (c === quote) quote = null
    } else if (c === '"' || c === "'" || c === '`') {
      quote = c
      out += c
    } else if (c === '/' && next === '*') {
      const end = scripts.indexOf('*/', i + 2)
      i = end < 0 ? scripts.length : end + 1
    } else if (c === '/' && next === '/') {
      const end = scripts.indexOf('\n', i)
      i = end < 0 ? scripts.length : end - 1
    } else {
      out += c
    }
  }
  return out
}

// La cláusula de un import no lleva comillas ni `;`: así un import desnudo no se pega al siguiente.
const SPECIFIER = /(?:\bimport\s+(?:type\s+)?[^'";]*?\s+from\s+|\bimport\s*\(\s*|\bimport\s+|\bexport\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s+from\s+)(['"])([^'"]+)\1/g

/**
 * A dónde apunta un especificador del paquete; `null` si es un paquete npm o un builtin de node.
 * `@/modules/nadota|resources` son el propio paquete; cualquier otro `@/…` (o `@components`, `~/`)
 * sería la app anfitriona.
 */
function target(file: string, specifier: string): string | null {
  const clean = specifier.split('?')[0] ?? ''
  if (clean === '@/modules/nadota' || clean.startsWith('@/modules/nadota/')) {
    return path.join(SRC, 'nadota', clean.slice('@/modules/nadota'.length))
  }
  if (clean === '@/modules/resources' || clean.startsWith('@/modules/resources/')) {
    return path.join(SRC, 'resources', clean.slice('@/modules/resources'.length))
  }
  if (clean.startsWith('@/') || clean === '@components' || clean.startsWith('@components/') || clean.startsWith('~/')) {
    return path.join(ROOT, '..', '<app>', clean)
  }
  if (clean.startsWith('.')) return path.resolve(path.dirname(file), clean)
  return null
}

function allowed(to: string): boolean {
  // `+ sep`: el barrel (`@/modules/nadota`) apunta a la carpeta misma.
  const dir = to + path.sep
  return OWN.some((own) => dir.startsWith(own))
}

/** El nombre del paquete npm de un especificador (`@tiptap/vue-3/x` → `@tiptap/vue-3`). */
function packageName(specifier: string): string {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier)
}

const isBuiltin = (name: string) => name.startsWith('node:') || builtinModules.includes(name)

describe('la frontera de nadota', () => {
  it('nadota, resources y brand no importan la app (tampoco nadota/ui)', () => {
    const violations: string[] = []
    for (const file of files) {
      const src = code(file)
      for (const match of src.matchAll(SPECIFIER)) {
        const to = target(file, match[2] ?? '')
        if (to && !allowed(to)) violations.push(`${rel(file)} → ${match[2]}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('cada paquete npm que importa el código está en dependencies o peerDependencies', () => {
    const violations: string[] = []
    for (const file of files) {
      const src = code(file)
      for (const match of src.matchAll(SPECIFIER)) {
        const specifier = match[2] ?? ''
        if (target(file, specifier) !== null) continue
        const name = packageName(specifier)
        if (DECLARED.has(name)) continue
        if (isTest(file) && (DEV_ONLY.has(name) || isBuiltin(name))) continue
        if (runsInNode(file) && isBuiltin(name)) continue
        violations.push(`${rel(file)} → ${specifier}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('no hay import.meta.glob que busque en la app (esos globs viven en la app: createNadota({ components }))', () => {
    const violations: string[] = []
    for (const file of files) {
      const src = code(file)
      for (const call of src.matchAll(/import\.meta\.glob(?:<[^>]*>)?\(([^)]*)\)/g)) {
        for (const pattern of call[1].matchAll(/(['"`])([^'"`]+)\1/g)) {
          if (/^!?(\/src\/|@\/)/.test(pattern[2])) violations.push(`${rel(file)} → ${pattern[2]}`)
        }
      }
    }
    expect(violations).toEqual([])
  })
})
