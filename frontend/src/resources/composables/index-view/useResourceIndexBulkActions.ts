import { computed } from 'vue'
import type { TableAction } from '@/modules/nadota'
import { Eye } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { useI18n } from 'vue-i18n'
import type { Resource } from '@/modules/resources/interfaces/Resource'

/**
 * Composable para las bulk actions del ResourceIndex
 *
 * @returns Bulk actions configuradas con handlers
 *
 * @example
 * ```ts
 * const { bulkActions } = useResourceIndexBulkActions()
 * ```
 */
export function useResourceIndexBulkActions() {
  const { t } = useI18n()
  /**
   * Bulk Actions para la tabla
   * Se ejecutan sobre múltiples items seleccionados
   */
  const bulkActions = computed<TableAction<Resource>[]>(() => {
    return [
      {
        id: 'show-ids',
        label: t('resources.showIds'),
        icon: Eye,
        variant: 'default',
        handler: async (items: Resource[]) => {
          const ids = items.map((item) => item.id)
          toast.info(t('resources.idsSelected'), {
            description: `Total: ${ids.length} items - IDs: ${ids.join(', ')}`
          })
          console.log('IDs seleccionados:', ids)
          console.log('Items completos:', items)
        }
      }
      // Aquí se pueden agregar más bulk actions en el futuro
      // Ejemplo: bulk delete, bulk export, etc.
    ]
  })

  return {
    bulkActions
  }
}

