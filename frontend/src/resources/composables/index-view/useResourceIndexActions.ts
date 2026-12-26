import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useQueryClient } from '@tanstack/vue-query'
import { useI18n } from 'vue-i18n'
import type { ExternalToast } from 'vue-sonner'
import type { TableAction } from '@/modules/nadota'
import { Eye, Edit, Trash2, RotateCcw, Trash } from 'lucide-vue-next'
import { ApiResourceManagerRepository } from '@/modules/resources/infrastructure/ApiResourceManagerRepository'
import { useNotify } from '@/modules/nadota/composables/utilities/useNotify'
import { refusalOptions } from '@/modules/nadota/utils/noticeOptions'
import { nadotaRestoreConfirmText, notifyNadotaSaved, resolveErrorHandling } from '@/modules/nadota/runtime'
import type { Resource } from '@/modules/resources/interfaces/Resource'
import { resourceActionErrorMessage } from '@/modules/resources/utils/resourceErrorMessage'

/**
 * Composable para las row actions del ResourceIndex
 *
 * Define las acciones disponibles para cada fila de la tabla:
 * - Ver detalles
 * - Editar
 * - Eliminar (soft delete)
 * - Restaurar (si está eliminado)
 * - Eliminar permanentemente
 *
 * @returns Row actions configuradas con handlers y visibilidad condicional
 *
 * @example
 * ```ts
 * const { rowActions } = useResourceIndexActions()
 * ```
 */
export function useResourceIndexActions() {
  const router = useRouter()
  const route = useRoute()
  const toast = useNotify()
  /** No se pudo: el aviso se queda hasta que lo cierren. */
  const refuse = (message: string, options?: ExternalToast) => toast.error(message, refusalOptions(message, options))
  const queryClient = useQueryClient()
  const { t } = useI18n()

  // Obtener el resourceName de la ruta
  const resourceName = computed(() => (route.params.resourceName as string) || 'default')

  /**
   * Invalidar queries del recurso después de mutaciones
   */
  const invalidateResourceQueries = () => {
    // Invalidar la query del index para refrescar la lista
    void queryClient.invalidateQueries({
      queryKey: ['resources', resourceName.value]
    })
  }

  /**
   * Mensaje del toast cuando falla una acción sobre el registro (ver `resourceActionErrorMessage`)
   */
  const getErrorMessage = resourceActionErrorMessage

  /**
   * Row Actions para la tabla
   * Cada acción tiene visibilidad condicional basada en permisos y estado
   */
  const rowActions = computed<TableAction<Resource>[]>(() => {
    return [
      {
        id: 'view',
        label: t('resources.seeDetails'),
        icon: Eye,
        visible: (item) => item.permissions?.view === true,
        handler: (item) => {
          void router.push({
            name: 'resources.show',
            params: { resourceId: item.id.toString() }
          })
        }
      },
      {
        id: 'edit',
        label: t('nadota.common.edit'),
        icon: Edit,
        visible: (item) => item.permissions?.update === true && !item.deletedAt,
        handler: (item) => {
          void router.push({
            name: 'resources.edit',
            params: { resourceId: item.id.toString() }
          })
        }
      },
      {
        id: 'delete',
        label: t('nadota.common.delete'),
        icon: Trash2,
        variant: 'destructive',
        visible: (item) => item.permissions?.delete === true && !item.deletedAt,
        confirm: {
          title: t('resources.deleteResource'),
          description: t('resources.deleteResourceConfirmation'),
          confirmText: t('nadota.common.delete'),
          cancelText: t('nadota.common.cancel')
        },
        handler: async (item) => {
          try {
            await ApiResourceManagerRepository.destroy({
              resourceName: resourceName.value,
              resourceId: item.id,
              params: null
            })
            invalidateResourceQueries()
            toast.success(t('resources.resourceDeletedSuccessfully')) 
          } catch (error) {
            const handling = resolveErrorHandling(error, 'delete')
            if (!handling.handled) refuse(getErrorMessage(error, t('resources.errorDeletingResource')), handling.toast)
            throw error
          }
        }
      },
      {
        id: 'restore',
        label: t('resources.restore'),
        icon: RotateCcw,
        visible: (item) => item.permissions?.restore === true && item.deletedAt !== null,
        confirm: {
          title: t('resources.restoreResource'),
          description: nadotaRestoreConfirmText(resourceName.value) ?? t('resources.restoreResourceConfirmation'),
          confirmText: t('resources.restore'),
          cancelText: t('nadota.common.cancel')
        },
        handler: async (item) => {
          try {
            const restored = await ApiResourceManagerRepository.restore({
              resourceName: resourceName.value,
              resourceId: item.id,
              params: null
            })
            invalidateResourceQueries()
            toast.success(t('resources.resourceRestoredSuccessfully'))
            notifyNadotaSaved(restored?.data ?? null, { resourceName: resourceName.value, operation: 'restore' })
          } catch (error) {
            const handling = resolveErrorHandling(error, 'delete')
            if (!handling.handled) refuse(getErrorMessage(error, t('resources.errorRestoreResource')), handling.toast)
            throw error
          }
        }
      },
      {
        id: 'force-delete',
        label: t('resources.deletePermanently'),
        icon: Trash,
        variant: 'destructive',
        visible: (item) => item.permissions?.forceDelete === true && item.deletedAt !== null,
        confirm: {
          title: t('resources.deletePermanently'),
          description: t('resources.deletePermanentlyConfirmation'),
          confirmText: t('resources.deletePermanently'),
          cancelText: t('nadota.common.cancel')
        },
        handler: async (item) => {
          try {
            await ApiResourceManagerRepository.destroyForce({
              resourceName: resourceName.value,
              resourceId: item.id,
              params: null
            })
            invalidateResourceQueries()
            toast.success(t('resources.resourcePermanentlyDeleted'))
          } catch (error) {
            const handling = resolveErrorHandling(error, 'delete')
            if (!handling.handled) refuse(getErrorMessage(error, t('resources.errorPermanentlyDeletingResource')), handling.toast)
            throw error
          }
        }
      }
    ]
  })

  return {
    rowActions
  }
}
