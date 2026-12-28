import type { FieldConfig } from './FieldConfig'
import type { ActionResponse } from './ActionTypes'
import type { Component } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import type { AnyCreateContext, AttachmentConfig } from './RelationTypes'

/**
 * URLs disponibles para operaciones de relación paginada
 */
export interface PaginatedRelationUrls {
  /**
   * URL para obtener opciones (para select en formularios)
   */
  options?: string

  /**
   * URL para obtener items disponibles para adjuntar
   * GET /{resource}/resource/{id}/attachable/{field}
   */
  attachable?: string

  /**
   * URL para adjuntar elementos a la relación
   * POST /{resource}/resource/{id}/attach/{field}
   */
  attach?: string

  /**
   * URL para desvincular elementos de la relación
   * POST /{resource}/resource/{id}/detach/{field}
   */
  detach?: string

  /**
   * URL para sincronizar elementos
   * POST /{resource}/resource/{id}/sync/{field}
   */
  sync?: string

  /**
   * URL para obtener los datos paginados de la relación
   */
  paginationUrl: string
}

/**
 * Configuración de paginación para campos de relación
 */
export interface PaginatedRelationConfig {
  /**
   * Si la relación está paginada
   */
  paginated: boolean

  /**
   * Límite de elementos por página
   */
  limit?: number

  /**
   * Campo por el cual ordenar
   */
  orderBy?: string | null

  /**
   * Dirección del ordenamiento
   */
  orderDirection?: 'asc' | 'desc'

  /**
   * Tipo de relación (belongsToMany, hasMany, etc.)
   */
  relationType: string

  /**
   * Nombre del recurso relacionado
   */
  resource: string

  /**
   * Columnas pivot adicionales
   */
  pivotColumns?: string[]

  /**
   * Si incluye datos de pivot
   */
  withPivot?: boolean

  /**
   * Si incluye timestamps de pivot
   */
  withTimestamps?: boolean

  /**
   * URLs para operaciones de la relación
   */
  urls: PaginatedRelationUrls

  /**
   * Contexto para crear items relacionados
   * Incluye prefill, lock, returnUrl, etc.
   */
  createContext?: AnyCreateContext

  /**
   * Si puede crear nuevos items relacionados
   */
  canCreate?: boolean

  /**
   * Configuración de attachment para relaciones
   */
  attachment?: AttachmentConfig
}

/**
 * Item de una relación paginada (estructura de la API)
 */
export interface PaginatedRelationItem {
  /**
   * ID del item
   */
  id: number | string

  /**
   * Label del item
   */
  label?: string

  /**
   * Recurso del item
   */
  resource?: string

  /**
   * Atributos del item
   */
  attributes?: Array<{
    label: string
    attribute: string
    key: string
    type: string
    component: string
    value: unknown
    props?: Record<string, unknown>
    showOnIndex?: boolean
  }>

  /**
   * Fecha de eliminación (soft delete)
   */
  deletedAt?: string | null

  /**
   * Permisos del item
   */
  permissions?: {
    view?: boolean
    update?: boolean
    delete?: boolean
    forceDelete?: boolean
    restore?: boolean
    attach?: boolean
    detach?: boolean
  }

  /**
   * Datos de pivot (para belongsToMany)
   */
  pivot?: Record<string, unknown>
}

/**
 * Configuración de un campo pivot
 */
export interface PivotFieldConfig {
  /**
   * Label del campo
   */
  label: string

  /**
   * Nombre del atributo
   */
  attribute: string

  /**
   * Key del campo
   */
  key: string

  /**
   * Tipo del campo
   */
  type: string

  /**
   * Componente a usar
   */
  component: string

  /**
   * Props adicionales del componente
   */
  props?: Record<string, unknown>
}

/**
 * Respuesta paginada de la API para relaciones
 */
export interface PaginatedRelationResponse {
  data: PaginatedRelationItem[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number
    to: number
    resource: string
    relation_type: string
    has_pivot: boolean
    /**
     * Columnas pivot disponibles
     */
    pivotColumns?: string[]
  }
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  /**
   * Configuración de campos pivot (si la relación tiene pivot)
   */
  pivotFields?: PivotFieldConfig[]
}

/**
 * Configuración de una acción en la vista show
 *
 * @template T - Tipo del item sobre el que se ejecuta la acción
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ShowAction<T = any> {
  /**
   * Identificador único de la acción
   */
  id: string

  /**
   * Label de la acción
   */
  label: string

  /**
   * Ícono (componente de lucide-vue-next o similar)
   */
  icon?: Component

  /**
   * Variante del botón
   */
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'

  /**
   * Si la acción está visible (puede ser función)
   */
  visible?: boolean | ((item: T) => boolean)

  /**
   * Si la acción está deshabilitada (puede ser función)
   */
  disabled?: boolean | ((item: T) => boolean)

  /**
   * Handler de la acción.
   * Si devuelve lo que contestó el servidor y es un `danger`, no se avisa que se completó.
   */
  handler: (item: T) => void | ActionResponse | Promise<void | ActionResponse>

  /**
   * Si requiere confirmación
   */
  confirm?: {
    title: string
    description: string
    confirmText?: string
    cancelText?: string
  }

  /**
   * Si es true, no muestra toast de éxito al completar la acción
   * Útil para acciones que solo abren un dialog
   * @default false
   */
  silent?: boolean
}

