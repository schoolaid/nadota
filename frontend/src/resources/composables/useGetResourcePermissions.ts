import { useQuery } from '@tanstack/vue-query'
import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { nadotaHttp } from '@/modules/nadota/runtime'
import type {
  ResourcePermissionsResponse,
  ResourcePermissionsData,
  ResourceItemPermissions,
  ResourceItemUrls
} from '../interfaces/responses/ResourcePermissionsResponse'

/**
 * Composable para obtener los permisos y URLs de un recurso específico
 *
 * Usa el endpoint GET /nadota-api/{resourceKey}/resource/{id}/permissions
 *
 * @param resourceName - Nombre/key del recurso
 * @param resourceId - ID del recurso
 * @returns Permisos, URLs y estados de loading/error
 *
 * @example
 * ```ts
 * const {
 *   permissions,
 *   urls,
 *   canUpdate,
 *   canDelete,
 *   actionEventsUrl,
 *   isLoading
 * } = useGetResourcePermissions('student', computed(() => route.params.resourceId))
 * ```
 */
export function useGetResourcePermissions(
  resourceName: MaybeRefOrGetter<string>,
  resourceId: MaybeRefOrGetter<string | number | undefined>
) {
  // Query key reactivo
  const queryKey = computed(() => {
    const name = toValue(resourceName)
    const id = toValue(resourceId)
    return ['resource-permissions', name, id] as const
  })

  const {
    data,
    error,
    isLoading,
    isFetching,
    refetch
  } = useQuery<ResourcePermissionsData>({
    queryKey,
    queryFn: async () => {
      const name = toValue(resourceName)
      const id = toValue(resourceId)
      const { data } = await nadotaHttp().get<ResourcePermissionsResponse>(
        `/nadota-api/${name}/resource/${id}/permissions`,
        {}
      )
      return data.data
    },
    enabled: computed(() => !!toValue(resourceName) && !!toValue(resourceId)),
    staleTime: 1000 * 60 * 5 // 5 minutos
  })

  // ============================================================================
  // Computed helpers
  // ============================================================================

  /**
   * Permisos del recurso
   */
  const permissions = computed<ResourceItemPermissions | null>(() => {
    return data.value?.permissions ?? null
  })

  /**
   * URLs del recurso
   */
  const urls = computed<ResourceItemUrls | null>(() => {
    return data.value?.urls ?? null
  })

  /**
   * Si el usuario puede actualizar el recurso
   */
  const canUpdate = computed(() => permissions.value?.update ?? false)

  /**
   * Si el usuario puede eliminar el recurso
   */
  const canDelete = computed(() => permissions.value?.delete ?? false)

  /**
   * Si el usuario puede eliminar permanentemente el recurso
   */
  const canForceDelete = computed(() => permissions.value?.forceDelete ?? false)

  /**
   * Si el usuario puede restaurar el recurso
   */
  const canRestore = computed(() => permissions.value?.restore ?? false)

  /**
   * Si el usuario puede ver el recurso
   */
  const canView = computed(() => permissions.value?.view ?? false)

  /**
   * URL para obtener el historial de cambios (action events)
   */
  const actionEventsUrl = computed(() => urls.value?.actionEvents ?? null)

  return {
    // Raw data
    data,

    // Permissions
    permissions,
    canView,
    canUpdate,
    canDelete,
    canForceDelete,
    canRestore,

    // URLs
    urls,
    actionEventsUrl,

    // States
    isLoading,
    isFetching,
    error,

    // Methods
    refetch
  }
}
