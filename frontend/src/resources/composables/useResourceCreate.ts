import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRoute } from 'vue-router'
import { useGetResourceCreateForm } from './useGetResourceCreateForm'
import { resourceToCreateConfig } from '../adapters/resourceToCreateConfig'
import { NadotaResourceRepository } from '../infrastructure/NadotaResourceRepository'
import type { CreateViewConfig, CreateRepository } from '@/modules/nadota/views/CreateView'

interface UseResourceCreateOptions {
  resourceName?: MaybeRefOrGetter<string>
  hideFooter?: boolean
}

/**
 * Composable para manejar la creación de recursos
 * Integra useGetResourceCreateForm con el adapter a CreateViewConfig
 * y proporciona el repository para que CreateView maneje el submit
 */
export function useResourceCreate(options: UseResourceCreateOptions = {}) {
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const resourceName = computed(() => {
    if (options.resourceName) {
      return toValue(options.resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Obtener datos del formulario
  const {
    resource,
    isLoading: isLoadingResource,
    isFetching,
    isSuccess,
    refetch,
    error: fetchError
  } = useGetResourceCreateForm({
    resourceName: resourceName
  })

  /**
   * Repository para crear recursos
   * Compatible con CreateView
   */
  const repository = computed<CreateRepository<{ id: number }, FormData> | undefined>(() => {
    if (!resourceName.value) return undefined

    const repo = NadotaResourceRepository(resourceName.value)
    return {
      store: repo.store,
      queryKey: repo.queryKey
    }
  })

  /**
   * Configuración del CreateView generada desde el resource
   */
  const createConfig = computed<CreateViewConfig | null>(() => {
    if (!resource.value) return null

    const config = resourceToCreateConfig(resource.value, {})

    // Ocultar footer si se especifica
    if (options.hideFooter && config.footer) {
      config.footer = undefined
    }

    return config
  })

  /** Terminó sin datos con que dibujar el formulario. Ni cargando ni esperando un reintento. */
  const loadFailed = computed(() => !isFetching.value && (!!fetchError.value || (isSuccess.value && !createConfig.value)))

  return {
    // Data
    resource,
    resourceName,
    createConfig,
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
