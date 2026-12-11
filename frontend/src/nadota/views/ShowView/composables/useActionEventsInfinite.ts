import { ref, computed, type Ref, type ComputedRef } from 'vue'
import type {
  ActionEvent,
  ActionEventResponse,
} from '@/modules/nadota/types/ActionEvent'
import { nadotaHttp } from '@/modules/nadota/runtime'

/**
 * Opciones para el composable
 */
export interface UseActionEventsInfiniteOptions {
  /**
   * URL para obtener los action events
   */
  url: string

  /**
   * Items por página (default: 10)
   */
  perPage?: number
}

/**
 * Resultado del composable
 */
export interface UseActionEventsInfiniteResult {
  // Estado
  events: ComputedRef<ActionEvent[]>
  totalEvents: Ref<number>
  isLoading: Ref<boolean>
  isLoadingMore: Ref<boolean>
  hasMore: ComputedRef<boolean>
  error: Ref<Error | null>
  /** Código HTTP del último fallo (403 sin permiso, 404 no existe); null si no hubo error */
  errorStatus: ComputedRef<number | null>

  // Acciones
  loadMore: () => Promise<void>
  reset: () => void
}

/**
 * Composable para manejar action events con carga infinita (load more)
 *
 * @param options - Opciones de configuración
 * @returns Estado y acciones para los action events
 */
export function useActionEventsInfinite(
  options: UseActionEventsInfiniteOptions
): UseActionEventsInfiniteResult {
  const { url, perPage = 10 } = options

  // Estado interno
  const allEvents = ref<ActionEvent[]>([])
  const currentPage = ref(1)
  const lastPage = ref(1)
  const totalEvents = ref(0)
  const isLoading = ref(false)
  const isLoadingMore = ref(false)
  const error = ref<Error | null>(null)

  // Computed
  const events = computed(() => allEvents.value)
  const hasMore = computed(() => currentPage.value < lastPage.value)
  const errorStatus = computed<number | null>(() => {
    const response = (error.value as { response?: { status?: number } } | null)?.response
    return response?.status ?? null
  })

  /**
   * Cargar eventos (inicial o más)
   */
  async function fetchEvents(page: number, append: boolean = false) {
    if (append) {
      isLoadingMore.value = true
    } else {
      isLoading.value = true
    }
    error.value = null

    try {
      const params: Record<string, string | number> = {
        page,
        per_page: perPage,
      }

      const { data } = await nadotaHttp().get<ActionEventResponse>(url, params)

      if (append) {
        // Agregar nuevos eventos al final
        allEvents.value = [...allEvents.value, ...data.data]
      } else {
        // Reemplazar eventos
        allEvents.value = data.data
      }

      // Actualizar meta
      currentPage.value = data.meta.current_page
      lastPage.value = data.meta.last_page
      totalEvents.value = data.meta.total
    } catch (err) {
      error.value = err instanceof Error ? err : new Error('Error al cargar eventos')
      console.error('[useActionEventsInfinite] Error:', err)
    } finally {
      isLoading.value = false
      isLoadingMore.value = false
    }
  }

  /**
   * Cargar más eventos
   */
  async function loadMore() {
    if (!hasMore.value || isLoadingMore.value) return
    await fetchEvents(currentPage.value + 1, true)
  }

  /**
   * Resetear y cargar desde el inicio
   */
  function reset() {
    allEvents.value = []
    currentPage.value = 1
    lastPage.value = 1
    totalEvents.value = 0
    fetchEvents(1, false)
  }

  // Cargar inicial
  fetchEvents(1, false)

  return {
    events,
    totalEvents,
    isLoading,
    isLoadingMore,
    hasMore,
    error,
    errorStatus,
    loadMore,
    reset,
  }
}
