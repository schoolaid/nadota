/**
 * Tipos para operaciones de Attachment en relaciones
 *
 * Soporta:
 * - HasMany: attach/detach (sin pivot)
 * - BelongsToMany: attach/detach/sync (con pivot)
 * - MorphToMany: attach/detach/sync (con pivot)
 * - MorphedByMany: attach/detach/sync (con pivot)
 */

// ============================================================================
// Attachable (GET items disponibles)
// ============================================================================

/**
 * Parámetros para obtener items disponibles para adjuntar
 */
export interface AttachableParams {
  /**
   * Término de búsqueda
   */
  search?: string

  /**
   * Items por página (max: 100)
   * @default 25
   */
  per_page?: number

  /**
   * Número de página
   * @default 1
   */
  page?: number
}

/**
 * Item disponible para adjuntar
 */
export interface AttachableItem {
  /**
   * ID del item
   */
  id: number | string

  /**
   * Label para mostrar
   */
  label: string

  /**
   * Metadata adicional
   */
  meta?: Record<string, unknown>
}

/**
 * Respuesta del endpoint attachable
 * GET /{resource}/resource/{id}/attachable/{field}
 */
export interface AttachableResponse {
  success?: boolean
  data: AttachableItem[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    /**
     * Cantidad de items ya adjuntados
     */
    attached_count?: number
    /**
     * Límite máximo de items adjuntables
     */
    attachable_limit?: number
  }
}

/**
 * Item de opción (formato de endpoint options)
 */
export interface OptionItem {
  value: number | string
  label: string
}

/**
 * Respuesta del endpoint options
 * GET /{resource}/resource/field/{field}/options
 */
export interface OptionsResponse {
  success: boolean
  options: OptionItem[]
  meta?: {
    total?: number
    search?: string | null
    limit?: number
    fieldType?: string
  }
}

// ============================================================================
// Attach (POST adjuntar items)
// ============================================================================

/**
 * Datos pivot para un item específico
 */
export type PivotData = Record<string, unknown>

/**
 * Pivot data puede ser:
 * - Mismo para todos los items: { expires_at: "2025-12-31" }
 * - Diferente por item: { "3": { role: "admin" }, "7": { role: "user" } }
 */
export type PivotDataInput = PivotData | Record<string | number, PivotData>

/**
 * Request para adjuntar items
 * POST /{resource}/resource/{id}/attach/{field}
 */
export interface AttachRequest {
  /**
   * IDs de items a adjuntar
   */
  items: (number | string)[]

  /**
   * Datos pivot (opcional, para BelongsToMany/MorphToMany)
   */
  pivot?: PivotDataInput
}

/**
 * Respuesta del endpoint attach
 */
export interface AttachResponse {
  success: boolean
  message: string
  /**
   * IDs de items adjuntados exitosamente
   */
  attached: (number | string)[]
  /**
   * Cantidad de items adjuntados. Hasta la 2.2.1 no viene cuando ya estaban todos adjuntos
   */
  count?: number
  /**
   * Cantidad de items pedidos que ya estaban, cuando no se adjuntó ninguno
   */
  already_attached?: number
}

// ============================================================================
// Detach (POST separar items)
// ============================================================================

/**
 * Request para separar items
 * POST /{resource}/resource/{id}/detach/{field}
 */
export interface DetachRequest {
  /**
   * IDs de items a separar
   */
  items: (number | string)[]
}

/**
 * Respuesta del endpoint detach
 */
export interface DetachResponse {
  success: boolean
  message: string
  /**
   * Cantidad de items separados
   */
  detached: number
}

// ============================================================================
// Sync (POST sincronizar items - solo BelongsToMany/MorphToMany)
// ============================================================================

/**
 * Request para sincronizar items (reemplazar todos)
 * POST /{resource}/resource/{id}/sync/{field}
 */
export interface SyncRequest {
  /**
   * IDs de items a sincronizar
   */
  items: (number | string)[]

  /**
   * Datos pivot por item
   */
  pivot?: Record<string | number, PivotData>

  /**
   * Si eliminar items no incluidos en la lista
   * @default true
   */
  detaching?: boolean
}

/**
 * Respuesta del endpoint sync
 */
export interface SyncResponse {
  success: boolean
  message: string
  /**
   * IDs de items nuevos adjuntados
   */
  attached: (number | string)[]
  /**
   * IDs de items separados
   */
  detached: (number | string)[]
  /**
   * IDs de items actualizados (pivot data cambió)
   */
  updated: (number | string)[]
}

