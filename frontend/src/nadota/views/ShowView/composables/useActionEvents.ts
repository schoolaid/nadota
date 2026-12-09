import { ref, computed, watch, type Ref, type ComputedRef } from 'vue'
import { useQuery } from '@tanstack/vue-query'
import type {
  ActionEvent,
  ActionEventResponse,
  UseActionEventsOptions,
} from '@/modules/nadota/types/ActionEvent'
import type { PaginationMeta } from '@/modules/nadota/interfaces/ApiResponses'
import { usePagination } from '@/modules/nadota/composables/utilities/usePagination'
import { nadotaHttp } from '@/modules/nadota/runtime'

/**
 * Resultado del composable
 */
export interface UseActionEventsResult {
  // Estado de la query
  events: ComputedRef<ActionEvent[]>
  totalEvents: ComputedRef<number>
  isLoading: Ref<boolean>
  isFetching: Ref<boolean>
  isError: Ref<boolean>
  error: Ref<Error | null>

  // Paginación
  paginationKey: string

  // Refetch
  refetch: () => void
}

/**
 * Composable para manejar action events (historial de auditoría)
 *
 * @param options - Opciones de configuración
 * @returns Estado y acciones para los action events
 */
export function useActionEvents(
  options: UseActionEventsOptions
): UseActionEventsResult {
  const { url, perPage = 10, enabled = true } = options

  // Clave única para la paginación
  const paginationKey = `action-events-${url}`
  const paginationKeyRef = computed(() => paginationKey)

  // Usar usePagination para el estado de paginación
  const { getPagination, getMeta, setMeta } = usePagination(paginationKeyRef, {
    page: 1,
    perPage,
  })

  // Total de eventos desde el meta de paginación
  const totalEvents = computed(() => getMeta.value.total)

  // Query key - incluye paginación
  const queryKey = computed(() => [
    'action-events',
    url,
    getPagination.value.page,
    getPagination.value.perPage,
  ])

  // Fetch data
  const query = useQuery({
    queryKey,
    queryFn: async (): Promise<ActionEventResponse> => {
      const params: Record<string, string | number> = {
        page: getPagination.value.page,
        per_page: getPagination.value.perPage,
      }

      // `url` ya viene completa con el prefijo nadota-api.
      const { data } = await nadotaHttp().get<ActionEventResponse>(url, params)
      return data
    },
    enabled: computed(() => enabled && !!url),
    staleTime: 30000,
  })

  // Events
  const events = computed(() => query.data.value?.data ?? [])

  // Sincronizar meta con usePagination cuando lleguen los datos
  watch(
    () => query.data.value?.meta,
    (newMeta) => {
      if (newMeta) {
        // Adaptar el meta al formato esperado por usePagination
        const adaptedMeta: PaginationMeta = {
          current_page: newMeta.current_page,
          from: 1,
          last_page: newMeta.last_page,
          links: [],
          path: '',
          per_page: newMeta.per_page,
          to: newMeta.total,
          total: newMeta.total,
        }
        setMeta(adaptedMeta)
      }
    },
    { immediate: true }
  )

  return {
    // Query state
    events,
    totalEvents,
    isLoading: computed(() => query.isPending.value) as unknown as Ref<boolean>,
    isFetching: computed(() => query.isFetching.value) as unknown as Ref<boolean>,
    isError: computed(() => query.isError.value) as unknown as Ref<boolean>,
    error: computed(() => query.error.value) as unknown as Ref<Error | null>,

    // Pagination key para PaginationApp
    paginationKey,

    // Refetch
    refetch: query.refetch,
  }
}
