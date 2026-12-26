import { computed, ref, markRaw, type Ref, type ComputedRef } from 'vue'
import { useRouter } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { refusalOptions } from '@/modules/nadota/utils/noticeOptions'
import { resolveErrorHandling } from '@/modules/nadota/runtime'
import { apiErrorDetail } from '../../../utils/errorHandler'
import { Edit, Trash2, RotateCcw, Trash } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import type { BaseRepository } from '../../../interfaces'
import type { ShowAction, ShowViewConfig } from '../../../types/ShowViewConfig'

/**
 * Opciones para useShowCrudActions
 */
interface UseShowCrudActionsOptions<T extends { id: string | number }> {
  /**
   * Repository con métodos CRUD
   */
  repository: ComputedRef<Pick<BaseRepository<T>, 'delete' | 'restore' | 'forceDelete' | 'queryKey' | 'modelKey'>>

  /**
   * Item actual
   */
  item: Ref<T | undefined>

  /**
   * Configuración de la vista
   */
  config: ComputedRef<ShowViewConfig<T>>

  /**
   * Callback para refrescar datos
   */
  refetch: () => void
}

/**
 * Helpers por defecto para determinar estado del item
 */
function defaultIsDeleted<T>(item: T): boolean {
  const anyItem = item as Record<string, unknown>
  return !!(anyItem.deletedAt || anyItem.deleted_at)
}

function defaultGetPermissions<T>(item: T): {
  update?: boolean
  delete?: boolean
  restore?: boolean
  forceDelete?: boolean
} | undefined {
  const anyItem = item as Record<string, unknown>
  return anyItem.permissions as {
    update?: boolean
    delete?: boolean
    restore?: boolean
    forceDelete?: boolean
  } | undefined
}

/**
 * Composable para generar acciones CRUD automáticas basadas en el repository
 *
 * @example
 * ```ts
 * const { crudActions, executingAction } = useShowCrudActions({
 *   repository: computed(() => myRepository),
 *   item: item,
 *   config: viewConfig,
 *   refetch,
 * })
 * ```
 */