/**
 * Configuración de un campo para la vista show
 */
export interface ShowFieldConfig extends FieldConfig {
  /**
   * Ancho del campo en el grid (1-12 o 'full')
   * @default 6
   */
  span?: number | 'full'

  /**
   * Clase CSS adicional para el campo
   */
  className?: string

  /**
   * Configuración de paginación para campos de relación
   * Si está presente y paginated es true, el campo se renderiza como tabla paginada
   */
  paginatedRelation?: PaginatedRelationConfig

  /**
   * Campos pivot para relaciones belongsToMany
   * Vienen directamente del campo de la API
   */
  pivotFields?: PivotFieldConfig[]
}

/**
 * Configuración de una sección en la vista show
 */
export interface ShowSection {
  /**
   * Identificador único de la sección
   */
  id: string

  /**
   * Título de la sección
   */
  title?: string

  /**
   * Descripción de la sección
   */
  description?: string

  /**
   * Ícono de la sección
   */
  icon?: Component

  /**
   * Campos de la sección
   */
  fields: ShowFieldConfig[]

  /**
   * Si la sección es colapsable
   * @default false
   */
  collapsible?: boolean

  /**
   * Si la sección está colapsada por defecto
   * @default false
   */
  defaultCollapsed?: boolean

  /**
   * Clase CSS adicional para la sección
   */
  className?: string
}

/**
 * Configuración del botón de retorno
 */
export interface BackButtonConfig {
  /**
   * Ruta de destino (vue-router RouteLocationRaw)
   */
  to: RouteLocationRaw

  /**
   * Texto del botón
   * @default 'Volver'
   */
  text?: string

  /**
   * Si mostrar el botón
   * @default true
   */
  show?: boolean
}

/**
 * Callbacks para acciones CRUD
 */
export interface CrudActionCallbacks<T> {
  /**
   * Callback antes de ejecutar delete
   * Retorna false para cancelar la acción
   */
  beforeDelete?: (item: T) => boolean | Promise<boolean>

  /**
   * Callback después de delete exitoso
   */
  onDeleteSuccess?: (item: T) => void | Promise<void>

  /**
   * Callback en error de delete
   */
  onDeleteError?: (error: unknown, item: T) => void

  /**
   * Callback antes de ejecutar restore
   */
  beforeRestore?: (item: T) => boolean | Promise<boolean>

  /**
   * Callback después de restore exitoso. `restored`: el registro que devolvió el servidor (`data` de
   * la respuesta), `null` si no vino.
   */
  onRestoreSuccess?: (item: T, restored: T | null) => void | Promise<void>

  /**
   * Callback en error de restore
   */
  onRestoreError?: (error: unknown, item: T) => void

  /**
   * Callback antes de ejecutar forceDelete
   */
  beforeForceDelete?: (item: T) => boolean | Promise<boolean>

  /**
   * Callback después de forceDelete exitoso
   */
  onForceDeleteSuccess?: (item: T) => void | Promise<void>

  /**
   * Callback en error de forceDelete
   */
  onForceDeleteError?: (error: unknown, item: T) => void
}

/**
 * Configuración de acciones CRUD automáticas
 */
export interface CrudActionsConfig<T> {
  /**
   * Habilitar acción de editar
   * @default true (si el item tiene permisos)
   */
  edit?: boolean | {
    enabled?: boolean
    label?: string
    /**
     * Ruta de destino para editar
     * Si no se provee, se usa el callback onEdit
     */
    route?: RouteLocationRaw | ((item: T) => RouteLocationRaw)
    /**
     * Callback personalizado para editar
     */
    onEdit?: (item: T) => void | Promise<void>
  }

  /**
   * Habilitar acción de eliminar (soft delete)
   * @default true (si el item tiene permisos y no está eliminado)
   */
  delete?: boolean | {
    enabled?: boolean
    label?: string
    confirmTitle?: string
    confirmDescription?: string
  }

  /**
   * Habilitar acción de restaurar
   * @default true (si el item tiene permisos y está eliminado)
   */
  restore?: boolean | {
    enabled?: boolean
    label?: string
    confirmTitle?: string
    confirmDescription?: string
  }

