import type { ResourceFieldConfig } from './ResourceFieldConfig'
import type { ResourceFilter } from './ResourceFilter'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'

/**
 * Configuración de búsqueda global del recurso
 */
export interface ResourceSearchMeta {
  /**
   * Key del parámetro de búsqueda a enviar a la API
   * @example 'globalSearch'
   */
  key: string

  /**
   * Si la búsqueda está habilitada
   */
  enabled: boolean
}

/**
 * Configuración de selección de filas
 */
export interface ResourceSelectionMeta {
  /**
   * Si muestra checkbox en cada fila
   * @default false
   */
  showRowCheckbox: boolean

  /**
   * Si muestra checkbox "seleccionar todos" en el header
   * @default false
   */
  showSelectAll: boolean
}

/**
 * Configuración del recurso (antes "info")
 * Viene del endpoint GET /nadota-api/{resource}/resource/config
 */
export interface ResourceMeta {
  /**
   * Clave única del recurso
   */
  key: string

  /**
   * Etiqueta/título del recurso
   */
  label: string

  /**
   * Título del recurso como clave i18n (p. ej. `billResource.title`). Es lo que la API manda
   * hoy en lugar de `label`.
   */
  title?: string

  /**
   * Descripción del recurso (opcional)
   */
  description?: string

  /**
   * Si el usuario puede crear nuevos registros
   */
  canCreate: boolean

  /**
   * Si el recurso soporta soft deletes (habilita el filtro withTrashed
   * y las acciones restore / forceDelete).
   * Nombre tal cual lo envía la API en GET /nadota-api/{resource}/resource/config
   */
  allowedSoftDeletes: boolean

  /**
   * Items por página por defecto
   */
  perPage: number

  /**
   * Opciones permitidas para items por página
   */
  allowedPerPage: number[]

  /**
   * Componentes personalizados para cada vista
   */
  components?: {
    index?: string
    show?: string
    create?: string
    update?: string
    delete?: string
  }

  /**
   * Configuración de búsqueda global
   */
  search?: ResourceSearchMeta

  /**
   * Configuración de selección de filas
   */
  selection?: ResourceSelectionMeta

  /**
   * URL base para obtener el historial de cambios (action events)
   * Se construye como: `${actionEventsUrl}/${resourceId}/action-events`
   * @example "/nadota-api/students/resource"
   */
  actionEventsUrl?: string | null

  /**
   * Ancho del card de detalle en ShowView
   * @example "full", "4xl", "2xl"
   */
  detailCardWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full'

  /**
   * Configuración del card principal de detalle
   */
  mainCard?: {
    /**
     * Si el card es colapsable
     * @default false
     */
    collapsible?: boolean

    /**
     * Si el card inicia colapsado
     * @default false
     */
    defaultCollapsed?: boolean

    /**
     * Título del card colapsable
     * Si es null, se usa la traducción 'details'
     */
    title?: string | null
  }

  /**
   * Intervalo de polling en segundos para auto-refresh del index
   * Si es > 0, habilita polling automático
   * @example 20
   */
  pollingInterval?: number
}

/**
 * @deprecated Usar ApiAction de @/modules/nadota/types/ActionTypes
 * Mantenida por compatibilidad con código existente
 */
export interface ResourceAction {
  key: string
  label: string
  icon?: string
  confirm?: boolean
  confirmMessage?: string
  destructive?: boolean
  props?: Record<string, unknown>
}

/**
 * Configuración de una sección de campos
 * Define cómo agrupar y mostrar campos en detail, create y update
 */
export interface ResourceSection {
  /**
   * Tipo de sección
   * - "default": campos sin agrupación especial (se muestran directamente)
   * - "section": grupo de campos con título, icono y opciones de colapso
   */
  type: 'default' | 'section'

  /**
   * Título de la sección (solo para type="section")
   * @example "sections.apiIntegration"
   */
  title?: string

  /**
   * Nombre del icono de lucide-vue-next (solo para type="section")
   * @example "Link", "Clock", "Globe"
   */
  icon?: string

  /**
   * Descripción de la sección (opcional)
   */
  description?: string | null

  /**
   * Si la sección se puede colapsar (solo para type="section")
   * @default true
   */
  collapsible?: boolean

  /**
   * Si la sección inicia colapsada (solo para type="section")
   * @default false
   */
  collapsed?: boolean

  /**
   * Keys de los campos que pertenecen a esta sección
   * Deben coincidir con field.key de ResourceFieldConfig
   */
  fieldKeys: string[]
}

/**
 * Configuración de secciones por vista
 */
export interface ResourceSections {
  /**
   * Secciones para la vista de detalle (show)
   */
  detail?: ResourceSection[]

  /**
   * Secciones para la vista de creación
   */
  create?: ResourceSection[]

  /**
   * Secciones para la vista de edición
   */
  update?: ResourceSection[]
}

/**
 * Columna disponible para exportación
 */
export interface ExportColumn {
  /**
   * Key del campo
   */
  key: string

  /**
   * Etiqueta para mostrar
   */
  label: string

  /**
   * Si la columna está seleccionada por defecto
   */
  selected?: boolean
}

/**
 * Formatos de exportación soportados
 */
export type ExportFormatType = 'csv' | 'excel' | 'pdf'

/**
 * Configuración de un formato de exportación
 */
export interface ExportFormat {
  /**
   * Tipo de formato (csv, excel, pdf)
   */
  format: ExportFormatType

  /**
   * Extensión del archivo (csv, xlsx, pdf)
   */
  extension: string
}

/**
 * Configuración de exportación del recurso
 */
export interface ResourceExportConfig {
  /**
   * Si la exportación está habilitada
   */
  enabled: boolean

  /**
   * Formatos de exportación disponibles
   */
  formats: ExportFormat[]

  /**
   * Límite de registros para exportación síncrona
   * Si se supera, se debe usar exportación asíncrona
   */
  syncLimit: number

  /**
   * Keys de columnas seleccionadas por defecto
   * Si se especifica, tiene prioridad sobre column.selected
   */
  defaultColumns?: string[]

  /**
   * Columnas disponibles para exportar
   */
  columns: ExportColumn[]
}

/**
 * Respuesta completa del endpoint GET /nadota-api/{resource}/resource/config
 *
 * Unifica info, fields y filters en una sola request
 */
export interface ResourceConfigResponse {
  /**
   * Metadata del recurso (antes "info")
   */
  resource: ResourceMeta

  /**
   * Configuración de campos
   */
  fields: ResourceFieldConfig[]

  /**
   * Configuración de filtros
   */
  filters: ResourceFilter[]

  /**
   * Acciones disponibles para el recurso
   * Usa ApiAction que tiene soporte completo para fields, confirmación, etc.
   */
  actions?: ApiAction[]

  /**
   * Configuración de secciones para agrupar campos
   * Define cómo se organizan los campos en detail, create y update
   */
  sections?: ResourceSections

  /**
   * Configuración de exportación del recurso
   */
  export?: ResourceExportConfig
}
