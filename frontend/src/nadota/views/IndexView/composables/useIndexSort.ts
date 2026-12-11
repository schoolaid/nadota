import { ref, computed, watch, type Ref } from 'vue'
import type { SortState, ColumnConfig } from '@/modules/nadota/types/IndexViewConfig'
import { useUserPreferences } from '@/modules/nadota/composables/utilities/useUserPreferences'

export interface UseIndexSortOptions {
  /** Configuración inicial de ordenamiento */
  initialSort?: { key: string; direction: 'asc' | 'desc' }
  /** Scope para persistir preferencias (ej: 'resources:users') */
  persistScope?: string
}

/**
 * Composable para manejar el ordenamiento en IndexView
 *
 * @param options - Opciones de configuración
 * @returns Estado y métodos para manejar el sort
 *
 * @example
 * ```ts
 * const { sortState, toggleSort, getSortIcon } = useIndexSort({
 *   initialSort: { key: 'name', direction: 'asc' },
 *   persistScope: 'resources:users'
 * })
 * ```
 */
export function useIndexSort(options: UseIndexSortOptions = {}) {
  const { initialSort, persistScope } = options

  // Si hay scope, intentar cargar preferencias guardadas
  const preferences = persistScope ? useUserPreferences(persistScope) : null
  const savedSort = preferences?.sort.value

  // Determinar el sort inicial: preferencia guardada > initialSort > null
  const effectiveInitialSort = savedSort || initialSort

  /**
   * Estado del ordenamiento actual
   */
  const sortState = ref<SortState>({
    key: effectiveInitialSort?.key || null,
    sortKey: effectiveInitialSort?.key || null,
    direction: effectiveInitialSort?.direction || 'asc'
  })

  // Persistir cambios de sort
  if (preferences) {
    watch(sortState, (state) => {
      if (state.sortKey) {
        preferences.setSort(state.sortKey, state.direction)
      } else {
        preferences.clearSort()
      }
    }, { deep: true })
  }

  /**
   * Alternar ordenamiento de columna (3 estados: asc → desc → null)
   */
  function toggleSort(column: ColumnConfig) {
    if (!column.sortable) return

    if (sortState.value.key === column.key) {
      // Mismo campo, ciclar entre estados
      if (sortState.value.direction === 'asc') {
        // asc → desc
        sortState.value.direction = 'desc'
      } else if (sortState.value.direction === 'desc') {
        // desc → null (sin ordenamiento)
        sortState.value.key = null
        sortState.value.sortKey = null
        sortState.value.direction = 'asc' // Reset direction para próxima vez
      }
    } else {
      // Nuevo campo, empezar con asc
      sortState.value.key = column.key
      sortState.value.sortKey = column.sortKey || column.key
      sortState.value.direction = 'asc'
    }
  }

  /**
   * Obtener el ícono de ordenamiento para una columna
   */
  function getSortIcon(column: ColumnConfig) {
    if (!column.sortable) return null

    if (sortState.value.key !== column.key) {
      return 'ArrowUpDown' // Neutral
    }

    return sortState.value.direction === 'asc' ? 'ArrowUp' : 'ArrowDown'
  }

  /**
   * Parámetros de sort para la query
   */
  const sortParams = computed(() => {
    if (!sortState.value.sortKey) {
      return {}
    }

    return {
      sortField: sortState.value.sortKey,
      sortDirection: sortState.value.direction
    }
  })

  return {
    sortState,
    sortParams,
    toggleSort,
    getSortIcon
  }
}
