/**
 * Módulo Nadota - Sistema unificado para APIs
 *
 * Proporciona:
 * - Interfaces base para repositorios con métodos opcionales
 * - Tipos de respuestas estándar de API
 * - Composables con TanStack Query para operaciones CRUD
 * - Componentes wrapper para uso declarativo
 * - Type safety completo en toda la aplicación
 *
 * @example
 * ```ts
 * // Importar todo desde un solo lugar
 * import {
 *   type BaseRepository,
 *   type ApiResponse,
 *   useShow,
 *   useIndex,
 *   useStore,
 *   NadotaShow
 * } from '@/modules/nadota'
 * ```
 */

// ============================================================================
// Interfaces y Tipos
// ============================================================================

export * from './interfaces'

// ============================================================================
// Composables
// ============================================================================

export * from './composables'

// ============================================================================
// Utils - Error Handling
// ============================================================================

export * from './utils/errorHandler'
export * from './utils/formErrorHandler'

// ============================================================================
// Types - Field Configuration
// ============================================================================

export * from './types'

// ============================================================================
// Hooks - Advanced Functionality
// ============================================================================

export { useFieldLoader, type UseFieldLoaderOptions } from './hooks/useFieldLoader'

// ============================================================================
// Views - Pre-built Views
// ============================================================================

export * from './views'

// ============================================================================
// Components - Pagination
// ============================================================================

export { default as PaginationApp } from './components/pagination/PaginationApp.vue'

// ============================================================================
// Filters - Dynamic Filters System
// ============================================================================

export * from './filters'
