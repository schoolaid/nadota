import { ref, computed, watch } from 'vue'
import type { Ref } from 'vue'

/**
 * Composable para manejar selección múltiple en IndexView
 *
 * @param items - Ref de items de la tabla
 * @param enabled - Si la selección está habilitada
 * @returns Estado y métodos para manejar selección
 *
 * @example
 * ```ts
 * const {
 *   selectedIds,
 *   isSelected,
 *   toggleSelection,
 *   toggleAll,
 *   clearSelection
 * } = useIndexSelection(items, true)
 * ```
 */
export function useIndexSelection<T extends { id: string | number }>(
  items: Ref<T[]>,
  enabled: Ref<boolean> = ref(false)
) {
  /**
   * IDs de items seleccionados
   */
  const selectedIds = ref<Set<string | number>>(new Set())

  /**
   * Items seleccionados (computed)
   */
  const selectedItems = computed(() => {
    return items.value.filter(item => selectedIds.value.has(item.id))
  })

  /**
   * Si todos los items están seleccionados
   */
  const allSelected = computed(() => {
    if (items.value.length === 0) return false
    return items.value.every(item => selectedIds.value.has(item.id))
  })

  /**
   * Si algunos (pero no todos) items están seleccionados
   */
  const someSelected = computed(() => {
    return selectedIds.value.size > 0 && !allSelected.value
  })

  /**
   * Cantidad de items seleccionados
   */
  const selectedCount = computed(() => selectedIds.value.size)

  /**
   * Verificar si un item está seleccionado
   */
  function isSelected(itemId: string | number): boolean {
    return selectedIds.value.has(itemId)
  }

  /**
   * Alternar selección de un item
   */
  function toggleSelection(itemId: string | number) {
    if (!enabled.value) return

    if (selectedIds.value.has(itemId)) {
      selectedIds.value.delete(itemId)
    } else {
      selectedIds.value.add(itemId)
    }

    // Forzar reactividad
    selectedIds.value = new Set(selectedIds.value)
  }

  /**
   * Seleccionar/deseleccionar todos los items
   */
  function toggleAll() {
    if (!enabled.value) return

    if (allSelected.value) {
      // Deseleccionar todos
      selectedIds.value.clear()
    } else {
      // Seleccionar todos
      items.value.forEach(item => {
        selectedIds.value.add(item.id)
      })
    }

    // Forzar reactividad
    selectedIds.value = new Set(selectedIds.value)
  }

  /**
   * Limpiar selección
   */
  function clearSelection() {
    selectedIds.value.clear()
    selectedIds.value = new Set()
  }

  /**
   * Seleccionar items específicos
   */
  function selectItems(itemIds: (string | number)[]) {
    if (!enabled.value) return

    itemIds.forEach(id => {
      selectedIds.value.add(id)
    })

    selectedIds.value = new Set(selectedIds.value)
  }

  /**
   * Deseleccionar items específicos
   */
  function deselectItems(itemIds: (string | number)[]) {
    itemIds.forEach(id => {
      selectedIds.value.delete(id)
    })

    selectedIds.value = new Set(selectedIds.value)
  }

  // Limpiar selección cuando cambian los items (ej: paginación)
  watch(items, () => {
    // Remover IDs que ya no existen
    const currentIds = new Set(items.value.map(item => item.id))
    const validSelectedIds = new Set(
      Array.from(selectedIds.value).filter(id => currentIds.has(id))
    )

    if (validSelectedIds.size !== selectedIds.value.size) {
      selectedIds.value = validSelectedIds
    }
  })

  return {
    // Estado
    selectedIds,
    selectedItems,
    selectedCount,
    allSelected,
    someSelected,

    // Métodos
    isSelected,
    toggleSelection,
    toggleAll,
    clearSelection,
    selectItems,
    deselectItems
  }
}
