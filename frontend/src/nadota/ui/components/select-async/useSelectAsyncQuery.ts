import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, type Ref } from 'vue'
import { nadotaHttp } from '@/modules/nadota/runtime'
import type { SelectAsyncOption } from './SelectAsync.vue'

/** Una fila del endpoint de opciones, con los nombres alternativos que usan los distintos APIs. */
interface OptionItem {
  id?: string | number
  value?: string | number
  label?: string
  name?: string
  [key: string]: unknown
}

/**
 * Las cuatro formas en que puede llegar el listado, según qué API responda. Están documentadas
 * una por una en el `queryFn`; el tipo solo dice que ninguna de las claves está garantizada.
 */
type OptionsResponse =
  | { success?: boolean; options?: OptionItem[]; data?: OptionItem[] }
  | OptionItem[]

export interface UseSelectAsyncQueryOptions {
  optionsUrl: Ref<string>
  searchQuery: Ref<string>
  enabled?: Ref<boolean>
  /**
   * Params extra para la petición de opciones (ej. `{ scope: { grade: 5 } }` de `scopedBy()` en
   * nadota). Forman parte de la query key: si cambian, se vuelve a pedir.
   */
  extraParams?: Ref<Record<string, unknown> | undefined>
  enableCache?: boolean
  staleTime?: number
  cacheTime?: number
  minSearchLength?: number
  filterFunction?: (options: SelectAsyncOption[]) => SelectAsyncOption[]
}

export function useSelectAsyncQuery(options: UseSelectAsyncQueryOptions) {
  const {
    optionsUrl,
    searchQuery,
    enabled = computed(() => true),
    extraParams = computed(() => undefined),
    enableCache = true,
    staleTime = 5 * 60 * 1000, // 5 minutes by default
    cacheTime = 10 * 60 * 1000, // 10 minutes by default
    minSearchLength = 0,
    filterFunction
  } = options

  const queryClient = useQueryClient()

  const queryKey = computed(() => [
    'select-async',
    optionsUrl.value,
    searchQuery.value,
    extraParams.value ?? null
  ])

  const shouldFetch = computed(() => {
    if (!enabled.value) return false
    if (!optionsUrl.value) return false
    if (searchQuery.value && searchQuery.value.length < minSearchLength) return false
    return true
  })

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey,
    queryFn: async () => {
      const params: Record<string, unknown> = { ...extraParams.value }
      if (searchQuery.value) params.search = searchQuery.value
      // El tercer argumento (`false`) que había acá no existe en `get(url, params)` del cliente http: JS lo
      // ignoraba en silencio y TypeScript lo marcaba. Sacarlo no cambia lo que se pide.
      const { data } = await nadotaHttp().get<OptionsResponse>(optionsUrl.value, params)

      let fetchedOptions: SelectAsyncOption[] = []
      const body = Array.isArray(data) ? null : data

      /**
       * El id puede venir en `value` o en `id` según el endpoint, y la etiqueta en `label` o
       * `name`. Una fila sin ninguno de los dos ids no es una opción elegible: se descarta en vez
       * de entrar al listado con `value: undefined`, que es lo que hacía antes y rompía al
       * seleccionarla.
       */
      const toOption = (item: OptionItem, idFirst = false): SelectAsyncOption | null => {
        const value = idFirst ? (item.id ?? item.value) : (item.value ?? item.id)
        if (value == null) return null
        return { value, label: item.label ?? item.name ?? String(value), raw: item }
      }
      const toOptions = (items: OptionItem[], idFirst = false): SelectAsyncOption[] =>
        items.map((item) => toOption(item, idFirst)).filter((o): o is SelectAsyncOption => o !== null)

      // Formato 1: { success: true, options: [...] }
      if (body?.success && body.options) {
        fetchedOptions = toOptions(body.options)
      }
      // Formato 2: { success: true, data: [...] } (ej: attachable endpoints, arrears)
      else if (body?.success && Array.isArray(body.data)) {
        fetchedOptions = toOptions(body.data)
      }
      // Formato 3: { data: [...] } (ej: endpoints Laravel estándar)
      else if (Array.isArray(body?.data)) {
        fetchedOptions = toOptions(body.data)
      }
      // Formato 4: Array directo [...] — acá el id manda sobre el value (así estaba desde
      // siempre; los endpoints que devuelven el array pelado son los de nadota).
      else if (Array.isArray(data)) {
        fetchedOptions = toOptions(data, true)
      }

      // Apply custom filter function if provided
      if (filterFunction && fetchedOptions.length > 0) {
        fetchedOptions = filterFunction(fetchedOptions)
      }

      return fetchedOptions
    },
    enabled: shouldFetch,
    staleTime: enableCache ? staleTime : 0,
    gcTime: enableCache ? cacheTime : 0,
    retry: 1,
    refetchOnWindowFocus: false
  })

  const optionsData = computed(() => data.value || [])
  const loading = computed(() => isLoading.value || isFetching.value)

  const invalidateCache = () => {
    queryClient.invalidateQueries({ queryKey: ['select-async', optionsUrl.value] })
  }

  const clearCache = () => {
    queryClient.removeQueries({ queryKey: ['select-async', optionsUrl.value] })
  }

  return {
    options: optionsData,
    loading,
    error,
    refetch,
    invalidateCache,
    clearCache
  }
}