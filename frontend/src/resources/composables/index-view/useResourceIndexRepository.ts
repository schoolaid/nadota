import { computed, type MaybeRefOrGetter, toValue } from 'vue'
import { useRoute } from 'vue-router'
import { NadotaResourceRepository } from '@/modules/resources/infrastructure/NadotaResourceRepository'

/**
 * Composable para obtener el repository de Nadota para el IndexView
 *
 * @param resourceName - Nombre del recurso (opcional, por defecto usa la ruta)
 * @returns Repository configurado para el resource actual
 *
 * @example
 * ```ts
 * // Usar desde la ruta
 * const { repository } = useResourceIndexRepository()
 *
 * // O especificar manualmente
 * const { repository } = useResourceIndexRepository(computed(() => 'students'))
 * ```
 */
export function useResourceIndexRepository(
  resourceName?: MaybeRefOrGetter<string>
): {
  repository: ReturnType<typeof computed<ReturnType<typeof NadotaResourceRepository>>>
  resourceName: ReturnType<typeof computed<string>>
} {
  const route = useRoute()

  // Resource name: usar el parámetro o el de la ruta
  const computedResourceName = computed(() => {
    if (resourceName) {
      return toValue(resourceName)
    }
    return (route.params.resourceName as string) || 'default'
  })

  // Repository reactivo que se recrea cuando cambia resourceName
  const repository = computed<ReturnType<typeof NadotaResourceRepository>>(() => {
    return NadotaResourceRepository(computedResourceName.value)
  })

  return {
    repository,
    resourceName: computedResourceName
  }
}

