/**
 * Interfaces para Action Events (historial de auditoría)
 */

/**
 * Usuario que realizó la acción
 */
export interface ActionEventUser {
  id: number | string | null
  name: string
  email?: string
}

/**
 * Evento de acción individual
 */
export interface ActionEvent {
  /**
   * ID único del evento
   */
  id: number

  /**
   * ID del batch (para agrupar acciones relacionadas)
   */
  batchId: string

  /**
   * Nombre de la acción (Create, Update, Delete, etc.)
   */
  name: string

  /**
   * Label legible de la acción
   */
  nameLabel?: string

  /**
   * Estado de la acción (finished, failed, etc.)
   */
  status: 'finished' | 'failed' | 'running' | string

  /**
   * Usuario que realizó la acción (null si fue sistema)
   */
  user: ActionEventUser | null

  /**
   * Tipo del modelo (ej: "App\\Models\\User")
   */
  modelType?: string

  /**
   * ID del modelo afectado
   */
  modelId?: number | string

  /**
   * Campos afectados (puede ser array de strings o objeto con valores)
   */
  fields?: string[] | Record<string, unknown>

  /**
   * Valores originales antes del cambio (null en Create)
   * Sin datos puede llegar como `[]`: así serializa el backend un arreglo vacío.
   */
  original: Record<string, unknown> | unknown[] | null

  /**
   * Cambios realizados
   * Sin datos puede llegar como `[]` (al crear o eliminar, el registro va en `fields.data`).
   */
  changes: Record<string, unknown> | unknown[] | null

  /**
   * Excepción si la acción falló
   */
  exception?: string | null

  /**
   * Fecha de creación del evento
   */
  createdAt: string

  /**
   * Fecha de actualización del evento
   */
  updatedAt?: string
}

/**
 * Meta de paginación para action events
 */
export interface ActionEventMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

/**
 * Respuesta de la API de action events
 */
export interface ActionEventResponse {
  data: ActionEvent[]
  meta: ActionEventMeta
}

/**
 * Opciones para el composable de action events
 */
export interface UseActionEventsOptions {
  /**
   * URL para obtener los action events
   */
  url: string

  /**
   * Items por página (default: 10)
   */
  perPage?: number

  /**
   * Habilitado (default: true)
   */
  enabled?: boolean
}
