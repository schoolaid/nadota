/**
 * Módulo Nadota - Sistema unificado de repositorios y respuestas de API
 *
 * Este módulo proporciona interfaces y tipos genéricos para:
 * - Respuestas estándar de API
 * - Repositorios con métodos CRUD opcionales
 * - Paginación y metadatos
 * - Responses específicas de recursos
 */

// ============================================================================
// API Responses - Interfaces base
// ============================================================================
export type {
  PaginationMeta,
  PaginationLinks,
  ApiResponse,
  ApiIndexResponse,
  ApiMessageResponse,
  QueryParams,
} from './ApiResponses'

// ============================================================================
// Repository - Interface base con métodos opcionales
// ============================================================================
export type {
  BaseRepository,
  CrudMethodNames,
  ReadOnlyMethodNames,
  WriteMethodNames,
  ExtendedMethodNames,
  AllMethodNames,
  RepositoryResourceType,
  RequiredMethods,
  ReadOnlyRepository,
  CrudRepository,
} from './BaseRepository'

// ============================================================================
// Resource Responses - Respuestas específicas de recursos
// ============================================================================
export type {
  ResourceIndexResponse,
  ResourceShowResponse,
  ResourceInfoResponse,
  ResourceFiltersResponse,
  ResourceCreateResponse,
  ResourceEditResponse,
  ResourceDeleteResponse,
  ResourceAllResponse,
} from './responses/ResourceResponse'

// ============================================================================
// Field Props - Props para componentes de fields
// ============================================================================
export type {
  BaseFieldProps,
  CurrencyFieldProps,
  FormFieldProps,
  FormFieldEmits,
} from './FieldProps'
