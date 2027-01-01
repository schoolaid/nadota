import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRoute } from 'vue-router'
import { useQuery } from '@tanstack/vue-query'
import { resourceToCreateConfig } from '../adapters/resourceToCreateConfig'
import { NadotaResourceRepository } from '../infrastructure/NadotaResourceRepository'
import type { CreateViewConfig, CreateRepository } from '@/modules/nadota/views/CreateView'
import type { Resource } from '../interfaces/Resource'
import { nadotaHttp } from '@/modules/nadota/runtime'
import { registerResourceTitle } from '../utils/resourceTitles'
import { freshFormQuery, nextOpening } from './freshFormQuery'

interface ResourceEditResponse {
  data: Resource
}

interface UseResourceEditOptions {
  resourceName?: MaybeRefOrGetter<string>
  resourceId: MaybeRefOrGetter<string | number>
  hideFooter?: boolean
}

/**
 * Composable para manejar la edición de recursos
 * Similar a useResourceCreate pero:
 * - Usa la ruta show con ?action=update para obtener los campos con valores
 * - Proporciona un repository donde store() llama a update(id, data)
 */
export function useResourceEdit(options: UseResourceEditOptions) {
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const resourceName = computed(() => {
    if (options.resourceName) {
      return toValue(options.resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Resource ID
  const resourceId = computed(() => toValue(options.resourceId))

  const opening = nextOpening()

  // Query key reactivo
  const queryKey = computed(() => {
    const name = resourceName.value
    const id = resourceId.value
    return ['resource-edit', name, id, opening] as const
  })

  // Fetch del resource con action=update
  const {
    data,
    error: fetchError,
    isLoading: isLoadingResource,
    isFetching,
    isSuccess,
    refetch
  } = useQuery<ResourceEditResponse>({
    queryKey,
    queryFn: async () => {
      const name = resourceName.value
      const id = resourceId.value

      const { data } = await nadotaHttp().get<ResourceEditResponse>(
        `/nadota-api/${name}/resource/${id}`,
        { action: 'update' }
      )
      registerResourceTitle(name, data?.data?.title)
      return data
    },
    enabled: computed(() => !!resourceName.value && !!resourceId.value),
    ...freshFormQuery
  })

  // Resource data
  const resource = computed<Resource | undefined>(() => {
    return data.value?.data
  })

  /**
   * Repository para actualizar recursos
   * Compatible con CreateView - wraps update como store
   */
  const repository = computed<CreateRepository<{ id: number }, FormData> | undefined>(() => {
    if (!resourceName.value || !resourceId.value) return undefined

    const repo = NadotaResourceRepository(resourceName.value)
    const id = resourceId.value

    return {
      // Wrap update como store para que CreateView funcione
      store: (formData: FormData) => repo.update(id, formData),
      queryKey: repo.queryKey
    }
  })

  /**
   * Configuración del CreateView generada desde el resource
   * Usa el mismo adapter que create ya que los campos vienen con valores
   */
  const editConfig = computed<CreateViewConfig | null>(() => {
    if (!resource.value) return null

    const config = resourceToCreateConfig(resource.value, { mode: 'update' })

    // Ocultar footer si se especifica
    if (options.hideFooter && config.footer) {
      config.footer = undefined
    }

    return config
  })

  /** Terminó sin datos con que dibujar el formulario. Ni cargando ni esperando un reintento. */
  const loadFailed = computed(() => !isFetching.value && (!!fetchError.value || (isSuccess.value && !editConfig.value)))

  return {
    // Data
    resource,
    resourceName,
    resourceId,
    editConfig,
    repository,

    // States
    isLoadingResource,
    isFetching,
    loadFailed,

    // Errors
    fetchError,

    // Actions
    refetch
  }
}