  /**
   * Habilitar acción de eliminar permanentemente
   * @default true (si el item tiene permisos y está eliminado)
   */
  forceDelete?: boolean | {
    enabled?: boolean
    label?: string
    confirmTitle?: string
    confirmDescription?: string
  }

  /**
   * Callbacks para las acciones
   */
  callbacks?: CrudActionCallbacks<T>
}

/**
 * Configuración completa para ShowView
 *
 * @template T - Tipo del item a mostrar
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ShowViewConfig<T = any> {
  /**
   * Campos a mostrar (modo simple sin secciones)
   */
  fields?: ShowFieldConfig[]

  /**
   * Secciones con campos agrupados (modo avanzado)
   */
  sections?: ShowSection[]

  /**
   * Acciones disponibles para el item
   */
  actions?: ShowAction<T>[]

  /**
   * Título de la vista (puede ser función para usar datos del item)
   */
  title?: string | ((item: T) => string)

  /**
   * Subtítulo de la vista
   */
  subtitle?: string | ((item: T) => string)

  /**
   * Si se muestra el header con título y acciones
   * @default true
   */
  showHeader?: boolean

  /**
   * Si se muestra el loader skeleton
   * @default true
   */
  showLoader?: boolean

  /**
   * Número de columnas del grid
   * @default 12
   */
  gridColumns?: number

  /**
   * Gap entre campos
   * @default 'md'
   */
  gap?: 'sm' | 'md' | 'lg'

  /**
   * Clase CSS adicional para la vista
   */
  className?: string

  /**
   * Mensaje cuando no hay datos
   */
  emptyMessage?: string

  /**
   * Configuración del botón de retorno
   * Puede ser:
   * - RouteLocationRaw: solo la ruta
   * - BackButtonConfig: configuración completa
   * - false: no mostrar botón
   */
  backButton?: RouteLocationRaw | BackButtonConfig | false

  /**
   * Configuración de acciones CRUD automáticas
   * Si se provee, genera acciones basadas en el repository
   * Las acciones se mostrarán según los permisos del item
   */
  crudActions?: CrudActionsConfig<T>

  /**
   * Función para determinar si el item está eliminado (soft deleted)
   * Por defecto busca `deletedAt` o `deleted_at`
   */
  isDeleted?: (item: T) => boolean

  /**
   * Función para obtener permisos del item
   * Por defecto busca `permissions` en el item
   */
  getPermissions?: (item: T) => {
    update?: boolean
    delete?: boolean
    restore?: boolean
    forceDelete?: boolean
  } | undefined

  /**
   * Función para extraer campos dinámicamente del item
   * Útil cuando los campos vienen como parte del item (ej: Resource.attributes)
   * Si se provee, tiene prioridad sobre `fields` estáticos
   */
  fieldsAdapter?: (item: T) => ShowFieldConfig[]

  /**
   * Función para extraer el título dinámicamente del item
   * Alternativa a `title` cuando el título viene como propiedad del item
   */
  titleAdapter?: (item: T) => string

  /**
   * Función para extraer relaciones paginadas dinámicamente del item
   * Útil cuando los campos paginados vienen como parte del item
   */
  paginatedRelationsAdapter?: (item: T) => ShowFieldConfig[]

  /**
   * Función para extraer secciones dinámicamente del item
   * Útil cuando las secciones se definen en la API y los campos vienen del item
   * Si se provee, tiene prioridad sobre `sections` estáticas
   */
  sectionsAdapter?: (item: T) => ShowSection[]

  /**
   * URL para obtener el historial de cambios (action events)
   * Si se provee, se muestra el componente ShowActionEvents
   */
  actionEventsUrl?: string | null

  /**
   * Función para extraer la URL de action events dinámicamente del item
   * Útil cuando la URL viene como propiedad del item
   */
  actionEventsUrlAdapter?: (item: T) => string | null | undefined

  /**
   * Ancho del card de detalle
   * Viene de la API en /config o /info como detailCardWidth
   * @default '4xl'
   */
  detailCardWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full'

  /**
   * Función para extraer el ancho del card dinámicamente del item
   */
  detailCardWidthAdapter?: (item: T) => 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full' | undefined

  /**
   * Si el card principal es colapsable
   * @default false
   */
  mainCardCollapsible?: boolean

  /**
   * Si la vista que monta el ShowView pinta algo debajo de él (p. ej. `ItemShow` con el panel de
   * alérgenos). El card principal solo se deja plegar si hay contenido debajo.
   */
  hasContentBelow?: boolean

  /**
   * Si el card principal está colapsado por defecto
   * Solo aplica si mainCardCollapsible es true
   * @default false
   */
  mainCardDefaultCollapsed?: boolean

  /**
   * Título del card principal (mostrado en el trigger del collapsible)
   * Si no se provee, se usa el título de la vista
   */
  mainCardTitle?: string | ((item: T) => string)
}
