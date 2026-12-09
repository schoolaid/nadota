import { beforeEach, describe, expect, it, vi } from 'vitest'
import { usePreferenceRef, useUserPreferences } from '../useUserPreferences'

/** localStorage en memoria (los tests corren en node). */
class MemoryStorage {
  private items = new Map<string, string>()
  get length() { return this.items.size }
  key(index: number) { return [...this.items.keys()][index] ?? null }
  getItem(key: string) { return this.items.get(key) ?? null }
  setItem(key: string, value: string) { this.items.set(key, String(value)) }
  removeItem(key: string) { this.items.delete(key) }
  clear() { this.items.clear() }
}

let storage: MemoryStorage

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
})

// Las claves son las de la copia de la app (`shared/composables/useUserPreferences`): lo que un
// usuario guardó antes de la fase 1 se tiene que seguir leyendo.
describe('useUserPreferences guarda con las mismas claves de siempre', () => {
  it('perPage', () => {
    useUserPreferences('resources:discount').setPerPage(50)
    expect(storage.getItem('schoolaid:prefs:resources:discount:perPage')).toBe('50')
  })

  it('lee el perPage que el usuario eligió antes', () => {
    storage.setItem('schoolaid:prefs:resources:discount:perPage', '25')
    expect(useUserPreferences('resources:discount').perPage.value).toBe(25)
  })

  it('sección plegada y orden', () => {
    const prefs = useUserPreferences('resources:discount')
    prefs.setSectionCollapsed('basic', true)
    prefs.setSort('name', 'desc')
    expect(storage.getItem('schoolaid:prefs:resources:discount:sectionCollapsed:basic')).toBe('true')
    expect(storage.getItem('schoolaid:prefs:resources:discount:sort')).toBe('{"field":"name","direction":"desc"}')
  })

  it('usePreferenceRef lee la misma clave', () => {
    storage.setItem('schoolaid:prefs:resources:discount:show:relationCollapsed:items', 'true')
    expect(usePreferenceRef('resources:discount:show', 'relationCollapsed', 'items', false).value).toBe(true)
  })
})
