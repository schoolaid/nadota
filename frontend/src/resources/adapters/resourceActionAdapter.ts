import { markRaw, type Component } from 'vue'
import type { ApiAction } from '@/modules/nadota/types/ActionTypes'
import type { ShowAction } from '@/modules/nadota/types/ShowViewConfig'
import type { TableAction } from '@/modules/nadota/types/IndexViewConfig'
import type { Resource } from '../interfaces/Resource'
import {
  Play,
  Send,
  Download,
  Upload,
  Trash2,
  RefreshCw,
  Mail,
  FileText,
  Settings,
  Zap
} from 'lucide-vue-next'

/**
 * Mapeo de nombres de iconos a componentes de lucide
 */
const ICON_MAP: Record<string, Component> = {
  play: Play,
  send: Send,
  download: Download,
  upload: Upload,
  trash: Trash2,
  delete: Trash2,
  refresh: RefreshCw,
  mail: Mail,
  email: Mail,
  file: FileText,
  document: FileText,
  settings: Settings,
  default: Zap
}

/**
 * Obtener icono para una acción
 */
function getActionIcon(action: ApiAction): Component | undefined {
  if (!action.icon) {
    // Icono por defecto para acciones destructivas
    if (action.destructive) {
      return markRaw(Trash2)
    }
    return markRaw(ICON_MAP.default)
  }

  const iconName = action.icon.toLowerCase()
  const icon = ICON_MAP[iconName]

  return icon ? markRaw(icon) : markRaw(ICON_MAP.default)
}

/**
 * Opciones para el adapter
 */
export interface ApiActionAdapterOptions {
  /**
   * Callback para abrir el dialog de formulario
   */
  onOpenDialog: (action: ApiAction) => void

  /**
   * Callback para ejecutar acción directamente (sin formulario)
   */
  onExecute: (action: ApiAction, resourceId: string | number) => Promise<void>
}

/**
 * Convierte una ApiAction a ShowAction para usar en ShowView
 *
 * @param apiAction - Acción de la API
 * @param options - Opciones del adapter
 * @returns ShowAction compatible con ShowView
 *
 * @example
 * ```ts
 * const showAction = apiActionToShowAction(apiAction, {
 *   onOpenDialog: (action) => openActionDialog(action),
 *   onExecute: async (action, id) => await executeAction(action, [id])
 * })
 * ```
 */
export function apiActionToShowAction(
  apiAction: ApiAction,
  options: ApiActionAdapterOptions
): ShowAction<Resource> {
  const { onOpenDialog, onExecute } = options
  const hasFields = apiAction.fields && apiAction.fields.length > 0
  const hasCustomComponent = !!apiAction.component
  const needsConfirmation = apiAction.confirmText !== null
  const needsDialog = hasFields || needsConfirmation || hasCustomComponent

  return {
    id: `api-action-${apiAction.key}`,
    label: apiAction.name,
    icon: getActionIcon(apiAction),
    variant: apiAction.destructive ? 'destructive' : 'outline',

    // Las acciones de API siempre son visibles en detail si showOnDetail es true
    visible: apiAction.showOnDetail,

    // Handler: abre dialog si tiene campos, componente o confirmación
    handler: async (item: Resource) => {
      if (needsDialog) {
        onOpenDialog(apiAction)
      } else {
        // Ejecutar directamente sin confirmación
        await onExecute(apiAction, item.id)
      }
    },

    // Solo usamos confirm del ShowAction si NO tiene campos y NO necesita dialog
    // En ese caso el dialog de la API se maneja por ShowActionFormDialog
    confirm: undefined
  }
}

/**
 * Convierte múltiples ApiActions a ShowActions
 *
 * @param apiActions - Array de acciones de la API
 * @param options - Opciones del adapter
 * @returns Array de ShowActions
 */
export function apiActionsToShowActions(
  apiActions: ApiAction[],
  options: ApiActionAdapterOptions
): ShowAction<Resource>[] {
  return apiActions
    .filter(action => action.showOnDetail)
    .map(action => apiActionToShowAction(action, options))
}

/**
 * Filtra acciones para contexto de index
 */
export function filterIndexActions(actions: ApiAction[]): ApiAction[] {
  return actions.filter(action => action.showOnIndex)
}

/**
 * Filtra acciones para contexto de detail
 */
export function filterDetailActions(actions: ApiAction[]): ApiAction[] {
  return actions.filter(action => action.showOnDetail)
}

/**
 * Agrupa acciones por tipo (standalone, destructive, normal)
 */
export function groupActionsByType(actions: ApiAction[]): {
  standalone: ApiAction[]
  destructive: ApiAction[]
  normal: ApiAction[]
} {
  return {
    standalone: actions.filter(a => a.standalone),
    destructive: actions.filter(a => a.destructive && !a.standalone),
    normal: actions.filter(a => !a.destructive && !a.standalone)
  }
}

// ============================================================================
// TableAction Adapters (para IndexView)
// ============================================================================