// ============================================================================
// URLs de Attachment (vienen en el field config)
// ============================================================================

/**
 * URLs para operaciones de attachment
 * Vienen en field.componentProps.urls o field.paginatedRelation.urls
 */
export interface AttachmentUrls {
  /**
   * URL para obtener opciones (select en formularios)
   * GET /field/{field}/options
   */
  options?: string

  /**
   * URL para obtener items disponibles para adjuntar
   * GET /{id}/attachable/{field}
   */
  attachable?: string

  /**
   * URL para adjuntar items
   * POST /{id}/attach/{field}
   */
  attach?: string

  /**
   * URL para separar items
   * POST /{id}/detach/{field}
   */
  detach?: string

  /**
   * URL para sincronizar items
   * POST /{id}/sync/{field}
   */
  sync?: string

  /**
   * URL para paginación de relación
   * GET /{id}/relation/{field}
   */
  paginationUrl?: string
}

// ============================================================================
// Configuración de Attachment
// ============================================================================

/**
 * Configuración para operaciones de attachment
 */
export interface AttachmentConfig {
  /**
   * URLs disponibles
   */
  urls: AttachmentUrls

  /**
   * Tipo de relación
   */
  relationType: 'hasMany' | 'belongsToMany' | 'morphToMany' | 'morphedByMany'

  /**
   * Si la relación tiene datos pivot
   */
  withPivot?: boolean

  /**
   * Columnas pivot disponibles
   */
  pivotColumns?: string[]

  /**
   * Límite de items adjuntables
   */
  attachableLimit?: number
}

// ============================================================================
// Permisos de Attachment
// ============================================================================

/**
 * Permisos para operaciones de attachment en un item
 */
export interface AttachmentPermissions {
  /**
   * Puede adjuntar nuevos items
   */
  attach?: boolean

  /**
   * Puede separar este item
   */
  detach?: boolean
}

// ============================================================================
// Errores de Attachment
// ============================================================================

/**
 * Tipos de error de attachment
 */
export type AttachmentErrorType =
  | 'FIELD_NOT_FOUND'
  | 'NOT_ATTACHABLE'
  | 'UNSUPPORTED_RELATION'
  | 'LIMIT_EXCEEDED'
  | 'UNAUTHORIZED'
  | 'NO_ITEMS'
  | 'SYNC_NOT_SUPPORTED'
  | 'UNKNOWN'

/**
 * Error de operación de attachment
 */
export interface AttachmentError {
  type: AttachmentErrorType
  message: string
  /**
   * Datos adicionales del error
   */
  details?: {
    current?: number
    limit?: number
    attempting?: number
  }
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Verifica si una URL es de tipo attachable o options
 */
export function isAttachableUrl(url: string): boolean {
  return url.includes('/attachable/')
}

/**
 * Verifica si una URL es de tipo options
 */
export function isOptionsUrl(url: string): boolean {
  return url.includes('/options')
}

/**
 * Construye pivot data para un request de attach
 * @param items IDs de items
 * @param pivotData Datos pivot (mismo para todos o por item)
 * @param pivotFields Campos pivot disponibles
 */
export function buildPivotData(
  items: (number | string)[],
  pivotData: PivotDataInput | undefined,
  pivotFields?: string[]
): PivotDataInput | undefined {
  if (!pivotData || !pivotFields || pivotFields.length === 0) {
    return undefined
  }

  // Si es pivot data por item, validar que solo contenga campos permitidos
  const isPerItem = items.some((id) => id in (pivotData as Record<string | number, PivotData>))

  if (isPerItem) {
    const perItemData = pivotData as Record<string | number, PivotData>
    const filtered: Record<string | number, PivotData> = {}

    for (const [itemId, data] of Object.entries(perItemData)) {
      filtered[itemId] = filterPivotFields(data, pivotFields)
    }

    return filtered
  }

  // Pivot data común para todos
  return filterPivotFields(pivotData as PivotData, pivotFields)
}

/**
 * Filtra pivot data para solo incluir campos permitidos
 */
function filterPivotFields(data: PivotData, allowedFields: string[]): PivotData {
  const filtered: PivotData = {}

  for (const [key, value] of Object.entries(data)) {
    if (allowedFields.includes(key)) {
      filtered[key] = value
    }
  }

  return filtered
}
