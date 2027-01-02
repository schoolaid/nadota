/**
 * Composable para operaciones de Attachment en relaciones
 *
 * Proporciona:
 * - Query para obtener items attachable (con paginación y búsqueda)
 * - Mutations para attach, detach y sync
 * - Estados de loading y error
 * - Integración con TanStack Query para cache
 *
 * @example
 * ```ts
 * const {
 *   attachableQuery,
 *   attach,
 *   detach,
 *   isAttaching,
 *   isDetaching,
 * } = useAttachment({
 *   urls: {
 *     attachable: '/nadota-api/users/resource/1/attachable/roles',
 *     attach: '/nadota-api/users/resource/1/attach/roles',
 *     detach: '/nadota-api/users/resource/1/detach/roles',
 *   },
 *   fieldKey: 'roles',
 *   parentId: 1,
 *   onAttachSuccess: () => refetchRelation(),
 * })
 * ```
 */

import { ref, computed, toValue, type Ref, type ComputedRef, type MaybeRefOrGetter } from 'vue'
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import { nadotaT, resolveErrorHandling } from '@/modules/nadota/runtime'
import { AttachmentService } from '../services/AttachmentService'
import type {
  AttachmentUrls,
  AttachableParams,
  AttachableItem,
  AttachableResponse,
  AttachRequest,
  AttachResponse,
  DetachRequest,
  DetachResponse,
  SyncRequest,
  SyncResponse,
  PivotDataInput,
  AttachmentError,
} from '../types/AttachmentTypes'

// ============================================================================
// Tipos
// ============================================================================

/**
 * Opciones para el composable useAttachment
 */
export interface UseAttachmentOptions {
  /**
   * URLs para las operaciones (puede ser reactivo)
   */
  urls: MaybeRefOrGetter<Partial<AttachmentUrls>>

  /**
   * Key del campo de relación (para query keys)
   */
  fieldKey: string

  /**
   * ID del recurso padre (para query keys)
   */
  parentId?: string | number

  /**
   * Nombre del recurso padre (para invalidación de cache)
   */
  parentResource?: string

  /**
   * Si habilitar la query de attachable automáticamente
   * Puede ser boolean o un getter/ref para reactividad
   * @default false
   */
  enableAttachableQuery?: MaybeRefOrGetter<boolean>

  /**
   * Parámetros iniciales para attachable query
   */
  attachableParams?: AttachableParams

  /**
   * Callback al adjuntar exitosamente
   */
  onAttachSuccess?: (response: AttachResponse) => void

  /**
   * Callback en error de attach
   */
  onAttachError?: (error: AttachmentError) => void

  /**
   * Callback al separar exitosamente
   */
  onDetachSuccess?: (response: DetachResponse) => void

  /**
   * Callback en error de detach
   */
  onDetachError?: (error: AttachmentError) => void

  /**
   * Callback al sincronizar exitosamente
   */
  onSyncSuccess?: (response: SyncResponse) => void

  /**
   * Callback en error de sync
   */
  onSyncError?: (error: AttachmentError) => void

  /**
   * Si mostrar toasts de éxito/error
   * @default true
   */
  showToasts?: boolean
}

/**
 * Resultado del composable useAttachment
 */
export interface UseAttachmentResult {
  // Attachable Query
  attachableItems: ComputedRef<AttachableItem[]>
  attachableMeta: ComputedRef<AttachableResponse['meta'] | null>
  isLoadingAttachable: ComputedRef<boolean>
  isFetchingAttachable: ComputedRef<boolean>
  attachableError: ComputedRef<Error | null>
  refetchAttachable: () => void
  setAttachableSearch: (search: string) => void
  setAttachablePage: (page: number) => void
  attachableSearch: Ref<string>
  attachablePage: Ref<number>

  // Attach Mutation
  attach: (items: (number | string)[], pivot?: PivotDataInput) => Promise<AttachResponse>
  isAttaching: ComputedRef<boolean>
  attachError: ComputedRef<AttachmentError | null>

  // Detach Mutation
  detach: (items: (number | string)[]) => Promise<DetachResponse>
  isDetaching: ComputedRef<boolean>
  detachError: ComputedRef<AttachmentError | null>

  // Sync Mutation
  sync: (items: (number | string)[], pivot?: Record<string | number, Record<string, unknown>>, detaching?: boolean) => Promise<SyncResponse>
  isSyncing: ComputedRef<boolean>
  syncError: ComputedRef<AttachmentError | null>

  // Estado general
  isProcessing: ComputedRef<boolean>

  // Capacidades
  canAttach: ComputedRef<boolean>
  canDetach: ComputedRef<boolean>
  canSync: ComputedRef<boolean>
  canUseAttachable: ComputedRef<boolean>
}

