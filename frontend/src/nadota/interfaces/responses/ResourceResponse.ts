import type { PaginationMeta, PaginationLinks } from '../ApiResponses'

/**
 * Respuesta para lista de recursos con paginación
 * GET /resources
 */
export interface ResourceIndexResponse<T = never> {
  data: T[]
  meta: PaginationMeta
  links: PaginationLinks
}

/**
 * Respuesta para un solo recurso
 * GET /resources/:id, POST /resources, PUT /resources/:id
 */
export interface ResourceShowResponse<T = never> {
  data: T
  message?: string
}

/**
 * Respuesta para información/metadata del recurso
 * GET /resources/info
 */
export interface ResourceInfoResponse<T = never> {
  data: T
}

/**
 * Respuesta para filtros disponibles
 * GET /resources/filters
 */
export interface ResourceFiltersResponse<T = never> {
  data: T[]
}

/**
 * Respuesta para metadata de creación
 * GET /resources/create
 */
export interface ResourceCreateResponse<T = never> {
  data: T
}

/**
 * Respuesta para metadata de edición
 * GET /resources/:id/edit
 */
export interface ResourceEditResponse<T = never> {
  data: T
}

/**
 * Respuesta para operaciones de eliminación
 * DELETE /resources/:id
 */
export interface ResourceDeleteResponse {
  message: string
  success?: boolean
}

/**
 * Respuesta para lista sin paginación
 * GET /resources/all
 */
export interface ResourceAllResponse<T = never> {
  data: T[]
}
