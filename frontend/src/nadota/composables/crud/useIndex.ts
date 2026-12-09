import { useQuery, type UseQueryOptions, type UseQueryReturnType } from '@tanstack/vue-query'
import { computed, toValue, unref, watch, type MaybeRefOrGetter } from 'vue'
import type {
  BaseRepository,
  ApiIndexResponse,
  QueryParams,
  PaginationMeta,
  PaginationLinks,
} from '../../interfaces'
import type { AxiosResponse } from 'axios'
import { usePagination, type PaginationOptions } from '../utilities/usePagination'

/**
 * Opciones para el composable useIndex
 */
export interface UseIndexOptions<T> {
  /**
   * Parámetros de query adicionales para la petición
   * Puede incluir filtros, ordenamiento, etc.
   *
   * NOTA: Si usas paginación automática, NO incluyas 'page' ni 'perPage' aquí.
   * Estos se agregarán automáticamente desde usePagination.
   *
   * @example
   * { search: 'john', active: true, sortBy: 'name' }
   */
  params?: MaybeRefOrGetter<QueryParams | undefined>

  /**
   * Opciones adicionales de TanStack Query
   */
  queryOptions?: Omit<
    UseQueryOptions<AxiosResponse<ApiIndexResponse<T>>, Error, ApiIndexResponse<T>>,
    'queryKey' | 'queryFn'
  > &
    Partial<
      Pick<UseQueryOptions<AxiosResponse<ApiIndexResponse<T>>, Error, ApiIndexResponse<T>>, never>
    >

  /**
   * Clave de paginación para sincronización automática con usePagination
   *
   * NOTA: Si el repository tiene modelKey(), se usará automáticamente.
   * Solo proporciona paginationKey si quieres sobrescribir el modelKey del repository.
   *
   * Si se activa paginación (por paginationKey o modelKey), useIndex:
   * - Creará automáticamente una instancia de usePagination
   * - Incluirá page/perPage en los params de la petición
   * - Sincronizará el meta de la respuesta con usePagination
   *
   * @example
   * ```ts
   * // Opción 1: Usa modelKey del repository automáticamente
   * const { items } = useIndex(ApiRepo, {
   *   params: { search: 'john' }
   * })
   *
   * // Opción 2: Sobrescribe con paginationKey personalizada
   * const { items } = useIndex(ApiRepo, {
   *   params: { search: 'john' },
   *   paginationKey: 'custom-users-list',
   *   paginationOptions: { page: 1, perPage: 20 }
   * })
   * ```
   */
  paginationKey?: MaybeRefOrGetter<string | undefined>

  /**
   * Opciones de paginación inicial
   * Solo se usa si paginationKey está definido
   *
   * @default { page: 1, perPage: 10 }
   */
  paginationOptions?: PaginationOptions

  /**
   * Scope para persistir preferencias de paginación (ej: 'resources:users')
   * Si se proporciona, perPage se guardará en localStorage
   */
  persistScope?: string
}

/**
 * Tipo de retorno de useIndex con propiedades adicionales
 */
export type UseIndexResult<T> = UseQueryReturnType<ApiIndexResponse<T>, Error> & {
  items: ReturnType<typeof computed<T[]>>
  meta: ReturnType<typeof computed<PaginationMeta | undefined>>
  links: ReturnType<typeof computed<PaginationLinks | undefined>>
}

/**
 * Composable para obtener lista de recursos con paginación (index)
 * Wrapper de TanStack Query para operaciones GET /resources
 *
 * Características:
 * - Reactivo: si params cambia, se hace una nueva petición automáticamente
 * - Type-safe: garantiza que el repository tenga el método index
 * - Paginación automática: integración opcional con usePagination
 * - Cache: integración completa con TanStack Query
 * - Flexible: permite sobrescribir opciones de query
 *
 * @example
 * ```ts
 * // 1. Sin paginación (lista simple)
 * const { items, isLoading } = useIndex(ApiStudentRepository)
 *
 * // 2. Con paginación manual (tú controlas page/perPage)
 * const page = ref(1)
 * const { items, meta } = useIndex(ApiStudentRepository, {
 *   params: computed(() => ({ page: page.value, perPage: 15 }))
 * })
 *
 * // 3. Con paginación automática (recomendado)
 * const { items, meta, isLoading } = useIndex(ApiStudentRepository, {
 *   params: { search: 'john', active: true },  // Solo filtros
 *   paginationKey: 'students',
 *   paginationOptions: { page: 1, perPage: 20 }
 * })
 * // page/perPage se agregan automáticamente a params
 * // meta se sincroniza automáticamente con usePagination
 *
 * // 4. Paginación automática con filtros reactivos
 * const filters = ref({ grade: 10, active: true })
 * const { items, refetch } = useIndex(ApiStudentRepository, {
 *   params: filters,  // Filtros reactivos
 *   paginationKey: 'students-filtered'
 * })
 * // Usa <PaginationApp :master-key="'students-filtered'" /> en template
 *
 * // Acceso a paginación
 * console.log(meta.value?.current_page) // 1
 * console.log(meta.value?.total) // 150
 *
 * // Con opciones de TanStack Query
 * const { items } = useIndex(ApiStudentRepository, {
 *   paginationKey: 'students',
 *   queryOptions: {
 *     staleTime: 30000,
 *     refetchOnWindowFocus: true
 *   }
 * })
 * ```
 *
 * @template T - Tipo del recurso
 * @param repository - Repository que implementa el método index
 * @param options - Opciones adicionales (params, paginationKey, paginationOptions, queryOptions)
 * @returns Resultado de useQuery con items, meta y links extraídos
 */
