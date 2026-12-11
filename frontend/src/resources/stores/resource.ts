import { defineStore } from 'pinia'
import { useGetInfoResource } from '@/modules/resources/composables/useGetInfoResource'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ApiResourceRepository } from '@/modules/resources/infrastructure/ApiResourceRepository'

export const useResourceStore = defineStore('nadota-resource', () => {

  const route = useRoute()
  const resourceKey = ref<string|null>(null)

  const setResourceKey = (key: string) => {
    resourceKey.value = key
  }

  // Inicializar con el resourceName de la ruta actual
  if(route.params.resourceName) {
    setResourceKey(route.params.resourceName as string)
  }

  // Watch para actualizar cuando cambia la ruta
  watch(
    () => route.params.resourceName,
    (newResourceName) => {
      if (newResourceName && newResourceName !== resourceKey.value) {
        setResourceKey(newResourceName as string)
      }
    },
    { immediate: true }
  )

  const resourceName = computed(() => resourceKey.value || 'default')

  // Pasar resourceName directamente (computed) para que sea reactivo
  const { info, isFetching: isInfoFetching } = useGetInfoResource(resourceName)

  return {
    info,
    isInfoFetching,
    setResourceKey,
    resourceKey,
    repository: ApiResourceRepository
  }
})
