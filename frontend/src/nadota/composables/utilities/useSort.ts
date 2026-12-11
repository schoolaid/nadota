import { ref, computed, type Ref, type ComputedRef } from 'vue'

/**
 * Opciones de ordenamiento
 */
export interface SortOptions<T extends string = string> {
  /**
   * Campo inicial por el que ordenar
   * @default undefined
   */
  sortBy?: T

  /**
   * Dirección inicial del ordenamiento
   * @default 'asc'
   */
  sortOrder?: 'asc' | 'desc'

  /**
   * Campos permitidos para ordenar (opcional)
   * Si se proporciona, solo estos campos serán válidos
   */
  allowedFields?: readonly T[]
}

/**
 * Resultado del composable useSort
 */
export interface UseSortResult<T extends string = string> {
  /**
   * Campo actual por el que se está ordenando
   */
  sortBy: Ref<T | undefined>

  /**
   * Dirección actual del ordenamiento
   */
  sortOrder: Ref<'asc' | 'desc'>

  /**
   * Computed que retorna los parámetros de ordenamiento para la API
   * @example { sortBy: 'name', sortOrder: 'asc' }
   */
  sortParams: ComputedRef<{ sortBy?: T; sortOrder: 'asc' | 'desc' }>

  /**
   * Cambia el campo de ordenamiento
   * Si es el mismo campo, invierte la dirección
   * Si es un campo nuevo, usa la dirección por defecto (asc)
   */
  setSortBy: (field: T) => void

  /**
   * Cambia la dirección del ordenamiento
   */
  setSortOrder: (order: 'asc' | 'desc') => void

  /**
   * Alterna la dirección del ordenamiento (asc <-> desc)
   */
  toggleSortOrder: () => void

  /**
   * Resetea el ordenamiento a los valores iniciales
   */
  reset: () => void
}

/**
 * Composable para manejar el ordenamiento en listas
 *
 * Características:
 * - Estado reactivo para sortBy y sortOrder
 * - Helpers para cambiar el ordenamiento
 * - Computed con los parámetros listos para la API
 * - Type-safe con campos tipados
 * - Validación opcional de campos permitidos
 *
 * @example
 * ```ts
 * // Básico
 * const { sortBy, sortOrder, sortParams, setSortBy } = useSort({
 *   sortBy: 'created_at',
 *   sortOrder: 'desc'
 * })
 *
 * // Con campos tipados
 * type StudentSortFields = 'name' | 'grade' | 'created_at'
 * const { sortParams, setSortBy } = useSort<StudentSortFields>({
 *   sortBy: 'name',
 *   allowedFields: ['name', 'grade', 'created_at'] as const
 * })
 *
 * // Uso con useIndex
 * const { sortParams } = useSort({ sortBy: 'name' })
 * const { items } = useIndex(ApiRepo, {
 *   params: sortParams,  // { sortBy: 'name', sortOrder: 'asc' }
 *   paginationKey: 'users'
 * })
 *
 * // En template con botones
 * <button @click="setSortBy('name')">Ordenar por nombre</button>
 * <button @click="toggleSortOrder()">Invertir orden</button>
 *
 * // Con select
 * <select v-model="sortBy">
 *   <option value="name">Nombre</option>
 *   <option value="created_at">Fecha</option>
 * </select>
 * <select v-model="sortOrder">
 *   <option value="asc">Ascendente</option>
 *   <option value="desc">Descendente</option>
 * </select>
 * ```
 *
 * @template T - Tipo de los campos de ordenamiento (strings)
 * @param options - Opciones de configuración inicial
 * @returns Objeto con estado y métodos de ordenamiento
 */
export function useSort<T extends string = string>(
  options: SortOptions<T> = {},
): UseSortResult<T> {
  const { sortBy: initialSortBy, sortOrder: initialSortOrder = 'asc', allowedFields } = options

  // Estado reactivo
  const sortBy = ref<T | undefined>(initialSortBy) as Ref<T | undefined>
  const sortOrder = ref<'asc' | 'desc'>(initialSortOrder)

  // Computed con los parámetros para la API
  const sortParams = computed(() => {
    const params: { sortBy?: T; sortOrder: 'asc' | 'desc' } = {
      sortOrder: sortOrder.value,
    }

    if (sortBy.value) {
      params.sortBy = sortBy.value
    }

    return params
  })

  /**
   * Cambia el campo de ordenamiento
   * Si es el mismo campo, invierte la dirección
   */
  const setSortBy = (field: T) => {
    // Validar que el campo sea permitido si se especificaron campos
    if (allowedFields && !allowedFields.includes(field)) {
      console.warn(
        `[useSort] Campo "${field}" no está en los campos permitidos:`,
        allowedFields,
      )
      return
    }

    // Si es el mismo campo, invertir dirección
    if (sortBy.value === field) {
      toggleSortOrder()
    } else {
      // Nuevo campo, usar dirección por defecto
      sortBy.value = field
      sortOrder.value = 'asc'
    }
  }

  /**
   * Cambia la dirección del ordenamiento
   */
  const setSortOrder = (order: 'asc' | 'desc') => {
    sortOrder.value = order
  }

  /**
   * Alterna la dirección del ordenamiento
   */
  const toggleSortOrder = () => {
    sortOrder.value = sortOrder.value === 'asc' ? 'desc' : 'asc'
  }

  /**
   * Resetea a valores iniciales
   */
  const reset = () => {
    sortBy.value = initialSortBy
    sortOrder.value = initialSortOrder || 'asc'
  }

  return {
    sortBy,
    sortOrder,
    sortParams,
    setSortBy,
    setSortOrder,
    toggleSortOrder,
    reset,
  }
}
