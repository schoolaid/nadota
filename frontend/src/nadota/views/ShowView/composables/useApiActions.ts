import { ref, computed, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { notifyActionFailure } from '@/modules/nadota/utils/actionError'
import { ownServerText } from '@/modules/nadota/utils/ownServerText'
import type {
  ApiAction,
  ActionContext,
  ActionResponse,
  ExecuteActionPayload
} from '@/modules/nadota/types/ActionTypes'

/**
 * Opciones para useApiActions
 */
export interface UseApiActionsOptions {
  /**
   * Nombre del recurso
   */
  resourceName: MaybeRefOrGetter<string>

  /**
   * ID del recurso (para detail context)
   */
  resourceId?: MaybeRefOrGetter<string | number | undefined>

  /**
   * Contexto de las acciones
   * @default 'detail'
   */
  context?: ActionContext

  /**
   * Repository con métodos getActions y executeAction
   */
  repository: {
    getActions: (context?: ActionContext, resourceIds?: Array<string | number>) => Promise<ApiAction[]>
    executeAction: (actionKey: string, payload: ExecuteActionPayload) => Promise<ActionResponse>
  }

  /**
   * Callback después de ejecutar una acción exitosamente
   */
  onActionSuccess?: (action: ApiAction, response: ActionResponse) => void

  /**
   * Callback cuando una acción falla
   */
  onActionError?: (action: ApiAction, error: unknown) => void

  /**
   * Si debe cargar las acciones automáticamente
   * @default true
   */
  autoFetch?: boolean
}

/**
 * Composable para manejar acciones de la API en ShowView
 *
 * Proporciona:
 * - Carga de acciones desde la API
 * - Estado del dialog de acción
 * - Ejecución de acciones con formulario
 * - Manejo de respuestas (message, redirect, download, etc.)
 *
 * @example
 * ```ts
 * const {
 *   actions,
 *   isLoadingActions,
 *   activeAction,
 *   isDialogOpen,
 *   executeAction,
 *   openActionDialog,
 *   closeActionDialog
 * } = useApiActions({
 *   resourceName: 'users',
 *   resourceId: 1,
 *   repository: NadotaResourceRepository('users')
 * })
 * ```
 */
export function useApiActions(options: UseApiActionsOptions) {
  const router = useRouter()
  const { t } = useI18n()

  /**
   * Helper para traducir con fallback
   * Si la key existe en i18n, traduce; si no, retorna el valor original
   */
  const translateLabel = (value: string | undefined | null): string => {
    if (!value) return ''
    // t() retorna la traducción si existe, o la key si no existe
    return t(value)
  }

  /**
   * Helper para traducir mensajes que pueden contener múltiples keys separadas por espacios
   * Ejemplo: "actions.note.forwardSuccess actions.note.excludedOpened"
   * Se traduce cada parte y se unen con espacio
   */
  const translateMessage = (value: string | undefined | null): string => {
    if (!value) return ''
    // Dividir por espacios y traducir cada parte
    const parts = value.split(' ')
    return parts.map(part => t(part)).join(' ')
  }

  const {
    repository,
    context = 'detail',
    autoFetch = true,
    onActionSuccess,
    onActionError
  } = options

  // ============================================
  // Estado
  // ============================================

  /**
   * Lista de acciones disponibles
   */
  const actions = ref<ApiAction[]>([])

  /**
   * Si está cargando las acciones
   */
  const isLoadingActions = ref(false)

  /**
   * Error al cargar acciones
   */
  const loadError = ref<Error | null>(null)

  /**
   * Acción activa (la que tiene el dialog abierto)
   */
  const activeAction = ref<ApiAction | null>(null)

  /**
   * Si el dialog de acción está abierto
   */
  const isDialogOpen = ref(false)

  /**
   * Si se está ejecutando una acción
   */
  const isExecuting = ref(false)

  /**
   * Key de la acción que se está ejecutando
   */
  const executingActionKey = ref<string | null>(null)

  /**
   * Datos del formulario de la acción activa
   */
  const formData = ref<Record<string, unknown>>({})

  /**
   * Errores de validación del formulario
   */
  const formErrors = ref<Record<string, string[]>>({})

  // ============================================
  // Computeds
  // ============================================

  /**
   * Acciones filtradas para el contexto actual
   */
  const filteredActions = computed(() => {
    return actions.value.filter(action => {
      if (context === 'index') return action.showOnIndex
      if (context === 'detail') return action.showOnDetail
      return true
    })
  })

  /**
   * Si hay acciones disponibles
   */
  const hasActions = computed(() => filteredActions.value.length > 0)

  /**
   * Si la acción activa tiene campos de formulario
   */
  const activeActionHasFields = computed(() => {
    return activeAction.value?.fields && activeAction.value.fields.length > 0
  })

  /**
   * Si la acción activa requiere confirmación
   */
  const activeActionNeedsConfirmation = computed(() => {
    return activeAction.value?.confirmText !== null
  })

  // ============================================
  // Métodos
  // ============================================

  /**
   * Cargar acciones desde la API
   */
  async function fetchActions(): Promise<void> {
    isLoadingActions.value = true
    loadError.value = null

    try {
      // En el detalle, con el registro: los fields traen su estado como default (D5)
      const id = toValue(options.resourceId)
      actions.value = await repository.getActions(context, context === 'detail' && id !== undefined ? [id] : [])
    } catch (error) {
      loadError.value = error instanceof Error ? error : new Error('Error al cargar acciones')
      console.error('[useApiActions] Error fetching actions:', error)
    } finally {
      isLoadingActions.value = false
    }
  }

  /**
   * Abrir el dialog para una acción
   */
  function openActionDialog(action: ApiAction): void {
    activeAction.value = action
    formData.value = initializeFormData(action)
    formErrors.value = {}
    isDialogOpen.value = true
  }

  /**
   * Cerrar el dialog de acción
   */
  function closeActionDialog(): void {
    isDialogOpen.value = false
    // Limpiar después de la animación del dialog
    setTimeout(() => {
      activeAction.value = null
      formData.value = {}
      formErrors.value = {}
    }, 200)
  }

  /**
   * Inicializar datos del formulario con valores por defecto
   */
  function initializeFormData(action: ApiAction): Record<string, unknown> {
    const data: Record<string, unknown> = {}

    for (const field of action.fields) {
      data[field.attribute] = field.default ?? null
    }

    return data
  }

  /**
   * Ejecutar una acción
   */
  async function executeAction(
    action: ApiAction,
    resourceIds: (string | number)[]
  ): Promise<ActionResponse | null> {
    isExecuting.value = true
    executingActionKey.value = action.key
    formErrors.value = {}

    try {
      const payload: ExecuteActionPayload = {
        resources: resourceIds,
        ...formData.value
      }

      const response = await repository.executeAction(action.key, payload)

      // Manejar la respuesta
      handleActionResponse(response, action)

      // Callback de éxito
      onActionSuccess?.(action, response)

      // Cerrar dialog si fue exitoso
      if (response.type !== 'danger') {
        closeActionDialog()
      }

      return response
    } catch (error) {
      console.error(`[useApiActions] Error executing action ${action.key}:`, error)

      // Extraer errores de validación si existen
      if (isValidationError(error)) {
        formErrors.value = extractValidationErrors(error)
        toast.error(t('nadota.pleaseFixFormErrors'))
      } else {
        // El `message` del servidor (también en un 500: el de las acciones es genérico y traducido)
        notifyActionFailure(error, t('nadota.actionError'), t('nadota.unexpectedError'))
      }

      onActionError?.(action, error)
      return null
    } finally {
      isExecuting.value = false
      executingActionKey.value = null
    }
  }

  /**
   * Ejecutar la acción activa con los datos del formulario
   */
  async function executeActiveAction(): Promise<ActionResponse | null> {
    if (!activeAction.value) return null

    const resourceId = toValue(options.resourceId)
    const resourceIds = resourceId ? [resourceId] : []

    return executeAction(activeAction.value, resourceIds)
  }

  /**
   * Manejar la respuesta de una acción según su tipo
   */
  function handleActionResponse(response: ActionResponse, action: ApiAction): void {
    switch (response.type) {
      case 'message':
        toast.success((ownServerText(response.message) ?? translateMessage(response.message)) || t('nadota.actionCompleted', { action: translateLabel(action.name) }))
        break

      case 'danger':
        toast.error((ownServerText(response.message) ?? translateMessage(response.message)) || t('nadota.actionError'))
        break

      case 'redirect':
        if (response.url) {
          // Si es una URL interna, usar router
          if (response.url.startsWith('/')) {
            void router.push(response.url)
          } else {
            window.location.href = response.url
          }
        }
        break

      case 'download':
        if (response.url) {
          downloadFile(response.url, response.filename)
        }
        break

      case 'openInNewTab':
        if (response.url) {
          window.open(response.url, '_blank')
        }
        break

      default:
        console.warn(`[useApiActions] Unknown response type: ${response.type}`)
    }
  }

  /**
   * Descargar un archivo
   */
  function downloadFile(url: string, filename?: string): void {
    const link = document.createElement('a')
    link.href = url
    link.download = filename || 'download'
    link.target = '_blank'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  /**
   * Verificar si es un error de validación
   */
  function isValidationError(error: unknown): boolean {
    if (typeof error !== 'object' || error === null) return false
    const axiosError = error as { response?: { status?: number; data?: { errors?: unknown } } }
    return axiosError.response?.status === 422 && !!axiosError.response?.data?.errors
  }

  /**
   * Extraer errores de validación
   */
  function extractValidationErrors(error: unknown): Record<string, string[]> {
    const axiosError = error as { response?: { data?: { errors?: Record<string, string[]> } } }
    return axiosError.response?.data?.errors || {}
  }

  /**
   * Verificar si una acción específica está ejecutándose
   */
  function isActionExecuting(actionKey: string): boolean {
    return isExecuting.value && executingActionKey.value === actionKey
  }

  /**
   * Obtener una acción por su key
   */
  function getActionByKey(key: string): ApiAction | undefined {
    return actions.value.find(action => action.key === key)
  }

  // ============================================
  // Watchers
  // ============================================

  // Auto-fetch cuando cambia el resourceName
  if (autoFetch) {
    watch(
      () => toValue(options.resourceName),
      () => {
        void fetchActions()
      },
      { immediate: true }
    )
  }

  // ============================================
  // Return
  // ============================================

  return {
    // Estado
    actions,
    filteredActions,
    isLoadingActions,
    loadError,
    hasActions,

    // Dialog state
    activeAction,
    isDialogOpen,
    activeActionHasFields,
    activeActionNeedsConfirmation,

    // Form state
    formData,
    formErrors,

    // Execution state
    isExecuting,
    executingActionKey,

    // Métodos
    fetchActions,
    openActionDialog,
    closeActionDialog,
    executeAction,
    executeActiveAction,
    handleActionResponse,
    isActionExecuting,
    getActionByKey
  }
}

export type UseApiActionsReturn = ReturnType<typeof useApiActions>
