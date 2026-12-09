/**
 * Tipos para relaciones y createContext
 *
 * createContext proporciona la información necesaria para crear items relacionados
 * con valores preseleccionados y campos bloqueados.
 */

/**
 * Contexto base para crear items relacionados (HasMany, HasOne)
 */
export interface CreateContext {
  /**
   * Key del recurso padre
   */
  parentResource: string

  /**
   * ID del modelo padre
   */
  parentId: number | string

  /**
   * Key del recurso a crear
   */
  relatedResource: string

  /**
   * Nombre de la foreign key (ej: "access_id")
   */
  foreignKey: string

  /**
   * Valores para preseleccionar en el formulario
   * Ej: { "access_id": 2 }
   */
  prefill: Record<string, unknown>

  /**
   * Campos que deben estar bloqueados (no editables)
   * Ej: ["access_id"]
   */
  lock: string[]

  /**
   * URL para volver después de crear
   */
  returnUrl: string

  /**
   * URL para obtener el formulario de creación (GET)
   */
  createUrl: string

  /**
   * URL para guardar el nuevo item (POST)
   */
  storeUrl: string
}

/**
 * Contexto para crear items en relaciones polimórficas (MorphMany, MorphOne)
 */
export interface CreateContextPolymorphic extends CreateContext {
  /**
   * Nombre de la columna type (ej: "commentable_type")
   */
  morphType: string

  /**
   * Nombre de la columna id (ej: "commentable_id")
   */
  morphId: string

  /**
   * Clase del modelo padre (ej: "App\\Models\\Post")
   */
  morphClass: string

  /**
   * Indica que es una relación polimórfica
   */
  isPolymorphic: true
}

/**
 * Tipo unión para cualquier createContext
 */
export type AnyCreateContext = CreateContext | CreateContextPolymorphic

/**
 * Verifica si un createContext es polimórfico
 */
export function isPolymorphicContext(
  context: AnyCreateContext
): context is CreateContextPolymorphic {
  return 'isPolymorphic' in context && context.isPolymorphic === true
}

/**
 * Configuración de attachment para relaciones
 */
export interface AttachmentConfig {
  /**
   * Si el attachment está habilitado
   */
  enabled: boolean

  /**
   * Campos por los que buscar
   */
  searchFields?: string[]

  /**
   * Límite de items a adjuntar
   */
  limit?: number | null

  /**
   * Si mostrar el conteo en el index
   */
  showCountOnIndex?: boolean

  /**
   * Label personalizado para el botón
   */
  buttonLabel?: string | null

  /**
   * Campos a mostrar en el selector
   */
  displayFields?: string[]
}

/**
 * URLs para operaciones de relación
 */
export interface RelationUrls {
  /**
   * URL para buscar items attachables (GET)
   */
  attachable?: string

  /**
   * URL para adjuntar items (POST)
   */
  attach?: string

  /**
   * URL para desvincular items (POST)
   */
  detach?: string

  /**
   * URL para sincronizar items (POST) - BelongsToMany/MorphToMany
   */
  sync?: string

  /**
   * URL para obtener opciones (GET) - BelongsToMany/MorphToMany
   */
  options?: string

  /**
   * URL para crear (GET) - HasOne/MorphOne
   */
  create?: string

  /**
   * URL para ver detalle (GET) - HasOne/MorphOne
   */
  show?: string

  /**
   * URL para paginación (GET)
   */
  paginationUrl?: string
}

/**
 * Props completos de un campo de relación (como vienen del API)
 */
export interface RelationFieldProps {
  /**
   * Tipo de relación
   */
  relationType: string

  /**
   * Key del recurso relacionado
   */
  resource: string

  /**
   * Límite de items a mostrar
   */
  limit?: number | null

  /**
   * Si usa paginación
   */
  paginated?: boolean

  /**
   * Campo de ordenamiento
   */
  orderBy?: string | null

  /**
   * Dirección de ordenamiento
   */
  orderDirection?: 'asc' | 'desc'

  /**
   * Si puede crear nuevos items
   */
  canCreate?: boolean

  /**
   * Configuración de attachment
   */
  attachment?: AttachmentConfig

  /**
   * URLs de la API
   */
  urls?: RelationUrls

  /**
   * Contexto para crear items relacionados
   */
  createContext?: AnyCreateContext

  /**
   * Si es relación polimórfica
   */
  isPolymorphic?: boolean
}

/**
 * Genera los query params para navegar al formulario de creación
 */
export function buildCreateQueryParams(context: AnyCreateContext): Record<string, string> {
  const params: Record<string, string> = {}

  // Prefill como JSON
  if (Object.keys(context.prefill).length > 0) {
    params.prefill = JSON.stringify(context.prefill)
  }

  // Lock como JSON array
  if (context.lock.length > 0) {
    params.lock = JSON.stringify(context.lock)
  }

  // Return URL
  if (context.returnUrl) {
    params.returnUrl = context.returnUrl
  }

  // Parent info (útil para breadcrumbs)
  params.parentResource = context.parentResource
  params.parentId = String(context.parentId)

  return params
}

/**
 * Parsea los query params del formulario de creación
 * Soporta dos formatos:
 * - JSON: prefill={"student_id":1}&lock=["student_id"]
 * - Bracket notation: prefill[student_id]=1&lock[]=student_id
 */
export function parseCreateQueryParams(query: Record<string, string | string[] | undefined>): {
  prefill: Record<string, unknown>
  lock: string[]
  returnUrl: string | null
  parentResource: string | null
  parentId: string | null
} {
  let prefill: Record<string, unknown> = {}
  let lock: string[] = []
  let returnUrl: string | null = null
  let parentResource: string | null = null
  let parentId: string | null = null

  // Formato 1: JSON encoded
  try {
    if (query.prefill && typeof query.prefill === 'string') {
      prefill = JSON.parse(query.prefill)
    }
  } catch {
    // Ignorar error de parsing
  }

  // Formato 2: Bracket notation (prefill[field]=value)
  // Esto maneja URLs como: prefill[student_id]=1
  if (Object.keys(prefill).length === 0) {
    for (const [key, value] of Object.entries(query)) {
      const match = key.match(/^prefill\[(\w+)\]$/)
      if (match && value !== undefined) {
        const fieldKey = match[1]
        // Convertir a número si es posible
        const parsedValue = typeof value === 'string' && /^\d+$/.test(value)
          ? Number(value)
          : value
        prefill[fieldKey] = parsedValue
      }
    }
  }

  // Formato 1: JSON encoded
  try {
    if (query.lock && typeof query.lock === 'string') {
      lock = JSON.parse(query.lock)
    }
  } catch {
    // Ignorar error de parsing
  }

  // Formato 2: Bracket notation (lock[]=value)
  // Esto maneja URLs como: lock[]=student_id
  if (lock.length === 0) {
    const lockValue = query['lock[]']
    if (lockValue) {
      if (Array.isArray(lockValue)) {
        lock = lockValue
      } else if (typeof lockValue === 'string') {
        lock = [lockValue]
      }
    }
  }

  if (query.returnUrl && typeof query.returnUrl === 'string') {
    returnUrl = query.returnUrl
  }

  if (query.parentResource && typeof query.parentResource === 'string') {
    parentResource = query.parentResource
  }

  if (query.parentId && typeof query.parentId === 'string') {
    parentId = query.parentId
  }

  return { prefill, lock, returnUrl, parentResource, parentId }
}
