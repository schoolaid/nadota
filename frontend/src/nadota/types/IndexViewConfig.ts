import type { FieldConfig } from './FieldConfig'
import type { ActionResponse } from './ActionTypes'
import type { Component } from 'vue'

/**
 * Configuración de una acción en la tabla
 *
 * @template T - Tipo del item sobre el que se ejecuta la acción
 *
 * @example
 * ```ts
 * interface Student { id: number; name: string }
 *
 * const deleteAction: TableAction<Student> = {
 *   id: 'delete',
 *   label: 'Eliminar',
 *   handler: (student) => {
 *     // student está tipado como Student
 *     console.log(`Eliminando ${student.name}`)
 *   },
 *   visible: (student) => student.permissions.canDelete // Type-safe!
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface TableAction<T = any> {
  /**
   * Identificador único de la acción
   */
  id: string

  /**
   * Label de la acción
   */
  label: string

  /**
   * Ícono (componente de lucide-vue-next o similar)
   */
  icon?: Component

  /**
   * Variante del botón
   */
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'

  /**
   * Si la acción está visible (puede ser función)
   * Cuando es función, recibe el item y debe retornar boolean
   */
  visible?: boolean | ((item: T) => boolean)

  /**
   * Si la acción está deshabilitada (puede ser función)
   * Cuando es función, recibe el item y debe retornar boolean
   */
  disabled?: boolean | ((item: T) => boolean)

  /**
   * Handler de la acción
   * Recibe el item (o array de items para bulk actions) sobre el que se ejecuta.
   * Si devuelve lo que contestó el servidor y es un `danger`, no se avisa que se completó.
   */
  handler: (item: T | T[]) => void | ActionResponse | Promise<void | ActionResponse>

  /**
   * Si requiere confirmación
   */
  confirm?: {
    title: string
    description: string
    confirmText?: string
    cancelText?: string
  }

  /**
   * Si es true, no muestra toast de éxito al completar la acción
   * Útil para acciones que solo abren un dialog
   * @default false
   */
  silent?: boolean
}

/**
 * Configuración de columna para la tabla
 */
export interface ColumnConfig extends FieldConfig {
  /**
   * Ancho de la columna (opcional)
   */
  width?: string | number

  /**
   * Clase CSS adicional para la columna
   */
  className?: string

  /**
   * Si la columna está fija (sticky)
   */
  sticky?: boolean

  /**
   * Alineación del contenido
   */
  align?: 'left' | 'center' | 'right'

  /**
   * Clave a usar para el sort (si es diferente a key)
   * Útil para APIs legacy que esperan "attribute.name" en lugar de "name"
   * @default key
   */
  sortKey?: string
}

/**
 * Valor del filtro de soft deletes (registros eliminados)
 * - `without`: solo registros activos (default)
 * - `only`: solo registros eliminados
 * - `with`: activos + eliminados
 */
export type TrashedFilter = 'without' | 'only' | 'with'

/**
 * Configuración del filtro de soft deletes (withTrashed)
 */
export interface SoftDeletesConfig {
  /**
   * Si se muestra el control para incluir/ver registros eliminados
   * @default false
   */
  enabled?: boolean

  /**
   * Key del query param que se envía a la API
   * @default 'withTrashed'
   */
  paramKey?: string

  /**
   * Valor inicial del filtro
   * @default 'without'
   */
  defaultValue?: TrashedFilter
}

/**
 * Configuración de búsqueda global
 */
export interface SearchConfig {
  /**
   * Si la búsqueda está habilitada
   * @default true
   */
  enabled?: boolean

  /**
   * Key del parámetro de búsqueda a enviar a la API
   * @default 'search'
   */
  key?: string

  /**
   * Placeholder del input de búsqueda
   */
  placeholder?: string
}

/**
 * Configuración completa para IndexView
 *
 * @template T - Tipo de los items de la tabla
 *
 * @example
 * ```ts
 * interface Student { id: number; name: string; email: string }
 *
 * const config: IndexViewConfig<Student> = {
 *   columns: [...],
 *   search: {
 *     enabled: true,
 *     key: 'globalSearch'
 *   },
 *   rowActions: [
 *     {
 *       id: 'edit',
 *       label: 'Editar',
 *       handler: (student) => {
 *         // student está tipado como Student
 *         console.log(student.email)
 *       }
 *     }
 *   ],
 *   onRowClick: (student) => {
 *     // student está tipado como Student
 *     router.push(`/students/${student.id}`)
 *   }
 * }
 * ```
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface IndexViewConfig<T = any> {
  /**
   * Columnas a mostrar en la tabla
   */
  columns: ColumnConfig[]

  /**
   * Configuración de búsqueda global
   */
  search?: SearchConfig

  /**
   * Configuración del filtro de soft deletes (withTrashed)
   * Cuando `enabled` es true se muestra un control en el header para
   * alternar entre activos / eliminados / todos.
   */
  softDeletes?: SoftDeletesConfig

  /**
   * Acciones disponibles por fila
   */
  rowActions?: TableAction<T>[]

  /**
   * Acciones bulk (para selección múltiple)
   */
  bulkActions?: TableAction<T>[]

  /**
   * Si permite selección de filas (checkboxes individuales)
   * @default false
   */
  selectable?: boolean

  /**
   * Si muestra el checkbox "seleccionar todos" en el header
   * Solo aplica si selectable es true
   * @default false
   */
  showSelectAll?: boolean

  /**
   * Handler cuando se hace click en una fila
   */
  onRowClick?: (item: T) => void

  /**
   * Si se muestra la paginación
   * @default true
   */
  showPagination?: boolean

  /**
   * Clave para la paginación (debe coincidir con modelKey del repository)
   */
  paginationKey?: string

  /**
   * Tamaño de página inicial
   * @default 15
   */
  perPage?: number

  /**
   * Opciones disponibles para perPage
   * @default [10, 15, 25, 50, 100]
   */
  perPageOptions?: number[]

  /**
   * Mensaje cuando no hay datos
   */
  emptyMessage?: string

  /**
   * Componente personalizado para empty state
   */
  emptyComponent?: Component

  /**
   * Si se muestra el loader skeleton
   * @default true
   */
  showLoader?: boolean

  /**
   * Altura máxima de la tabla (para scroll)
   */
  maxHeight?: string

  /**
   * Si el header es sticky
   * @default true
   */
  stickyHeader?: boolean

  /**
   * Clase CSS adicional para la tabla
   */
  className?: string

  /**
   * Si se permite ordenamiento
   * @default true
   */
  sortable?: boolean

  /**
   * Configuración de ordenamiento inicial
   */
  initialSort?: {
    key: string
    direction: 'asc' | 'desc'
  }
}

/**
 * Estado de ordenamiento
 */
export interface SortState {
  /**
   * Key de la columna (field.key)
   */
  key: string | null

  /**
   * Sort key a enviar a la API (field.sortKey || field.key)
   */
  sortKey: string | null

  /**
   * Dirección del ordenamiento
   */
  direction: 'asc' | 'desc'
}

/**
 * Estado de selección
 */
export interface SelectionState {
  /**
   * IDs de items seleccionados
   */
  selectedIds: Set<string | number>

  /**
   * Si todos los items están seleccionados
   */
  allSelected: boolean
}