export function useShowCrudActions<T extends { id: string | number }>(
  options: UseShowCrudActionsOptions<T>
) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { t } = useI18n()

  /**
   * ID de la acción que se está ejecutando
   */
  const executingAction = ref<string | null>(null)

  /**
   * El motivo de una negativa (un 4xx: «el emisor por defecto no se puede eliminar»), no el texto de
   * axios («Request failed with status code 422»); un 5xx o un error sin motivo, el genérico.
   */
  const failureDescription = (error: unknown): string => apiErrorDetail(error) ?? t('nadota.unexpectedErrorOccurred')

  /**
   * Helpers para estado del item
   */
  const isDeleted = computed(() => {
    if (!options.item.value) return false
    const checker = options.config.value.isDeleted || defaultIsDeleted
    return checker(options.item.value)
  })

  const permissions = computed(() => {
    if (!options.item.value) return undefined
    const getter = options.config.value.getPermissions || defaultGetPermissions
    return getter(options.item.value)
  })

  /**
   * Configuración de CRUD normalizada
   */
  const crudConfig = computed(() => options.config.value.crudActions)

  /**
   * Verifica si una acción está habilitada
   */
  function isActionEnabled(
    actionConfig: boolean | { enabled?: boolean } | undefined,
    defaultValue: boolean
  ): boolean {
    if (actionConfig === undefined) return defaultValue
    if (typeof actionConfig === 'boolean') return actionConfig
    return actionConfig.enabled !== false
  }

  /**
   * Invalida queries relacionadas
   */
  async function invalidateQueries() {
    const repo = options.repository.value
    if (repo.queryKey) {
      await queryClient.invalidateQueries({ queryKey: repo.queryKey() })
    }
  }

  /**
   * Acción de editar
   */
  const editAction = computed<ShowAction<T> | null>(() => {
    if (!crudConfig.value) return null

    const editConfig = crudConfig.value.edit
    if (!isActionEnabled(editConfig, true)) return null
    if (!permissions.value?.update) return null

    const config = typeof editConfig === 'object' ? editConfig : {}

    return {
      id: 'edit',
      label: config.label || t('nadota.common.edit'),
      icon: markRaw(Edit),
      variant: 'outline',
      // Navega al formulario: el toast «Acción completada» sobraba
      silent: true,
      handler: async (item) => {
        if (config.onEdit) {
          await config.onEdit(item)
        } else if (config.route) {
          const route = typeof config.route === 'function' ? config.route(item) : config.route
          router.push(route)
        }
      },
    }
  })

  /**
   * Acción de eliminar (soft delete)
   */
  const deleteAction = computed<ShowAction<T> | null>(() => {
    if (!crudConfig.value) return null
    if (!options.repository.value.delete) return null

    const deleteConfig = crudConfig.value.delete
    if (!isActionEnabled(deleteConfig, true)) return null
    if (!permissions.value?.delete) return null
    if (isDeleted.value) return null // No mostrar si ya está eliminado

    const config = typeof deleteConfig === 'object' ? deleteConfig : {}
    const callbacks = crudConfig.value.callbacks

    return {
      id: 'delete',
      label: config.label || t('nadota.common.delete'),
      icon: markRaw(Trash2),
      variant: 'destructive',
      confirm: {
        title: config.confirmTitle || t('nadota.deleteWarning'),
        description: config.confirmDescription || t('nadota.canNotBeUndone'),
        confirmText: t('nadota.common.delete'),
        cancelText: t('nadota.common.cancel'),
      },
      handler: async (item) => {
        try {
          // Before callback
          if (callbacks?.beforeDelete) {
            const shouldContinue = await callbacks.beforeDelete(item)
            if (!shouldContinue) return
          }

          executingAction.value = 'delete'
          await options.repository.value.delete!(item.id)

          toast.success(t('nadota.recordDeleted'))

          // Invalidar cache y refrescar
          await invalidateQueries()
          options.refetch()

          // Success callback
          if (callbacks?.onDeleteSuccess) {
            await callbacks.onDeleteSuccess(item)
          }
        } catch (error) {
          console.error('Error deleting item:', error)
          const handling = resolveErrorHandling(error, 'delete')
          if (!handling.handled) {
            toast.error(t('nadota.errorDeleting'), refusalOptions(t('nadota.errorDeleting'), {
              description: failureDescription(error),
              ...handling.toast,
            }))
          }

          if (callbacks?.onDeleteError) {
            callbacks.onDeleteError(error, item)
          }
        } finally {
          executingAction.value = null
        }
      },
    }
  })

  /**
   * Acción de restaurar
   */
  const restoreAction = computed<ShowAction<T> | null>(() => {
    if (!crudConfig.value) return null
    if (!options.repository.value.restore) return null

    const restoreConfig = crudConfig.value.restore
    if (!isActionEnabled(restoreConfig, true)) return null
    if (!permissions.value?.restore) return null
    if (!isDeleted.value) return null // Solo mostrar si está eliminado

    const config = typeof restoreConfig === 'object' ? restoreConfig : {}
    const callbacks = crudConfig.value.callbacks

    return {
      id: 'restore',
      label: config.label || t('nadota.common.restore'),
      icon: markRaw(RotateCcw),
      variant: 'outline',
      confirm: {
        title: config.confirmTitle || t('nadota.restoreWarning'),
        description: config.confirmDescription || t('nadota.recordWillBeRestored'),
        confirmText: t('nadota.common.restore'),
        cancelText: t('nadota.common.cancel'),
      },
      handler: async (item) => {
        try {
          if (callbacks?.beforeRestore) {
            const shouldContinue = await callbacks.beforeRestore(item)
            if (!shouldContinue) return
          }

          executingAction.value = 'restore'
          const response = await options.repository.value.restore!(item.id)

          toast.success(t('nadota.restoreSuccessful'))

          await invalidateQueries()
          options.refetch()

          if (callbacks?.onRestoreSuccess) {
            await callbacks.onRestoreSuccess(item, response?.data?.data ?? null)
          }
        } catch (error) {
          console.error('Error restoring item:', error)
          const handling = resolveErrorHandling(error, 'delete')
          if (!handling.handled) {
            toast.error(t('nadota.errorRestoring'), refusalOptions(t('nadota.errorRestoring'), {
              description: failureDescription(error),
              ...handling.toast,
            }))
          }

          if (callbacks?.onRestoreError) {
            callbacks.onRestoreError(error, item)
          }
        } finally {
          executingAction.value = null
        }
      },
    }
  })

  /**
   * Acción de eliminar permanentemente
   */
  const forceDeleteAction = computed<ShowAction<T> | null>(() => {
    if (!crudConfig.value) return null
    if (!options.repository.value.forceDelete) return null

    const forceDeleteConfig = crudConfig.value.forceDelete
    if (!isActionEnabled(forceDeleteConfig, true)) return null
    if (!permissions.value?.forceDelete) return null
    if (!isDeleted.value) return null // Solo mostrar si está eliminado

    const config = typeof forceDeleteConfig === 'object' ? forceDeleteConfig : {}
    const callbacks = crudConfig.value.callbacks

    return {
      id: 'forceDelete',
      label: config.label || t('nadota.deletePermanently'),
      icon: markRaw(Trash),
      variant: 'destructive',
      confirm: {
        title: config.confirmTitle || t('nadota.deletePermanentlyWarning'),
        description: config.confirmDescription || t('nadota.deletePermanentlyDescription'),
        confirmText: t('nadota.deletePermanently'),
        cancelText: t('nadota.common.cancel'),
      },
      handler: async (item) => {
        try {
          if (callbacks?.beforeForceDelete) {
            const shouldContinue = await callbacks.beforeForceDelete(item)
            if (!shouldContinue) return
          }

          executingAction.value = 'forceDelete'
          await options.repository.value.forceDelete!(item.id)

          toast.success(t('nadota.deletePermanentlySuccessful'))

          await invalidateQueries()

          if (callbacks?.onForceDeleteSuccess) {
            await callbacks.onForceDeleteSuccess(item)
          }
        } catch (error) {
          console.error('Error force deleting item:', error)
          const handling = resolveErrorHandling(error, 'delete')
          if (!handling.handled) {
            toast.error(t('nadota.errorPermanentlyDeleting'), refusalOptions(t('nadota.errorPermanentlyDeleting'), {
              description: failureDescription(error),
              ...handling.toast,
            }))
          }

          if (callbacks?.onForceDeleteError) {
            callbacks.onForceDeleteError(error, item)
          }
        } finally {
          executingAction.value = null
        }
      },
    }
  })

  /**
   * Todas las acciones CRUD generadas
   */
  const crudActions = computed<ShowAction<T>[]>(() => {
    const actions: ShowAction<T>[] = []

    if (editAction.value) actions.push(editAction.value)
    if (deleteAction.value) actions.push(deleteAction.value)
    if (restoreAction.value) actions.push(restoreAction.value)
    if (forceDeleteAction.value) actions.push(forceDeleteAction.value)

    return actions
  })

  /**
   * Verifica si hay alguna acción CRUD ejecutándose
   */
  const isExecuting = computed(() => executingAction.value !== null)

  return {
    // Acciones
    crudActions,
    editAction,
    deleteAction,
    restoreAction,
    forceDeleteAction, 

    // Estado
    executingAction,
    isExecuting,
    isDeleted,
    permissions,
  }
}