export function useIndex<T>(
  repository: MaybeRefOrGetter<Required<Pick<BaseRepository<T>, 'index' | 'queryKey'>> &
    Partial<Pick<BaseRepository<T>, 'modelKey'>>>,
  options?: UseIndexOptions<T>,
): UseIndexResult<T> {
  const { params, queryOptions = {}, paginationKey, paginationOptions, persistScope } = options || {}

  // Repository reactivo
  const reactiveRepository = computed(() => toValue(repository))

  // Determinar la clave de paginación
  // 1. Usar paginationKey si se proporciona explícitamente
  // 2. Usar repository.modelKey() si existe
  // 3. No usar paginación si ninguno está disponible
  const resolvedPaginationKey = computed(() => {
    const repo = reactiveRepository.value
    return toValue(paginationKey) || (repo.modelKey?.() as string | undefined)
  })

  // Setup de paginación si hay una key disponible
  let getPagination: ReturnType<typeof usePagination>['getPagination'] | undefined
  let setMeta: ReturnType<typeof usePagination>['setMeta'] | undefined

  // Usar computed para verificar si hay paginación disponible
  const hasPagination = computed(() => !!resolvedPaginationKey.value)
  
  if (hasPagination.value) {
    const paginationKeyComputed = computed(() => resolvedPaginationKey.value!)
    const paginationOpts = {
      ...paginationOptions,
      persistScope
    }
    const pagination = usePagination(paginationKeyComputed, paginationOpts)
    getPagination = pagination.getPagination
    setMeta = pagination.setMeta
  }

  // Computed para params reactivos
  // Si hay paginación automática, combinar params del usuario con page/perPage
  const computedParams = computed(() => {
    const userParams = unref(params) || {}

    // Si no hay paginación automática, solo retornar params del usuario
    if (!getPagination) {
      return userParams
    }

    // Combinar params del usuario con paginación.
    //
    // El tamaño de página se manda con las **dos** grafías a propósito: el backend está
    // partido y ninguna sola sirve para todos. Leen `perPage` el índice genérico de
    // recursos (`PaginateAndTransformPipe` del paquete nadota) y órdenes, alertas, planes,
    // suscripciones y contratos. Leen `per_page` inventario (requisiciones, órdenes de
    // compra, items, bodegas), price-lists, redemptions y otros cuatro servicios del propio
    // paquete nadota. Mandar una sola dejaba a la otra mitad ignorando el tamaño de página
    // en silencio (devolvían su default creyendo el front que había pedido otra cosa).
    //
    // Es aditivo: ningún endpoint pierde el parámetro que ya leía. Y donde el backend acepta
    // ambas (`IndexCustomersRequest`, `ShowEventAccountRequest`) el merge es
    // `if (! has('per_page') && has('perPage'))`, así que `per_page` gana: no es ambiguo.
    // `page` sí coincide en todos lados. Ver `docs/rules/api-data.md`.
    return {
      ...userParams,
      page: getPagination.value.page,
      perPage: getPagination.value.perPage,
      per_page: getPagination.value.perPage,
    }
  })

  // Query key reactiva - incluye el queryKey del repository para que sea reactivo
  const queryKey = computed(() => {
    // Usar el repository reactivo para obtener el queryKey
    const repo = reactiveRepository.value
    const baseKey = repo.queryKey()
    return [...baseKey, 'index', computedParams.value] as const
  })

  // Ejecutar query
  const queryResult = useQuery<AxiosResponse<ApiIndexResponse<T>>, Error, ApiIndexResponse<T>>({
    // Query key reactiva - cuando cambia, se hace una nueva petición
    queryKey,

    // Query function - usar el repository reactivo actual
    queryFn: async ({ signal }) => {
      // Usar el repository reactivo para asegurar que siempre use el más reciente
      const repo = reactiveRepository.value
      return await repo.index(toValue(computedParams.value))
    },

    // Selector para extraer el ApiIndexResponse completo
    select: (response) => response.data,

    // Merge con opciones del usuario
    ...queryOptions,

    enabled: queryOptions?.enabled ?? true,
  })

  // Computeds para acceso fácil a items, meta y links
  const items = computed(() => queryResult.data.value?.data ?? [])
  const meta = computed(() => queryResult.data.value?.meta)
  const links = computed(() => queryResult.data.value?.links)

  // Sincronización automática con usePagination si se configuró
  if (setMeta) {
    watch(
      meta,
      (newMeta) => {
        if (newMeta && setMeta) {
          // Asegurar que links sea un array para compatibilidad
          const metaWithLinks: PaginationMeta = {
            ...newMeta,
            links: newMeta.links ?? [],
          }
          setMeta(metaWithLinks)
        }
      },
      { immediate: true },
    )
  }

  return {
    ...queryResult,
    items,
    meta,
    links,
  } as UseIndexResult<T>
}
