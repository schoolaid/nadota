/**
 * Permisos de un recurso específico
 */
export interface ResourceItemPermissions {
  view: boolean
  update: boolean
  delete: boolean
  forceDelete: boolean
  restore: boolean
  attach?: boolean
  detach?: boolean
}

/**
 * URLs disponibles para operaciones del recurso
 */
export interface ResourceItemUrls {
  /**
   * URL para ver el recurso
   */
  show: string | null

  /**
   * URL para editar el recurso
   */
  edit: string | null

  /**
   * URL para actualizar el recurso
   */
  update: string | null

  /**
   * URL para eliminar el recurso (soft delete)
   */
  delete: string | null

  /**
   * URL para eliminar permanentemente
   */
  forceDelete: string | null

  /**
   * URL para restaurar
   */
  restore: string | null

  /**
   * URL para obtener el historial de cambios
   */
  actionEvents: string | null
}

/**
 * Datos de permisos de un recurso
 */
export interface ResourcePermissionsData {
  /**
   * ID del recurso
   */
  id: number | string

  /**
   * Permisos del recurso
   */
  permissions: ResourceItemPermissions

  /**
   * URLs disponibles para el recurso
   */
  urls: ResourceItemUrls
}

/**
 * Respuesta del endpoint GET /nadota-api/{resource}/resource/{id}/permissions
 */
export interface ResourcePermissionsResponse {
  data: ResourcePermissionsData
}
