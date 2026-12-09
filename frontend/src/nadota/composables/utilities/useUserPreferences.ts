/**
 * Copia de nadota de `shared/composables/useUserPreferences` de la app (fase 1: nadota no importa la
 * app). Mismo prefijo y mismo formato de clave (`schoolaid:prefs:<scope>:<type>[:<subKey>]`): lo que
 * los usuarios guardaron antes se sigue leyendo. Si se cambia una, cambiar la otra.
 */
import { ref, watch, computed } from 'vue'

/**
 * Prefijo para todas las claves de preferencias
 */
const STORAGE_PREFIX = 'schoolaid:prefs'

/**
 * Tipos de preferencias soportadas
 */
export type PreferenceType = 'perPage' | 'sort' | 'sectionCollapsed' | 'relationCollapsed' | 'viewMode' | 'custom'

/**
 * Interfaz para preferencias de ordenamiento
 */
export interface SortPreference {
  field: string
  direction: 'asc' | 'desc'
}

/**
 * Obtiene una clave única para el storage
 */
function getStorageKey(scope: string, type: PreferenceType, subKey?: string): string {
  const parts = [STORAGE_PREFIX, scope, type]
  if (subKey) parts.push(subKey)
  return parts.join(':')
}

/**
 * Lee un valor del localStorage
 */
function readFromStorage<T>(key: string, defaultValue: T): T {
  try {
    const stored = localStorage.getItem(key)
    if (stored === null) return defaultValue
    return JSON.parse(stored) as T
  } catch {
    return defaultValue
  }
}

/**
 * Escribe un valor al localStorage
 */
function writeToStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (error) {
    console.warn('[useUserPreferences] Error writing to localStorage:', error)
  }
}

/**
 * Elimina un valor del localStorage
 */
function removeFromStorage(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch (error) {
    console.warn('[useUserPreferences] Error removing from localStorage:', error)
  }
}

/**
 * Composable para manejar preferencias de usuario persistentes
 *
 * @param scope - Identificador del contexto (ej: 'resources:users', 'students:show')
 *
 * @example
 * ```ts
 * // En IndexView
 * const { perPage, setPerPage, sort, setSort } = useUserPreferences('resources:users')
 *
 * // En ShowView
 * const { isSectionCollapsed, toggleSection } = useUserPreferences('resources:users:show')
 * ```
 */
export function useUserPreferences(scope: string) {
  // ============================================
  // Per Page
  // ============================================

  const perPageKey = getStorageKey(scope, 'perPage')
  const perPage = ref<number>(readFromStorage(perPageKey, 15))

  function setPerPage(value: number): void {
    perPage.value = value
    writeToStorage(perPageKey, value)
  }

  // ============================================
  // Sort
  // ============================================

  const sortKey = getStorageKey(scope, 'sort')
  const sort = ref<SortPreference | null>(readFromStorage(sortKey, null))

  function setSort(field: string, direction: 'asc' | 'desc'): void {
    sort.value = { field, direction }
    writeToStorage(sortKey, sort.value)
  }

  function clearSort(): void {
    sort.value = null
    removeFromStorage(sortKey)
  }

  // ============================================
  // Section Collapsed State
  // ============================================

  function getSectionCollapsedKey(sectionId: string): string {
    return getStorageKey(scope, 'sectionCollapsed', sectionId)
  }

  function isSectionCollapsed(sectionId: string, defaultValue = false): boolean {
    return readFromStorage(getSectionCollapsedKey(sectionId), defaultValue)
  }

  function setSectionCollapsed(sectionId: string, collapsed: boolean): void {
    writeToStorage(getSectionCollapsedKey(sectionId), collapsed)
  }

  function toggleSection(sectionId: string, currentState: boolean): boolean {
    const newState = !currentState
    setSectionCollapsed(sectionId, newState)
    return newState
  }

  // ============================================
  // Relation Collapsed State
  // ============================================

  function getRelationCollapsedKey(relationKey: string): string {
    return getStorageKey(scope, 'relationCollapsed', relationKey)
  }

  function isRelationCollapsed(relationKey: string, defaultValue = false): boolean {
    return readFromStorage(getRelationCollapsedKey(relationKey), defaultValue)
  }

  function setRelationCollapsed(relationKey: string, collapsed: boolean): void {
    writeToStorage(getRelationCollapsedKey(relationKey), collapsed)
  }

  function toggleRelation(relationKey: string, currentState: boolean): boolean {
    const newState = !currentState
    setRelationCollapsed(relationKey, newState)
    return newState
  }

  // ============================================
  // View Mode (list, grid, etc)
  // ============================================

  const viewModeKey = getStorageKey(scope, 'viewMode')
  const viewMode = ref<string>(readFromStorage(viewModeKey, 'list'))

  function setViewMode(mode: string): void {
    viewMode.value = mode
    writeToStorage(viewModeKey, mode)
  }

  // ============================================
  // Custom Preferences
  // ============================================

  function getCustom<T>(key: string, defaultValue: T): T {
    return readFromStorage(getStorageKey(scope, 'custom', key), defaultValue)
  }

  function setCustom<T>(key: string, value: T): void {
    writeToStorage(getStorageKey(scope, 'custom', key), value)
  }

  function removeCustom(key: string): void {
    removeFromStorage(getStorageKey(scope, 'custom', key))
  }

  // ============================================
  // Clear All Preferences for Scope
  // ============================================

  function clearAll(): void {
    const prefix = `${STORAGE_PREFIX}:${scope}`
    const keysToRemove: string[] = []

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(prefix)) {
        keysToRemove.push(key)
      }
    }

    keysToRemove.forEach(key => localStorage.removeItem(key))

    // Reset refs
    perPage.value = 15
    sort.value = null
    viewMode.value = 'list'
  }

  return {
    // Per Page
    perPage: computed(() => perPage.value),
    setPerPage,

    // Sort
    sort: computed(() => sort.value),
    setSort,
    clearSort,

    // Sections
    isSectionCollapsed,
    setSectionCollapsed,
    toggleSection,

    // Relations
    isRelationCollapsed,
    setRelationCollapsed,
    toggleRelation,

    // View Mode
    viewMode: computed(() => viewMode.value),
    setViewMode,

    // Custom
    getCustom,
    setCustom,
    removeCustom,

    // Utils
    clearAll
  }
}

/**
 * Composable reactivo para un valor de preferencia específico
 * Útil cuando solo necesitas un valor y quieres que sea reactivo
 *
 * @example
 * ```ts
 * const isCollapsed = usePreferenceRef('resources:users:show', 'sectionCollapsed', 'basic-info', false)
 * // isCollapsed es un ref que se sincroniza con localStorage
 * ```
 */
export function usePreferenceRef<T>(
  scope: string,
  type: PreferenceType,
  subKey: string,
  defaultValue: T
) {
  const key = getStorageKey(scope, type, subKey)
  const value = ref<T>(readFromStorage(key, defaultValue))

  watch(value, (newValue) => {
    writeToStorage(key, newValue)
  }, { deep: true })

  return value
}
