import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TableAction } from '@/modules/nadota/types/IndexViewConfig'
import { toast } from 'vue-sonner'
import { resolveErrorHandling } from '@/modules/nadota/runtime'
import { actionErrorMessage, wasRefused } from '@/modules/nadota/utils/actionError'
import { freshNoticeId, noticeOptions, showRefusal } from '@/modules/nadota/utils/noticeOptions'

/**
 * Estado de confirmación para actions
 * Usa 'any' internamente porque el estado es dinámico en runtime
 */
interface ConfirmationState {
  open: boolean
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: TableAction<any> | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any | any[] | null
  title: string
  description: string
  confirmText: string
  cancelText: string
  loading: boolean
}

/**
 * Composable para manejar actions en IndexView (row y bulk)
 *
 * @template T - Tipo del item sobre el que se ejecutan las acciones
 *
 * @returns Estado y métodos para ejecutar actions
 *
 * @example
 * ```ts
 * interface Student { id: number; name: string }
 *
 * const { executeAction, confirmationState, confirmAction, cancelAction } = useIndexActions<Student>()
 *
 * // Ejecutar action (ahora type-safe)
 * await executeAction(deleteAction, student)
 * ```
 */
export function useIndexActions<T = unknown>() {
  const { t, te } = useI18n()

  /**
   * Helper para traducir con fallback
   * Si la key existe en i18n, traduce; si no, retorna la key original
   */
  const translateLabel = (key: string): string => {
    return te(key) ? t(key) : key
  }
  
  /**
   * Estado de loading por action
   */
  const loadingActions = ref<Set<string>>(new Set())

  /**
   * Estado de confirmación
   */
  const confirmationState = ref<ConfirmationState>({
    open: false,
    action: null,
    item: null,
    title: '',
    description: '',
    confirmText: t('nadota.common.confirm'),
    cancelText: t('nadota.common.cancel'),
    loading: false
  })

  /**
   * Flag para prevenir ejecución concurrente de bulk actions
   */
  const executingBulkAction = ref(false)

  /**
   * Verificar si una action está loading
   */
  function isActionLoading(actionId: string): boolean {
    return loadingActions.value.has(actionId)
  }

  /**
   * Verificar si una action está visible para un item
   */
  function isActionVisible(action: TableAction<T>, item: T): boolean {
    if (action.visible === undefined) return true

    if (typeof action.visible === 'function') {
      return action.visible(item)
    }

    return action.visible
  }

  /**
   * Verificar si una action está deshabilitada para un item
   */
  function isActionDisabled(action: TableAction<T>, item: T): boolean {
    if (action.disabled === undefined) return false

    if (typeof action.disabled === 'function') {
      return action.disabled(item)
    }

    return action.disabled
  }

  /**
   * Filtrar actions visibles para un item
   */
  function getVisibleActions(actions: TableAction<T>[], item: T): TableAction<T>[] {
    return actions.filter(action => isActionVisible(action, item))
  }

  /**
   * Ejecutar una action
   */
  async function executeAction(action: TableAction<T>, item: T) {
    // Si requiere confirmación, mostrar dialog
    if (action.confirm) {
      confirmationState.value = {
        open: true,
        action,
        item,
        title: translateLabel(action.confirm.title),
        description: translateLabel(action.confirm.description),
        confirmText: action.confirm.confirmText ? translateLabel(action.confirm.confirmText) : t('nadota.common.confirm'),
        cancelText: action.confirm.cancelText ? translateLabel(action.confirm.cancelText) : t('nadota.common.cancel'),
        loading: false
      }
      return
    }

    // Ejecutar directamente
    await runAction(action, item)
  }

  /**
   * Ejecutar action después de confirmación
   */
  async function confirmAction() {
    const { action, item } = confirmationState.value

    if (!action || !item) return

    // Prevenir ejecución concurrente de bulk actions
    if (Array.isArray(item) && executingBulkAction.value) {
      toast.warning(t('nadota.actionInProgress'), {
        description: t('nadota.waitForCurrentAction')
      })
      return
    }

    // Mantener dialog abierto pero en loading
    confirmationState.value.loading = true

    // Marcar como ejecutándose si es bulk
    if (Array.isArray(item)) {
      executingBulkAction.value = true
    }

    try {
      // Determinar si es bulk o single action
      if (Array.isArray(item)) {
        await runBulkAction(action, item as T[])
      } else {
        await runAction(action, item as T)
      }

      // Cerrar solo después de éxito
      confirmationState.value.open = false
      confirmationState.value.loading = false
    } catch (error) {
      // Mantener abierto si hay error para que el usuario lo vea
      confirmationState.value.loading = false
      throw error
    } finally {
      // Limpiar flag de ejecución si es bulk
      if (Array.isArray(item)) {
        executingBulkAction.value = false
      }
    }
  }

  /**
   * Cancelar confirmación
   */
  function cancelAction() {
    confirmationState.value.open = false
    confirmationState.value.action = null
    confirmationState.value.item = null
  }

  /**
   * Ejecutar handler de la action
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function runAction(action: TableAction<any>, item: T | T[] | null) {
    try {
      loadingActions.value.add(action.id)
      await action.handler(item)
    } catch (error) {
      console.error(`Error executing action ${action.id}:`, error)
      throw error
    } finally {
      loadingActions.value.delete(action.id)
    }
  }

  /**
   * Ejecutar bulk action (multiple items). Devuelve `false` si el servidor la rechazó.
   */
  async function executeBulkAction(action: TableAction<T>, items: T[]): Promise<boolean | undefined> {
    // Prevenir ejecución concurrente
    if (executingBulkAction.value) {
      toast.warning(t('nadota.actionInProgress'), {
        description: t('nadota.waitBeforeExecutingAnother')
      })
      return
    }

    // Si requiere confirmación
    if (action.confirm) {
      confirmationState.value = {
        open: true,
        action,
        item: items, // Array de items
        title: translateLabel(action.confirm.title),
        description: translateLabel(action.confirm.description).replace('{count}', items.length.toString()),
        confirmText: action.confirm.confirmText ? translateLabel(action.confirm.confirmText) : t('nadota.common.confirm'),
        cancelText: action.confirm.cancelText ? translateLabel(action.confirm.cancelText) : t('nadota.common.cancel'),
        loading: false
      }
      return
    }

    // Marcar como ejecutándose
    executingBulkAction.value = true

    try {
      // Ejecutar directamente
      return await runBulkAction(action, items)
    } finally {
      executingBulkAction.value = false
    }
  }

  /**
   * Ejecutar bulk action después de confirmación
   */
  async function confirmBulkAction() {
    const { action, item: items } = confirmationState.value

    if (!action || !Array.isArray(items)) return

    confirmationState.value.open = false
    await runBulkAction(action, items as T[])
  }

  /**
   * Ejecutar handler de bulk action. Devuelve `false` si el servidor la rechazó.
   */
  async function runBulkAction(action: TableAction<T>, items: T[]): Promise<boolean> {
    const actionName = action.label ? translateLabel(action.label) : action.id
    // «Ejecutando…» y su resultado son un solo aviso; el de la corrida anterior se cierra.
    const noticeId = action.silent ? undefined : freshNoticeId(action.id)

    try {
      loadingActions.value.add(action.id)

      // Feedback de inicio (solo si no es silenciosa)
      const itemText = items.length === 1 ? t('nadota.item') : t('nadota.items')
      if (!action.silent) {
        toast.loading(t('nadota.executing', { action: actionName }), {
          id: noticeId,
          description: t('nadota.processing', { count: items.length, item: itemText })
        })
      }

      // Ejecutar handler
      if (wasRefused(await action.handler(items))) {
        // El rechazo ya está en pantalla: se cierra el «Ejecutando…» y no se dice que se completó.
        if (noticeId) toast.dismiss(noticeId)
        return false
      }

      // Feedback de éxito (solo si no es silenciosa)
      if (!action.silent) {
        const title = t('nadota.actionCompleted', { action: actionName })
        toast.success(title, noticeOptions(title, {
          id: noticeId,
          description: t('nadota.itemsProcessedSuccessfully', { count: items.length, item: itemText })
        }))
      }
      return true
    } catch (error) {
      // Feedback de error
      console.error(`Error executing bulk action ${action.id}:`, error)
      const handling = resolveErrorHandling(error, 'action')
      if (handling.handled) {
        // El handler de la app ya avisó: se cierra el «Ejecutando…» que tenía este id.
        if (noticeId) toast.dismiss(noticeId)
      } else {
        const title = t('nadota.errorIn', { action: actionName })
        showRefusal(title, {
          id: noticeId ?? freshNoticeId(action.id),
          description: actionErrorMessage(error, t('nadota.unexpectedError')),
          ...handling.toast,
        })
      }
      throw error
    } finally {
      loadingActions.value.delete(action.id)
    }
  }

  return {
    // Estado
    loadingActions,
    confirmationState,

    // Métodos de verificación
    isActionLoading,
    isActionVisible,
    isActionDisabled,
    getVisibleActions,

    // Métodos de ejecución (row actions)
    executeAction,
    confirmAction,
    cancelAction,

    // Métodos de ejecución (bulk actions)
    executeBulkAction,
    confirmBulkAction
  }
}
