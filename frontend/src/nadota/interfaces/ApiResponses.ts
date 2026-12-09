/**
 * Interfaces genéricas para respuestas de API
 * Estructura unificada para toda la aplicación
 */

/**
 * Link de paginación individual
 */
export interface PaginationLink {
  url?: string | null
  label: string
  active: boolean
  page?: number | null
}

/**
 * Metadatos de paginación estándar
 */
export interface PaginationMeta {
  current_page: number
  from: number
  last_page: number
  links?: PaginationLink[]
  path: string
  per_page: number
  to: number
  total: number
}

/**
 * Enlaces de navegación para paginación
 */
export interface PaginationLinks {
  first: string | null
  last: string | null
  prev: string | null
  next: string | null
}

/**
 * Respuesta estándar para operaciones que retornan un solo recurso
 * Ejemplos:
 * - GET /resource/:id (show)
 * - POST /resource (store)
 * - PUT /resource/:id (update)
 * - PATCH /resource/:id (update)
 */
export interface ApiResponse<T> {
  data: T
  message?: string
}

/**
 * Respuesta estándar para operaciones que retornan múltiples recursos con paginación
 * Ejemplo: GET /resources (index)
 */
export interface ApiIndexResponse<T> {
  data: T[]
  meta?: PaginationMeta
  links?: PaginationLinks
}

/**
 * Respuesta sin data (solo mensaje)
 * Ejemplo: DELETE /resource/:id
 */
export interface ApiMessageResponse {
  message: string
}

/**
 * Parámetros de consulta genéricos
 * Permite cualquier combinación de parámetros para filtros, ordenamiento, paginación, etc.
 */
export interface QueryParams {
  [key: string]: string | number | boolean | undefined | null | string[] | number[]
}
