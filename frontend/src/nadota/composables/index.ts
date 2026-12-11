/**
 * Composables Nadota - Sistema unificado de composables para APIs
 *
 * Wrappers de TanStack Query para operaciones CRUD y más
 */

// ============================================================================
// Query Composables (Lectura)
// ============================================================================

export { useShow, type UseShowOptions } from './crud/useShow'
export { useIndex, type UseIndexOptions, type UseIndexResult } from './crud/useIndex'
export { useAll, type UseAllOptions } from './crud/useAll'
export { useCustomQuery, type UseCustomQueryOptions } from './crud/useCustomQuery'

// ============================================================================
// Mutation Composables (Escritura)
// ============================================================================

export { useStore, type UseStoreOptions } from './crud/useStore'
export { useUpdate, type UseUpdateOptions, type UpdateVariables } from './crud/useUpdate'
export { useDelete, type UseDeleteOptions } from './crud/useDelete'
export { useCustomAction, type UseCustomActionOptions } from './crud/useCustomAction'

// ============================================================================
// Error Handling Composables
// ============================================================================

export {
  useValidationErrors,
  type UseValidationErrorsOptions,
  type UseValidationErrorsReturn
} from './crud/useValidationErrors'

// ============================================================================
// Utility Composables
// ============================================================================

export { usePagination, type PaginationOptions } from './utilities/usePagination'
export { useSort, type SortOptions, type UseSortResult } from './utilities/useSort'

// ============================================================================
// Field Composables
// ============================================================================

export { useFieldValue } from './useFieldValue'
export {
  useDependencies,
  type UseDependenciesOptions,
  type UseDependenciesResult,
  type FormValues
} from './useDependencies'

// ============================================================================
// Attachment Composables
// ============================================================================

export { useAttachment, type UseAttachmentOptions, type UseAttachmentResult } from './useAttachment'
export { useFieldAttachment, type UseFieldAttachmentOptions, type UseFieldAttachmentResult, type RelationItem } from './useFieldAttachment'

// ============================================================================
// CreateContext Composables
// ============================================================================

export {
  useCreateContext,
  useRelationCreateContext,
  type ParsedCreateContext
} from './useCreateContext'
