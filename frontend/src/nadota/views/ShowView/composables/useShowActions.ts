import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ShowAction } from '@/modules/nadota/types/ShowViewConfig'
import { toast } from 'vue-sonner'
import { notifyActionFailure } from '@/modules/nadota/utils/actionError'

/**
 * Estado de confirmación para actions
 */
interface ConfirmationState {
  open: boolean
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: ShowAction<any> | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  item: any | null
  title: string
  description: string
  confirmText: string
  cancelText: string
  loading: boolean
}

/**
 * Composable para manejar actions en ShowView
 *
 * @template T - Tipo del item sobre el que se ejecutan las acciones
 *
 * @returns Estado y métodos para ejecutar actions
 *
 * @example
 * ```ts
 * interface Student { id: number; name: string }
 *
 * const { executeAction, confirmationState, confirmAction, cancelAction } = useShowActions<Student>()
 *
 * // Ejecutar action
 * await executeAction(editAction, student)
 * ```
 */
export function useShowActions<T = unknown>() {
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
   * Verificar si una action está loading
   */
  function isActionLoading(actionId: string): boolean {
    return loadingActions.value.has(actionId)
  }

  /**
   * Verificar si una action está visible para un item
   */
  function isActionVisible(action: ShowAction<T>, item: T): boolean {
    if (action.visible === undefined) return true

    if (typeof action.visible === 'function') {
      return action.visible(item)
    }

    return action.visible
  }

  /**
   * Verificar si una action está deshabilitada para un item
   */
  function isActionDisabled(action: ShowAction<T>, item: T): boolean {
    if (action.disabled === undefined) return false

    if (typeof action.disabled === 'function') {
      return action.disabled(item)
    }

    return action.disabled
  }

  /**
   * Filtrar actions visibles para un item
   */
  function getVisibleActions(actions: ShowAction<T>[], item: T): ShowAction<T>[] {
    return actions.filter(action => isActionVisible(action, item))
  }

  /**
   * Ejecutar una action
   */
  async function executeAction(action: ShowAction<T>, item: T) {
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

  /** La última ventana cuya acción salió bien: mientras se desvanece todavía se puede pulsar. */
  let usedConfirmation: ConfirmationState | null = null

  /**
   * Ejecutar action después de confirmación
   */
  async function confirmAction() {
    // Cada apertura tiene su estado: lo que termina tarde no toca la ventana que se abrió después.
    const state = confirmationState.value
    const { action, item } = state

    // Una ventana, una acción: ni mientras corre ni cuando ya salió bien. No mira `open`: una app con su
    // propia ventana puede cerrarla antes de confirmar.
    if (!action || !item || state.loading || state === usedConfirmation) return

    // Mantener dialog abierto pero en loading
    state.loading = true

    try {
      await runAction(action, item as T)

      // Cerrar solo después de éxito
      usedConfirmation = state
      state.open = false
      state.loading = false
    } catch (error) {
      // Mantener abierto si hay error para que el usuario lo vea
      state.loading = false
      throw error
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
  async function runAction(action: ShowAction<T>, item: T) {
    const actionName = action.label ? translateLabel(action.label) : action.id

    try {
      loadingActions.value.add(action.id)
      await action.handler(item)

      // Feedback de éxito solo si no es destructiva y no es silenciosa
      if (action.variant !== 'destructive' && !action.silent) {
        toast.success(t('nadota.actionCompleted', { action: actionName }))
      }
    } catch (error) {
      console.error(`Error executing action ${action.id}:`, error)
      notifyActionFailure(error, t('nadota.errorIn', { action: actionName }), t('nadota.unexpectedError'))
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

    // Métodos de ejecución
    executeAction,
    confirmAction,
    cancelAction
  }
}
