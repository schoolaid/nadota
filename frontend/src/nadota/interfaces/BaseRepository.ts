import type { AxiosResponse } from 'axios'
import type { ApiResponse, ApiIndexResponse, ApiMessageResponse, QueryParams } from './ApiResponses'

/**
 * Interface base para repositorios CRUD
 * Todos los métodos son opcionales para máxima flexibilidad
 *
 * @template T - Tipo del recurso principal
 * @template CreateDTO - Tipo para datos de creación (por defecto Partial<T>)
 * @template UpdateDTO - Tipo para datos de actualización (por defecto Partial<T>)
 *
 * @example
 * ```ts
 * // Repositorio básico con todos los métodos
 * interface StudentRepository extends BaseRepository<Student> {}
 *
 * // Repositorio solo lectura
 * interface ReadOnlyRepository extends BaseRepository<User> {
 *   index: (params?: QueryParams) => Promise<AxiosResponse<ApiIndexResponse<User>>>
 *   show: (id: number, params?: QueryParams) => Promise<AxiosResponse<ApiResponse<User>>>
 * }
 *
 * // Repositorio con DTOs personalizados
 * interface CustomRepository extends BaseRepository<Student, CreateStudentDTO, UpdateStudentDTO> {
 *   store: (data: CreateStudentDTO) => Promise<AxiosResponse<ApiResponse<Student>>>
 * }
 * ```
 */
export interface BaseRepository<T = never, CreateDTO = Partial<T>, UpdateDTO = Partial<T>> {
  /**
   * Query key base para cache (TanStack Query)
   * @example ['students'] or ['users', 'active']
   */
  queryKey?: () => readonly string[]

  /**
   * Clave del modelo para identificación única
   * Usada para paginación, cache, y otras funcionalidades
   * @example 'students', 'users', 'permissions'
   */
  modelKey: () => string

  /**
   * Obtener lista de recursos (con paginación opcional)
   * GET /resources
   */
  index?: (params?: QueryParams) => Promise<AxiosResponse<ApiIndexResponse<T>>>

  /**
   * Obtener un recurso específico por ID
   * GET /resources/:id
   */
  show?: (id: number | string, params?: QueryParams) => Promise<AxiosResponse<ApiResponse<T>>>

  /**
   * Crear un nuevo recurso
   * POST /resources
   */
  store?: (data: CreateDTO) => Promise<AxiosResponse<ApiResponse<T>>>

  /**
   * Actualizar un recurso existente (reemplazo completo)
   * PUT /resources/:id
   */
  update?: (id: number | string, data: UpdateDTO) => Promise<AxiosResponse<ApiResponse<T>>>

  /**
   * Actualizar parcialmente un recurso
   * PATCH /resources/:id
   */
  patch?: (id: number | string, data: Partial<UpdateDTO>) => Promise<AxiosResponse<ApiResponse<T>>>

  /**
   * Eliminar un recurso
   * DELETE /resources/:id
   */
  delete?: (id: number | string) => Promise<AxiosResponse<ApiMessageResponse | void>>

  /**
   * Restaurar un recurso eliminado (soft delete)
   * POST /resources/:id/restore
   */
  restore?: (id: number | string) => Promise<AxiosResponse<ApiResponse<T>>>

  /**
   * Eliminar permanentemente un recurso (force delete)
   * DELETE /resources/:id/force
   */
  forceDelete?: (id: number | string) => Promise<AxiosResponse<ApiMessageResponse | void>>

  /**
   * Obtener todos los recursos sin paginación
   * GET /resources/all
   */
  all?: (params?: QueryParams) => Promise<AxiosResponse<ApiResponse<T[]>>>

  /**
   * Obtener metadata del recurso para creación
   * GET /resources/create
   */
  create?: (params?: QueryParams) => Promise<AxiosResponse<never>>

  /**
   * Obtener metadata del recurso para edición
   * GET /resources/:id/edit
   */
  edit?: (id: number | string, params?: QueryParams) => Promise<AxiosResponse<never>>

  /**
   * Obtener filtros disponibles para el recurso
   * GET /resources/filters
   */
  filters?: (params?: QueryParams) => Promise<AxiosResponse<never>>

  /**
   * Obtener información general del recurso
   * GET /resources/info
   */
  info?: (params?: QueryParams) => Promise<AxiosResponse<never>>
}

/**
 * Nombres de métodos CRUD básicos
 */
export type CrudMethodNames = 'index' | 'show' | 'store' | 'update' | 'delete'

/**
 * Nombres de métodos de solo lectura
 */
export type ReadOnlyMethodNames = 'index' | 'show'

/**
 * Nombres de métodos de escritura
 */
export type WriteMethodNames = 'store' | 'update' | 'patch' | 'delete'

/**
 * Nombres de métodos extendidos
 */
export type ExtendedMethodNames =
  | 'restore'
  | 'forceDelete'
  | 'all'
  | 'create'
  | 'edit'
  | 'filters'
  | 'info'

/**
 * Todos los nombres de métodos disponibles
 */
export type AllMethodNames = CrudMethodNames | ExtendedMethodNames | 'patch'

/**
 * Tipo helper para extraer el tipo de recurso de un repositorio
 */
export type RepositoryResourceType<T> = T extends BaseRepository<infer R> ? R : never

/**
 * Tipo helper para asegurar implementación mínima de un repositorio
 */
export type RequiredMethods<T, Methods extends keyof BaseRepository<T>> = Required<
  Pick<BaseRepository<T>, Methods>
> &
  Omit<BaseRepository<T>, Methods>

/**
 * Tipo helper para repositorio de solo lectura
 */
export type ReadOnlyRepository<T> = RequiredMethods<T, ReadOnlyMethodNames>

/**
 * Tipo helper para repositorio CRUD completo
 */
export type CrudRepository<T> = RequiredMethods<T, CrudMethodNames>