/**
 * Opciones para el adapter de TableAction
 */
export interface ApiActionToTableActionOptions {
  /**
   * Callback para abrir el dialog de formulario (para una acción)
   */
  onOpenDialog: (action: ApiAction, items: Resource[]) => void

  /**
   * Callback para ejecutar acción directamente (sin formulario)
   */
  onExecute: (action: ApiAction, items: Resource[]) => Promise<void>
}

/**
 * Convierte una ApiAction a TableAction para usar en IndexView (row action)
 *
 * @param apiAction - Acción de la API
 * @param options - Opciones del adapter
 * @returns TableAction compatible con IndexView
 *
 * @example
 * ```ts
 * const tableAction = apiActionToTableAction(apiAction, {
 *   onOpenDialog: (action, items) => openActionDialog(action, items),
 *   onExecute: async (action, items) => await executeAction(action, items)
 * })
 * ```
 */
export function apiActionToTableAction(
  apiAction: ApiAction,
  options: ApiActionToTableActionOptions
): TableAction<Resource> {
  const { onOpenDialog, onExecute } = options
  const hasFields = apiAction.fields && apiAction.fields.length > 0
  const hasCustomComponent = !!apiAction.component
  const needsConfirmation = apiAction.confirmText !== null
  const needsDialog = hasFields || needsConfirmation || hasCustomComponent

  return {
    id: `api-action-${apiAction.key}`,
    label: apiAction.name,
    icon: getActionIcon(apiAction),
    variant: apiAction.destructive ? 'destructive' : 'default',

    // Visible si showOnIndex es true
    visible: apiAction.showOnIndex,

    // Handler: abre dialog si tiene campos, componente o confirmación
    handler: async (item: Resource | Resource[]) => {
      const items = Array.isArray(item) ? item : [item]

      if (needsDialog) {
        onOpenDialog(apiAction, items)
      } else {
        // Ejecutar directamente sin confirmación
        await onExecute(apiAction, items)
      }
    },

    // No usar confirm nativo, manejamos por dialog propio
    confirm: undefined
  }
}

/**
 * Convierte una ApiAction a TableAction para bulk actions
 *
 * @param apiAction - Acción de la API
 * @param options - Opciones del adapter
 * @returns TableAction compatible con bulk actions
 */
export function apiActionToBulkAction(
  apiAction: ApiAction,
  options: ApiActionToTableActionOptions
): TableAction<Resource> {
  const { onOpenDialog, onExecute } = options
  const hasFields = apiAction.fields && apiAction.fields.length > 0
  const hasCustomComponent = !!apiAction.component
  const needsConfirmation = apiAction.confirmText !== null
  const needsDialog = hasFields || needsConfirmation || hasCustomComponent

  return {
    id: `api-bulk-${apiAction.key}`,
    label: apiAction.name,
    icon: getActionIcon(apiAction),
    variant: apiAction.destructive ? 'destructive' : 'default',

    // Visible si showOnIndex es true
    visible: apiAction.showOnIndex,

    // Handler para múltiples items
    handler: async (items: Resource | Resource[]) => {
      const itemsArray = Array.isArray(items) ? items : [items]

      if (needsDialog) {
        onOpenDialog(apiAction, itemsArray)
      } else {
        // Ejecutar directamente sin confirmación
        await onExecute(apiAction, itemsArray)
      }
    },

    // No usar confirm nativo
    confirm: undefined
  }
}

/**
 * Convierte múltiples ApiActions a TableActions para row actions
 *
 * @param apiActions - Array de acciones de la API
 * @param options - Opciones del adapter
 * @returns Array de TableActions
 */
export function apiActionsToTableActions(
  apiActions: ApiAction[],
  options: ApiActionToTableActionOptions
): TableAction<Resource>[] {
  return apiActions
    .filter(action => action.showOnIndex && !action.standalone)
    .map(action => apiActionToTableAction(action, options))
}

/**
 * Convierte múltiples ApiActions a bulk actions
 * Solo incluye acciones que NO son standalone (requieren selección)
 *
 * @param apiActions - Array de acciones de la API
 * @param options - Opciones del adapter
 * @returns Array de TableActions para bulk
 */
export function apiActionsToBulkActions(
  apiActions: ApiAction[],
  options: ApiActionToTableActionOptions
): TableAction<Resource>[] {
  return apiActions
    .filter(action => action.showOnIndex && !action.standalone)
    .map(action => apiActionToBulkAction(action, options))
}

/**
 * Obtiene acciones standalone (se pueden ejecutar sin seleccionar recursos)
 *
 * @param apiActions - Array de acciones de la API
 * @param options - Opciones del adapter
 * @returns Array de TableActions standalone
 */
export function getStandaloneActions(
  apiActions: ApiAction[],
  options: ApiActionToTableActionOptions
): TableAction<Resource>[] {
  return apiActions
    .filter(action => action.showOnIndex && action.standalone)
    .map(action => apiActionToTableAction(action, options))
}
