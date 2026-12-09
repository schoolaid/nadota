/**
 * La frontera de nadota (fase 1): nadota y resources no importan la app. Todo lo que necesitan entra
 * por `createNadota` (src/plugins/nadota.ts). Solo pueden importar paquetes npm, entre ellos, y
 * desde `nadota/ui/**` los componentes de UI de la app (el único punto de cambio de la UI).
 *
 * También la vigila la regla `nadota/boundary` de ESLint; este test además ve los imports relativos
 * que se escapan (`../../shared/...`) y corre con `pnpm test`.
 */
import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const SRC = path.resolve(__dirname, '../../..')
const MODULES = path.join(SRC, 'modules')
const OWN = [path.join(MODULES, 'nadota') + path.sep, path.join(MODULES, 'resources') + path.sep]
const UI_DIR = path.join(MODULES, 'nadota', 'ui') + path.sep
const APP_UI = path.join(MODULES, 'shared', 'components', 'ui') + path.sep

/** Carpetas que todavía esperan su pasada. Vacía desde la fase 1, tarea 11 (los fields). */
const PENDING_DIRS: string[] = []

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full, out)
    else if (/\.(ts|vue)$/.test(entry.name)) out.push(full)
  }
  return out
}

const rel = (file: string) => path.relative(path.dirname(SRC), file).split(path.sep).join('/')

const files = [...walk(path.join(MODULES, 'nadota')), ...walk(path.join(MODULES, 'resources'))]
  .filter((file) => !PENDING_DIRS.some((dir) => rel(file).startsWith(dir)))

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

/** A dónde apunta un especificador; `null` si es un paquete npm o un builtin de node. */
function target(file: string, specifier: string): string | null {
  const clean = specifier.split('?')[0]
  if (clean.startsWith('@/')) return path.join(SRC, clean.slice(2))
  if (clean === '@components' || clean.startsWith('@components/')) {
    return path.join(MODULES, 'shared', 'components', clean.slice('@components'.length))
  }
  if (clean.startsWith('.')) return path.resolve(path.dirname(file), clean)
  return null
}

function allowed(file: string, to: string): boolean {
  // `+ sep`: el barrel (`@/modules/nadota`) apunta a la carpeta misma.
  const dir = to + path.sep
  if (OWN.some((own) => dir.startsWith(own))) return true
  return file.startsWith(UI_DIR) && dir.startsWith(APP_UI)
}

describe('la frontera de nadota', () => {
  it('nadota y resources no importan la app (salvo nadota/ui → UI de la app)', () => {
    const violations: string[] = []
    for (const file of files) {
      const src = code(file)
      for (const match of src.matchAll(SPECIFIER)) {
        const to = target(file, match[2])
        if (to && !allowed(file, to)) violations.push(`${rel(file)} → ${match[2]}`)
      }
    }
    expect(violations).toEqual([])
  })

  it('no hay import.meta.glob que busque en la app (esos globs viven en src/plugins/nadota.components.ts)', () => {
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