// ============================================================================
// Composable
// ============================================================================

export function useAttachment(options: UseAttachmentOptions): UseAttachmentResult {
  const {
    urls,
    fieldKey,
    parentId,
    parentResource,
    enableAttachableQuery = false,
    attachableParams: initialParams,
    onAttachSuccess,
    onAttachError,
    onDetachSuccess,
    onDetachError,
    onSyncSuccess,
    onSyncError,
    showToasts = true,
  } = options

  const queryClient = useQueryClient()

  // ============================================================================
  // Estado local
  // ============================================================================

  const attachableSearch = ref(initialParams?.search || '')
  const attachablePage = ref(initialParams?.page || 1)
  const attachError = ref<AttachmentError | null>(null)
  const detachError = ref<AttachmentError | null>(null)
  const syncError = ref<AttachmentError | null>(null)

  // ============================================================================
  // URLs reactivas
  // ============================================================================

  const resolvedUrls = computed(() => toValue(urls))

  // URL para obtener items disponibles (attachable o options como fallback)
  const attachableUrl = computed(() => resolvedUrls.value.attachable || resolvedUrls.value.options)

  // ============================================================================
  // Capacidades
  // ============================================================================

  const canAttach = computed(() => !!resolvedUrls.value.attach)
  const canDetach = computed(() => !!resolvedUrls.value.detach)
  const canSync = computed(() => !!resolvedUrls.value.sync)
  const canUseAttachable = computed(() => !!attachableUrl.value)

  // ============================================================================
  // Query Keys
  // ============================================================================

  const attachableQueryKey = computed(() => [
    'attachable',
    parentResource,
    parentId,
    fieldKey,
    attachableSearch.value,
    attachablePage.value,
  ])

  const relationQueryKey = computed(() => [
    'paginated-relation',
    parentResource,
    parentId,
    fieldKey,
  ])

  // ============================================================================
  // Attachable Query
  // ============================================================================

  const attachableQuery = useQuery({
    queryKey: attachableQueryKey,
    queryFn: async (): Promise<AttachableResponse> => {
      const url = attachableUrl.value
      if (!url) {
        throw new Error('URL de attachable/options no configurada')
      }

      return AttachmentService.getAttachable(url, {
        search: attachableSearch.value,
        page: attachablePage.value,
        per_page: initialParams?.per_page || 25,
      })
    },
    enabled: computed(() => {
      const isEnabled = typeof enableAttachableQuery === 'boolean'
        ? enableAttachableQuery
        : toValue(enableAttachableQuery)
      return isEnabled && !!attachableUrl.value
    }),
    staleTime: 30000,
  })

  const attachableItems = computed(() => attachableQuery.data.value?.data ?? [])
  const attachableMeta = computed(() => attachableQuery.data.value?.meta ?? null)

  function setAttachableSearch(search: string) {
    attachableSearch.value = search
    attachablePage.value = 1 // Reset a primera página
  }

  function setAttachablePage(page: number) {
    attachablePage.value = page
  }

  // ============================================================================
  // Attach Mutation
  // ============================================================================

  const attachMutation = useMutation({
    mutationFn: async (request: AttachRequest): Promise<AttachResponse> => {
      const currentUrls = resolvedUrls.value
      if (!currentUrls.attach) {
        throw new Error('URL de attach no configurada')
      }

      return AttachmentService.attach(currentUrls.attach, request)
    },
    onSuccess: (response) => {
      attachError.value = null

      if (showToasts) {
        // Un servidor anterior contesta sin `count` cuando ya estaban todos agregados
        const added = response.count ?? response.attached?.length ?? 0

        if (added > 0) {
          toast.success('Elementos agregados correctamente', {
            description: `${added} elemento(s) agregado(s)`,
          })
        } else {
          toast.info(nadotaT('nadota.alreadyAttached'))
        }
      }

      // Invalidar queries relacionadas
      invalidateRelatedQueries()

      onAttachSuccess?.(response)
    },
    onError: (error) => {
      const parsedError = AttachmentService.parseError(error)
      attachError.value = parsedError

      if (showToasts) {
        const handling = resolveErrorHandling(error, 'update')
        if (!handling.handled) {
          toast.error('Error al agregar elementos', {
            description: parsedError.message,
            ...handling.toast,
          })
        }
      }

      onAttachError?.(parsedError)
    },
  })

  async function attach(
    items: (number | string)[],
    pivot?: PivotDataInput
  ): Promise<AttachResponse> {
    return attachMutation.mutateAsync({ items, pivot })
  }

  // ============================================================================
  // Detach Mutation
  // ============================================================================

  const detachMutation = useMutation({
    mutationFn: async (request: DetachRequest): Promise<DetachResponse> => {
      const currentUrls = resolvedUrls.value
      if (!currentUrls.detach) {
        throw new Error('URL de detach no configurada')
      }

      return AttachmentService.detach(currentUrls.detach, request)
    },
    onSuccess: (response) => {
      detachError.value = null

      if (showToasts) {
        toast.success('Elementos separados correctamente', {
          description: `${response.detached} elemento(s) separado(s)`,
        })
      }

      // Invalidar queries relacionadas
      invalidateRelatedQueries()

      onDetachSuccess?.(response)
    },
    onError: (error) => {
      const parsedError = AttachmentService.parseError(error)
      detachError.value = parsedError

      if (showToasts) {
        const handling = resolveErrorHandling(error, 'update')
        if (!handling.handled) {
          toast.error('Error al separar elementos', {
            description: parsedError.message,
            ...handling.toast,
          })
        }
      }

      onDetachError?.(parsedError)
    },
  })

  async function detach(items: (number | string)[]): Promise<DetachResponse> {
    return detachMutation.mutateAsync({ items })
  }

  // ============================================================================
  // Sync Mutation
  // ============================================================================

  const syncMutation = useMutation({
    mutationFn: async (request: SyncRequest): Promise<SyncResponse> => {
      const currentUrls = resolvedUrls.value
      if (!currentUrls.sync) {
        throw new Error('URL de sync no configurada')
      }

      return AttachmentService.sync(currentUrls.sync, request)
    },
    onSuccess: (response) => {
      syncError.value = null

      if (showToasts) {
        const changes = []
        if (response.attached.length > 0) changes.push(`${response.attached.length} agregado(s)`)
        if (response.detached.length > 0) changes.push(`${response.detached.length} separado(s)`)
        if (response.updated.length > 0) changes.push(`${response.updated.length} actualizado(s)`)

        toast.success('Sincronización completada', {
          description: changes.join(', ') || 'Sin cambios',
        })
      }

      // Invalidar queries relacionadas
      invalidateRelatedQueries()

      onSyncSuccess?.(response)
    },
    onError: (error) => {
      const parsedError = AttachmentService.parseError(error)
      syncError.value = parsedError

      if (showToasts) {
        const handling = resolveErrorHandling(error, 'update')
        if (!handling.handled) {
          toast.error('Error al sincronizar', {
            description: parsedError.message,
            ...handling.toast,
          })
        }
      }

      onSyncError?.(parsedError)
    },
  })

  async function sync(
    items: (number | string)[],
    pivot?: Record<string | number, Record<string, unknown>>,
    detaching = true
  ): Promise<SyncResponse> {
    return syncMutation.mutateAsync({ items, pivot, detaching })
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  /**
   * Invalida queries relacionadas después de una operación
   */
  function invalidateRelatedQueries() {
    // Invalidar query de attachable/options (los items disponibles cambian)
    if (attachableUrl.value) {
      queryClient.invalidateQueries({
        queryKey: ['attachable', parentResource, parentId, fieldKey],
      })
    }

    // Invalidar query de relación paginada
    queryClient.invalidateQueries({
      queryKey: relationQueryKey.value.slice(0, 4),
    })

    // Invalidar show del recurso padre (por si tiene relación inline)
    if (parentResource && parentId) {
      queryClient.invalidateQueries({
        queryKey: ['resource-show', parentResource, parentId],
      })
    }
  }

  // ============================================================================
  // Estado general
  // ============================================================================

  const isProcessing = computed(() =>
    attachMutation.isPending.value ||
    detachMutation.isPending.value ||
    syncMutation.isPending.value
  )

  // ============================================================================
  // Return
  // ============================================================================

  return {
    // Attachable Query
    attachableItems,
    attachableMeta,
    isLoadingAttachable: computed(() => attachableQuery.isPending.value),
    isFetchingAttachable: computed(() => attachableQuery.isFetching.value),
    attachableError: computed(() => attachableQuery.error.value),
    refetchAttachable: attachableQuery.refetch,
    setAttachableSearch,
    setAttachablePage,
    attachableSearch,
    attachablePage,

    // Attach
    attach,
    isAttaching: computed(() => attachMutation.isPending.value),
    attachError: computed(() => attachError.value),

    // Detach
    detach,
    isDetaching: computed(() => detachMutation.isPending.value),
    detachError: computed(() => detachError.value),

    // Sync
    sync,
    isSyncing: computed(() => syncMutation.isPending.value),
    syncError: computed(() => syncError.value),

    // Estado general
    isProcessing,

    // Capacidades
    canAttach,
    canDetach,
    canSync,
    canUseAttachable,
  }
}

export default useAttachment
